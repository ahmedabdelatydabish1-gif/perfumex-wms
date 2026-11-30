using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Vision;

/// <summary>Camera sources (docs/AI_HOOKUP.md CP-4). SampleClip is the default and is always labelled "sample clip".</summary>
public static class CameraSources
{
    public const string SampleClip = "SampleClip";
    public const string Webcam = "Webcam";
    /// <summary>Planned (tasks20 T172): RTSP/ONVIF cameras are not connected.</summary>
    public const string Rtsp = "Rtsp";
    public static readonly string[] Usable = [SampleClip, Webcam];
}

/// <summary>Where a camera looks: a dock (pallet and carton counts), an exit, a restricted area, or a pack station.</summary>
public static class CameraRoles
{
    public static readonly string[] All = ["Dock", "Exit", "Restricted", "Pack"];
}

public static class VisionEventTypes
{
    public const string PalletCount = "PalletCount";
    public const string CartonCount = "CartonCount";
    public const string Exit = "Exit";
    public const string RestrictedPresence = "RestrictedPresence";
    public static readonly string[] All = [PalletCount, CartonCount, Exit, RestrictedPresence];
}

/// <summary>A camera in the registry (tasks20 T160). For a sample clip, SourceRef is the clip key the ai-service reads.</summary>
public sealed class Camera : BaseEntity
{
    private Camera() { }

    public Camera(Guid warehouseId, string code, string name, string role, string source, string sourceRef, Guid? zoneId, Guid? locationId)
    {
        if (!CameraRoles.All.Contains(role)) throw new ArgumentException("Unknown camera role.", nameof(role));
        if (!CameraSources.Usable.Contains(source)) throw new ArgumentException("Only a sample clip or a webcam can be used; RTSP is planned.", nameof(source));
        WarehouseId = warehouseId;
        Code = code.Trim().ToUpperInvariant();
        Name = name.Trim();
        Role = role;
        Source = source;
        SourceRef = sourceRef.Trim();
        ZoneId = zoneId;
        LocationId = locationId;
        IsActive = true;
    }

    public Guid WarehouseId { get; private set; }
    public string Code { get; private set; } = string.Empty;
    public string Name { get; private set; } = string.Empty;
    public string Role { get; private set; } = "Dock";
    public string Source { get; private set; } = CameraSources.SampleClip;
    public string SourceRef { get; private set; } = string.Empty;
    public Guid? ZoneId { get; private set; }
    public Guid? LocationId { get; private set; }
    public bool IsActive { get; private set; }

    /// <summary>The label shown on every tile and event: "sample clip" or "webcam".</summary>
    public string SourceLabel => Source == CameraSources.SampleClip ? "sample clip" : "Real webcam";

    public void Deactivate() => IsActive = false;
}

/// <summary>
/// One event from the ai-service (tasks20 T165). Only the event and a face-blurred snapshot are kept, never raw video (T163).
/// Outcome is set by backend rules: Matched, Mismatch, NoSystemMovement, NoTaskOrPermit, Info. A mismatch is resolved by a person.
/// </summary>
public sealed class VisionEvent : BaseEntity
{
    private VisionEvent() { }

    public VisionEvent(Guid cameraId, Guid warehouseId, string eventType, string source, string clipKey, int count, decimal confidence,
        string detector, Guid? loadingSessionId, string? reference, string? evidenceKey, DateTime occurredAt)
    {
        CameraId = cameraId;
        WarehouseId = warehouseId;
        EventType = eventType;
        Source = source;
        ClipKey = clipKey;
        Count = count;
        Confidence = confidence;
        Detector = detector;
        LoadingSessionId = loadingSessionId;
        Reference = reference;
        EvidenceKey = evidenceKey;
        OccurredAt = occurredAt;
        Outcome = "Info";
    }

    public Guid CameraId { get; private set; }
    public Guid WarehouseId { get; private set; }
    public string EventType { get; private set; } = string.Empty;
    public string Source { get; private set; } = CameraSources.SampleClip;
    public string ClipKey { get; private set; } = string.Empty;
    public int Count { get; private set; }
    public decimal Confidence { get; private set; }
    public string Detector { get; private set; } = string.Empty;
    public Guid? LoadingSessionId { get; private set; }
    /// <summary>The movement this evidence belongs to (pallet barcode, transaction or document number, T162).</summary>
    public string? Reference { get; private set; }
    public string? EvidenceKey { get; private set; }
    public DateTime OccurredAt { get; private set; }
    public string Outcome { get; private set; }
    public int? ExpectedCount { get; private set; }
    public Guid? CardId { get; private set; }
    public string? ResolvedByUserId { get; private set; }
    public DateTime? ResolvedAt { get; private set; }
    public string? Resolution { get; private set; }

    public bool NeedsResolution => Outcome is "Mismatch" or "NoSystemMovement" or "NoTaskOrPermit" && ResolvedAt == null;

    public void SetOutcome(string outcome, int? expected = null)
    {
        Outcome = outcome;
        ExpectedCount = expected;
    }

    public void LinkCard(Guid cardId) => CardId = cardId;

    public void Resolve(string userId, string resolution)
    {
        if (string.IsNullOrWhiteSpace(resolution)) throw new ArgumentException("Say how it was resolved.", nameof(resolution));
        if (ResolvedAt != null) throw new InvalidOperationException("Already resolved.");
        ResolvedByUserId = userId;
        Resolution = resolution.Trim();
        ResolvedAt = DateTime.UtcNow;
    }
}
