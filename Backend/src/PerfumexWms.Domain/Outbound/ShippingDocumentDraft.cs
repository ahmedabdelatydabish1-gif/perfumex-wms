using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Outbound;

/// <summary>
/// A shipping document prepared as a draft (tasks20 T188, F48): the dangerous-goods declaration or the export packing list.
/// A person reviews it; a draft with open flags (a classification the SDS does not give) cannot be marked reviewed (T189).
/// </summary>
public sealed class ShippingDocumentDraft : BaseEntity
{
    public static readonly string[] Kinds = ["DangerousGoodsDeclaration", "ExportPackingList"];

    private ShippingDocumentDraft() { }

    public ShippingDocumentDraft(Guid shipmentId, string kind, string contentJson, string flagsJson, int flagCount, string preparedByUserId)
    {
        if (!Kinds.Contains(kind)) throw new ArgumentException("Unknown document kind.", nameof(kind));
        ShipmentId = shipmentId;
        Kind = kind;
        ContentJson = contentJson;
        FlagsJson = flagsJson;
        FlagCount = flagCount;
        Status = "Draft";
        PreparedByUserId = preparedByUserId;
    }

    public Guid ShipmentId { get; private set; }
    public string Kind { get; private set; } = string.Empty;
    public string ContentJson { get; private set; } = "{}";
    public string FlagsJson { get; private set; } = "[]";
    public int FlagCount { get; private set; }
    public string Status { get; private set; } = "Draft";
    public string PreparedByUserId { get; private set; } = string.Empty;
    public string? ReviewedByUserId { get; private set; }
    public DateTime? ReviewedAt { get; private set; }
    public string? ReviewNote { get; private set; }

    public void MarkReviewed(string userId, string note)
    {
        if (FlagCount > 0) throw new InvalidOperationException("Open flags: a specialist must complete the classification from the SDS first.");
        if (Status != "Draft") throw new InvalidOperationException("Only a draft can be reviewed.");
        if (userId == PreparedByUserId) throw new InvalidOperationException("Another person reviews the draft.");
        Status = "Reviewed";
        ReviewedByUserId = userId;
        ReviewedAt = DateTime.UtcNow;
        ReviewNote = note;
    }
}
