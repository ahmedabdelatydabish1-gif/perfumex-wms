using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Quality;

public sealed class QcInspectionTemplate : BaseEntity
{
    private readonly List<QcChecklist> _checklists = [];
    private readonly List<QcSamplingRule> _samplingRules = [];

    private QcInspectionTemplate() { }

    public QcInspectionTemplate(
        string code,
        string name,
        string targetType, // Fragrance, Cosmetics, Packaging, RawMaterials
        string version,
        DateTime effectiveDate,
        Guid? targetCategoryId = null,
        Guid? targetBrandId = null,
        string? notes = null)
    {
        Code = code;
        Name = name;
        TargetType = targetType;
        Version = version;
        EffectiveDate = effectiveDate;
        TargetCategoryId = targetCategoryId;
        TargetBrandId = targetBrandId;
        Notes = notes;
        ApprovalStatus = "Approved"; // Draft, PendingApproval, Approved, Deprecated
    }

    public string Code { get; private set; } = null!;
    public string Name { get; private set; } = null!;
    public string TargetType { get; private set; } = null!;
    public string Version { get; private set; } = null!;
    public DateTime EffectiveDate { get; private set; }
    public Guid? TargetCategoryId { get; private set; }
    public Guid? TargetBrandId { get; private set; }
    public string ApprovalStatus { get; private set; } = "Approved";
    public string? Notes { get; private set; }

    public IReadOnlyCollection<QcChecklist> Checklists => _checklists.AsReadOnly();
    public IReadOnlyCollection<QcSamplingRule> SamplingRules => _samplingRules.AsReadOnly();

    public void AddChecklist(QcChecklist checklist)
    {
        _checklists.Add(checklist);
    }

    public void AddSamplingRule(QcSamplingRule rule)
    {
        _samplingRules.Add(rule);
    }
}

public sealed class QcChecklist : BaseEntity
{
    private readonly List<QcChecklistItem> _items = [];

    private QcChecklist() { }

    public QcChecklist(Guid templateId, string sectionName, int displayOrder = 0)
    {
        TemplateId = templateId;
        SectionName = sectionName;
        DisplayOrder = displayOrder;
    }

    public Guid TemplateId { get; private set; }
    public string SectionName { get; private set; } = null!;
    public int DisplayOrder { get; private set; }

    public IReadOnlyCollection<QcChecklistItem> Items => _items.AsReadOnly();

    public void AddItem(string checkpointName, string? description, bool isMandatory, bool evidenceRequired, string resultType = "PassFail")
    {
        _items.Add(new QcChecklistItem(Id, checkpointName, description, isMandatory, evidenceRequired, resultType, _items.Count + 1));
    }
}

public sealed class QcChecklistItem : BaseEntity
{
    private QcChecklistItem() { }

    public QcChecklistItem(
        Guid checklistId,
        string checkpointName,
        string? description,
        bool isMandatory,
        bool evidenceRequired,
        string resultType = "PassFail", // PassFail, Text, NumericRange, Select
        int order = 0)
    {
        ChecklistId = checklistId;
        CheckpointName = checkpointName;
        Description = description;
        IsMandatory = isMandatory;
        EvidenceRequired = evidenceRequired;
        ResultType = resultType;
        Order = order;
    }

    public Guid ChecklistId { get; private set; }
    public string CheckpointName { get; private set; } = null!;
    public string? Description { get; private set; }
    public bool IsMandatory { get; private set; }
    public bool EvidenceRequired { get; private set; }
    public string ResultType { get; private set; } = "PassFail";
    public int Order { get; private set; }
}

public sealed class QcSamplingRule : BaseEntity
{
    private QcSamplingRule() { }

    public QcSamplingRule(
        Guid templateId,
        string strategy, // Full100Percent, FixedCount, Percentage, RiskBased, ExtraOnNcr
        decimal parameterValue = 10m, // e.g. 10 items or 10 percent
        int minSampleSize = 1,
        int? maxSampleSize = null,
        string? notes = null)
    {
        TemplateId = templateId;
        Strategy = strategy;
        ParameterValue = parameterValue;
        MinSampleSize = minSampleSize;
        MaxSampleSize = maxSampleSize;
        Notes = notes;
    }

    public Guid TemplateId { get; private set; }
    public string Strategy { get; private set; } = null!;
    public decimal ParameterValue { get; private set; }
    public int MinSampleSize { get; private set; }
    public int? MaxSampleSize { get; private set; }
    public string? Notes { get; private set; }
}
