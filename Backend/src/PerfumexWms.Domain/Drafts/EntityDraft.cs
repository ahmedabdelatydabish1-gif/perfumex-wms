using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Drafts;

/// <summary>Unsaved form data of one user for one form. Personal to that user.</summary>
public sealed class EntityDraft : BaseEntity
{
    private EntityDraft() { }

    public EntityDraft(Guid userId, string formType, string payloadJson)
    {
        if (userId == Guid.Empty) throw new ArgumentException("User is required.", nameof(userId));
        if (string.IsNullOrWhiteSpace(formType) || formType.Length > 100) throw new ArgumentException("Form type is required and must not exceed 100 characters.", nameof(formType));
        UserId = userId;
        FormType = formType;
        PayloadJson = payloadJson;
    }

    public Guid UserId { get; private set; }

    public string FormType { get; private set; } = string.Empty;

    public string PayloadJson { get; private set; } = "{}";

    public void UpdatePayload(string payloadJson) => PayloadJson = payloadJson;
}
