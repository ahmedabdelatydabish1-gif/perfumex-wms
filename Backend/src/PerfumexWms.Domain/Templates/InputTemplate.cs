using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Templates;

public enum TemplateVisibility
{
    Private = 0,
    Shared = 1,
}

/// <summary>A saved set of input values for one form. Owned by a user and limited to one company.</summary>
public sealed class InputTemplate : BaseEntity, ICompanyScoped
{
    private InputTemplate() { }

    public InputTemplate(Guid companyId, Guid ownerUserId, string formType, string name, string payloadJson, TemplateVisibility visibility)
    {
        if (companyId == Guid.Empty) throw new ArgumentException("Company is required.", nameof(companyId));
        if (ownerUserId == Guid.Empty) throw new ArgumentException("Owner is required.", nameof(ownerUserId));
        if (string.IsNullOrWhiteSpace(formType) || formType.Length > 100) throw new ArgumentException("Form type is required and must not exceed 100 characters.", nameof(formType));
        CompanyId = companyId;
        OwnerUserId = ownerUserId;
        FormType = formType;
        Update(name, payloadJson, visibility);
    }

    public Guid CompanyId { get; private set; }

    public Guid OwnerUserId { get; private set; }

    public string FormType { get; private set; } = string.Empty;

    public string Name { get; private set; } = string.Empty;

    public string PayloadJson { get; private set; } = "{}";

    public TemplateVisibility Visibility { get; private set; } = TemplateVisibility.Private;

    public void Update(string name, string payloadJson, TemplateVisibility visibility)
    {
        if (string.IsNullOrWhiteSpace(name) || name.Length > 200) throw new ArgumentException("Name is required and must not exceed 200 characters.", nameof(name));
        Name = name.Trim();
        PayloadJson = payloadJson;
        Visibility = visibility;
    }
}
