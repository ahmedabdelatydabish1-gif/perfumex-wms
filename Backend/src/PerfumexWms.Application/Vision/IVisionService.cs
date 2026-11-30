namespace PerfumexWms.Application.Vision;

/// <summary>Cameras and vision events (docs/AI_HOOKUP.md CP-4, tasks20 T160-T170).</summary>
public interface IVisionService
{
    Task<IReadOnlyList<CameraDto>> ListCamerasAsync(Guid? warehouseId, CancellationToken ct = default);
    Task<CameraDto> RegisterCameraAsync(RegisterCameraRequest request, CancellationToken ct = default);
    Task<VisionEventDto> IngestAsync(IngestVisionEventRequest request, CancellationToken ct = default);
    Task<IReadOnlyList<VisionEventDto>> ListEventsAsync(VisionEventFilter filter, CancellationToken ct = default);
    Task<VisionEventDto> ResolveAsync(Guid eventId, string resolution, CancellationToken ct = default);
    /// <summary>The face-blurred snapshot of an event; null when there is none.</summary>
    Task<(byte[] Content, string ContentType)?> GetEvidenceAsync(string key, CancellationToken ct = default);
}

public sealed record RegisterCameraRequest(Guid WarehouseId, string Code, string Name, string Role, string Source, string SourceRef, Guid? ZoneId, Guid? LocationId);

public sealed record CameraDto(Guid Id, Guid WarehouseId, string Code, string Name, string Role, string Source, string SourceLabel, string SourceRef,
    Guid? ZoneId, Guid? LocationId, bool IsActive, DateTime? LastEventAt, string? LastEvidenceKey);

/// <summary>What the ai-service sends. The snapshot must already have faces blurred (FacesBlurred true), or it is not stored.</summary>
public sealed record IngestVisionEventRequest(
    string CameraCode, string EventType, string Source, string ClipKey, int Count, decimal Confidence, string Detector,
    Guid? LoadingSessionId, string? Reference, string? SnapshotBase64, bool FacesBlurred, DateTime? OccurredAt = null);

public sealed record VisionEventFilter(Guid? WarehouseId, Guid? CameraId, string? EventType, string? Reference, bool OpenOnly, int Take = 100);

public sealed record VisionEventDto(Guid Id, Guid CameraId, string CameraCode, string EventType, string Source, string SourceLabel, string ClipKey,
    int Count, int? ExpectedCount, decimal Confidence, string Detector, Guid? LoadingSessionId, string? Reference, string? EvidenceKey,
    DateTime OccurredAt, string Outcome, bool NeedsResolution, Guid? CardId, string? ResolvedByUserId, DateTime? ResolvedAt, string? Resolution);
