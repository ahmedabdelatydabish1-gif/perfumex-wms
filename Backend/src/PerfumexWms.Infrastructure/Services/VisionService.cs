using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Vision;
using PerfumexWms.Domain.Ai;
using PerfumexWms.Domain.Vision;
using PerfumexWms.Infrastructure.Persistence;
using TaskStatus = PerfumexWms.Domain.Tasks.TaskStatus;

namespace PerfumexWms.Infrastructure.Services;

/// <summary>
/// Cameras, events and the backend rules on them (tasks20 T160-T170). The ai-service only counts; these rules decide what a count
/// means and raise a card for a person. Snapshots are stored under <c>Vision:EvidenceRoot</c> (default App_Data/vision, outside git
/// and the web root); raw video is never stored.
/// </summary>
public sealed class VisionService(AppDbContext db, ICurrentUser user, IConfiguration configuration) : IVisionService
{
    /// <summary>A stock movement within this window of an exit event counts as the system record of it (T169).</summary>
    public static readonly TimeSpan ExitMatchWindow = TimeSpan.FromMinutes(15);

    private string EvidenceRoot => Path.GetFullPath(configuration["Vision:EvidenceRoot"] is { Length: > 0 } configured
        ? configured
        : Path.Combine(AppContext.BaseDirectory, "App_Data", "vision"));

    public async Task<IReadOnlyList<CameraDto>> ListCamerasAsync(Guid? warehouseId, CancellationToken ct = default)
    {
        var cams = await db.Cameras.AsNoTracking().Where(c => warehouseId == null || c.WarehouseId == warehouseId).OrderBy(c => c.Code).ToListAsync(ct);
        var ids = cams.Select(c => c.Id).ToList();
        var last = await db.VisionEvents.AsNoTracking().Where(e => ids.Contains(e.CameraId))
            .GroupBy(e => e.CameraId)
            .Select(g => g.OrderByDescending(e => e.OccurredAt).Select(e => new { e.CameraId, e.OccurredAt, e.EvidenceKey }).First())
            .ToListAsync(ct);
        return cams.Select(c =>
        {
            var l = last.FirstOrDefault(x => x.CameraId == c.Id);
            return new CameraDto(c.Id, c.WarehouseId, c.Code, c.Name, c.Role, c.Source, c.SourceLabel, c.SourceRef, c.ZoneId, c.LocationId, c.IsActive,
                l?.OccurredAt, l?.EvidenceKey);
        }).ToList();
    }

    public async Task<CameraDto> RegisterCameraAsync(RegisterCameraRequest request, CancellationToken ct = default)
    {
        if (!await db.Warehouses.AnyAsync(w => w.Id == request.WarehouseId, ct))
            throw new AppException("warehouse_not_found", "Warehouse not found.", 404);
        if (request.Source == CameraSources.Rtsp)
            throw new AppException("camera_source_planned", "RTSP/ONVIF cameras are planned, not built.", 422);
        var code = request.Code.Trim().ToUpperInvariant();
        if (await db.Cameras.AnyAsync(c => c.Code == code, ct))
            throw new AppException("camera_code_taken", "A camera with this code exists.", 409);
        Camera camera;
        try
        {
            camera = new Camera(request.WarehouseId, request.Code, request.Name, request.Role, request.Source, request.SourceRef, request.ZoneId, request.LocationId);
        }
        catch (ArgumentException ex)
        {
            throw new AppException("camera_invalid", ex.Message, 400);
        }
        db.Cameras.Add(camera);
        await db.SaveChangesAsync(ct);
        return new CameraDto(camera.Id, camera.WarehouseId, camera.Code, camera.Name, camera.Role, camera.Source, camera.SourceLabel, camera.SourceRef,
            camera.ZoneId, camera.LocationId, camera.IsActive, null, null);
    }

    public async Task<VisionEventDto> IngestAsync(IngestVisionEventRequest request, CancellationToken ct = default)
    {
        // Only the AI service account writes camera events (docs/AI_HOOKUP.md CP-4). Admin roles hold every permission, so the
        // permission alone would let a person post invented evidence (found in the Phase 5 live audit, 30 Nov 2026).
        if (!string.Equals(user.Username, PerfumexWms.Infrastructure.Seeding.AiSeeder.ServiceAccountUserName, StringComparison.OrdinalIgnoreCase))
            throw new AppException("vision_events_service_only", "Camera events are written only by the AI service account.", 403);
        if (!VisionEventTypes.All.Contains(request.EventType))
            throw new AppException("vision_event_type", "Unknown event type.", 400);
        var source = request.Source switch { "sample-clip" or CameraSources.SampleClip => CameraSources.SampleClip, "webcam" or CameraSources.Webcam => CameraSources.Webcam, _ => "" };
        if (source == "")
            throw new AppException("vision_source", "The source is a sample clip or a webcam.", 400);
        if (request.Count < 0 || request.Confidence is < 0 or > 1)
            throw new AppException("vision_values", "The count is not negative and the confidence is 0 to 1.", 400);
        var code = request.CameraCode.Trim().ToUpperInvariant();
        var camera = await db.Cameras.FirstOrDefaultAsync(c => c.Code == code && c.IsActive, ct)
            ?? throw new AppException("camera_not_found", "No active camera with this code.", 404);

        // T163: only a face-blurred snapshot is kept; an unblurred one is dropped, the event is still recorded.
        string? evidenceKey = null;
        if (!string.IsNullOrEmpty(request.SnapshotBase64) && request.FacesBlurred)
        {
            byte[] bytes;
            try { bytes = Convert.FromBase64String(request.SnapshotBase64); }
            catch (FormatException) { throw new AppException("vision_snapshot", "The snapshot is not base64.", 400); }
            if (bytes.Length > 2 * 1024 * 1024)
                throw new AppException("vision_snapshot", "The snapshot is larger than 2 MB.", 413);
            if (bytes.Length < 3 || bytes[0] != 0xFF || bytes[1] != 0xD8)
                throw new AppException("vision_snapshot", "The snapshot must be a JPEG.", 400);
            evidenceKey = $"{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid():N}";
            Directory.CreateDirectory(EvidenceRoot);
            await File.WriteAllBytesAsync(Path.Combine(EvidenceRoot, evidenceKey + ".jpg"), bytes, ct);
        }

        var ev = new VisionEvent(camera.Id, camera.WarehouseId, request.EventType, source, request.ClipKey.Trim(), request.Count, request.Confidence,
            request.Detector.Trim(), request.LoadingSessionId, request.Reference?.Trim(), evidenceKey, request.OccurredAt ?? DateTime.UtcNow);
        db.VisionEvents.Add(ev);
        await ApplyRulesAsync(ev, camera, ct);
        await db.SaveChangesAsync(ct);
        return ToDto(ev, camera);
    }

    private async Task ApplyRulesAsync(VisionEvent ev, Camera camera, CancellationToken ct)
    {
        switch (ev.EventType)
        {
            case VisionEventTypes.PalletCount:
            case VisionEventTypes.CartonCount:
            {
                // T167/T168: compare with the packages packed for the shipment of the loading session.
                if (ev.LoadingSessionId is not { } sessionId) return;
                var session = await db.LoadingSessions.FirstOrDefaultAsync(s => s.Id == sessionId, ct)
                    ?? throw new AppException("loading_session_not_found", "Loading session not found.", 404);
                var expected = session.TotalExpectedPackages;
                if (ev.Count == expected)
                {
                    ev.SetOutcome("Matched", expected);
                    return;
                }
                ev.SetOutcome("Mismatch", expected);
                await RaiseCardAsync(ev, camera, $"vision:{ev.EventType}:{sessionId}",
                    new("عدد الكاميرا لا يطابق الشحنة", "Camera count does not match the shipment"),
                    new($"الكاميرا عدّت {ev.Count} والمعبأ {expected} في جلسة التحميل {session.SessionNumber}.",
                        $"The camera counted {ev.Count}; {expected} are packed for loading session {session.SessionNumber}."),
                    new("لا تُغلق جلسة التحميل حتى يراجع شخص الفرق.", "The loading session cannot be closed until a person resolves the difference."),
                    "LoadingSession", sessionId, ct);
                return;
            }
            case VisionEventTypes.Exit:
            {
                // T169: goods seen leaving need a stock movement out of this warehouse around the same time.
                var from = ev.OccurredAt - ExitMatchWindow;
                var to = ev.OccurredAt + ExitMatchWindow;
                var moved = await db.StockLedgers.AnyAsync(l => l.WarehouseId == ev.WarehouseId && l.QuantityDelta < 0
                    && l.Timestamp >= from && l.Timestamp <= to, ct);
                if (moved)
                {
                    ev.SetOutcome("Matched");
                    return;
                }
                ev.SetOutcome("NoSystemMovement");
                await RaiseCardAsync(ev, camera, $"vision:exit:{camera.Id}:{ev.OccurredAt:yyyyMMddHHmm}",
                    new("خروج غير مسجل", "Unregistered exit"),
                    new($"الكاميرا {camera.Code} رأت {ev.Count} خارجة ولا توجد حركة مخزون خلال {ExitMatchWindow.TotalMinutes} دقيقة.",
                        $"Camera {camera.Code} saw {ev.Count} leaving and there is no stock movement within {ExitMatchWindow.TotalMinutes} minutes."),
                    new("قد تكون حركة لم تُسجل أو خروجاً غير مصرح. يراجعه شخص.", "It may be an unrecorded movement or an unauthorized exit. A person reviews it."),
                    "Camera", camera.Id, ct);
                return;
            }
            case VisionEventTypes.RestrictedPresence:
            {
                // T170: people in a restricted area need an open task there (a permit register is not built; tasks are the only record).
                if (ev.Count == 0) return;
                var openStatuses = new[] { TaskStatus.Assigned, TaskStatus.Accepted, TaskStatus.InProgress };
                var hasTask = await db.WarehouseTasks.AnyAsync(t => t.WarehouseId == ev.WarehouseId && openStatuses.Contains(t.Status)
                    && ((camera.ZoneId != null && t.ZoneId == camera.ZoneId)
                        || (camera.LocationId != null && (t.SourceLocationId == camera.LocationId || t.DestinationLocationId == camera.LocationId))), ct);
                if (hasTask)
                {
                    ev.SetOutcome("Matched");
                    return;
                }
                ev.SetOutcome("NoTaskOrPermit");
                await RaiseCardAsync(ev, camera, $"vision:restricted:{camera.Id}:{ev.OccurredAt:yyyyMMddHH}",
                    new("وجود في منطقة مقيدة", "Presence in a restricted area"),
                    new($"الكاميرا {camera.Code} رأت {ev.Count} شخص ولا توجد مهمة مفتوحة في المنطقة.",
                        $"Camera {camera.Code} saw {ev.Count} person(s) and there is no open task in the area."),
                    new("لا يوجد سجل تصاريح بعد؛ المهام المفتوحة هي السجل الوحيد. يراجعه شخص.", "There is no permit register yet; open tasks are the only record. A person reviews it."),
                    "Camera", camera.Id, ct);
                return;
            }
        }
    }

    private async Task RaiseCardAsync(VisionEvent ev, Camera camera, string dedupeKey, AiText title, AiText signal, AiText why,
        string entityType, Guid entityId, CancellationToken ct)
    {
        var existing = await db.AiCards.FirstOrDefaultAsync(c => c.DedupeKey == dedupeKey && c.Status == AiCardStatuses.Open, ct);
        if (existing != null)
        {
            ev.LinkCard(existing.Id);
            return;
        }
        var companyId = await db.Warehouses.Where(w => w.Id == ev.WarehouseId).Select(w => w.CompanyId).FirstAsync(ct);
        var facts = JsonSerializer.Serialize(new object[]
        {
            new { label = "count", value = ev.Count, source = $"vision:{ev.Detector}" },
            new { label = "expected", value = ev.ExpectedCount, source = "backend" },
            new { label = "source", value = camera.SourceLabel, source = "camera registry" },
            new { label = "confidence", value = ev.Confidence, source = $"vision:{ev.Detector}" },
        });
        var card = new AiCard(companyId, ev.WarehouseId, AiCardKinds.Alert, AiAuthorityLevels.HumanOnly, title, signal, why, facts,
            null, null, null, entityType, entityId, "Vision", ev.Detector, dedupeKey, DateTime.UtcNow.AddDays(2), user.UserId);
        db.AiCards.Add(card);
        ev.LinkCard(card.Id);
    }

    public async Task<IReadOnlyList<VisionEventDto>> ListEventsAsync(VisionEventFilter filter, CancellationToken ct = default)
    {
        var q = db.VisionEvents.AsNoTracking().AsQueryable();
        if (filter.WarehouseId != null) q = q.Where(e => e.WarehouseId == filter.WarehouseId);
        if (filter.CameraId != null) q = q.Where(e => e.CameraId == filter.CameraId);
        if (!string.IsNullOrWhiteSpace(filter.EventType)) q = q.Where(e => e.EventType == filter.EventType);
        if (!string.IsNullOrWhiteSpace(filter.Reference)) q = q.Where(e => e.Reference == filter.Reference.Trim());
        if (filter.OpenOnly) q = q.Where(e => e.ResolvedAt == null && (e.Outcome == "Mismatch" || e.Outcome == "NoSystemMovement" || e.Outcome == "NoTaskOrPermit"));
        var events = await q.OrderByDescending(e => e.OccurredAt).Take(Math.Clamp(filter.Take, 1, 500)).ToListAsync(ct);
        var camIds = events.Select(e => e.CameraId).Distinct().ToList();
        var cams = await db.Cameras.AsNoTracking().Where(c => camIds.Contains(c.Id)).ToDictionaryAsync(c => c.Id, ct);
        return events.Select(e => ToDto(e, cams[e.CameraId])).ToList();
    }

    public async Task<VisionEventDto> ResolveAsync(Guid eventId, string resolution, CancellationToken ct = default)
    {
        var ev = await db.VisionEvents.FirstOrDefaultAsync(e => e.Id == eventId, ct) ?? throw new NotFoundException("VisionEvent", eventId);
        if (!ev.NeedsResolution)
            throw new AppException("vision_nothing_to_resolve", "This event needs no resolution.", 409);
        if (string.IsNullOrWhiteSpace(resolution) || resolution.Trim().Length < 5)
            throw new AppException("reason_required", "Say how it was resolved (at least 5 characters).", 400);
        ev.Resolve(user.UserId, resolution);
        await db.SaveChangesAsync(ct);
        var camera = await db.Cameras.AsNoTracking().FirstAsync(c => c.Id == ev.CameraId, ct);
        return ToDto(ev, camera);
    }

    public async Task<(byte[] Content, string ContentType)?> GetEvidenceAsync(string key, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(key) || key.Any(ch => !(char.IsAsciiLetterOrDigit(ch) || ch == '-')))
            return null;
        if (!await db.VisionEvents.AnyAsync(e => e.EvidenceKey == key, ct))
            return null;
        var path = Path.Combine(EvidenceRoot, key + ".jpg");
        return File.Exists(path) ? (await File.ReadAllBytesAsync(path, ct), "image/jpeg") : null;
    }

    private static VisionEventDto ToDto(VisionEvent e, Camera c) =>
        new(e.Id, e.CameraId, c.Code, e.EventType, e.Source, e.Source == CameraSources.SampleClip ? "sample clip" : "Real webcam", e.ClipKey,
            e.Count, e.ExpectedCount, e.Confidence, e.Detector, e.LoadingSessionId, e.Reference, e.EvidenceKey, e.OccurredAt, e.Outcome,
            e.NeedsResolution, e.CardId, e.ResolvedByUserId, e.ResolvedAt, e.Resolution);
}
