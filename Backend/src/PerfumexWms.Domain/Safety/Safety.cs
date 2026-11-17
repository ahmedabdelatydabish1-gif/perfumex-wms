using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Safety;

public class HseRule : BaseEntity
{
    public string RuleCode { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string HazardClassification { get; set; } = "FlammableLiquid";
    public decimal MaxAllowedQuantityLiters { get; set; }
    public string RequiredPpe { get; set; } = "Gloves,EyeProtection";
    public bool IsActive { get; set; } = true;
}

public class HazardClassification : BaseEntity
{
    public string ClassCode { get; set; } = string.Empty; // FlammableLiquid, Toxic, Corrosive, PressurizedGas, EcoHazard
    public decimal FlashPointCelsius { get; set; }
    public string UnNumber { get; set; } = string.Empty;
}

public class SdsDocumentLink : BaseEntity
{
    public Guid ItemId { get; set; }
    public Guid DocumentId { get; set; }
    public DateTime SdsRevisionDate { get; set; }
    public DateTime ExpiryDate { get; set; }
    public string EmergencyContact { get; set; } = string.Empty;
}

public class SafetyIncident : BaseEntity
{
    public string IncidentNumber { get; set; } = string.Empty;
    public DateTime IncidentDate { get; set; } = DateTime.UtcNow;
    public Guid LocationId { get; set; }
    public string IncidentType { get; set; } = "Spill"; // Spill, ChemicalExposure, Fire, SlipTripFall, EquipmentDamage
    public string Severity { get; set; } = "Low"; // Low, Medium, High, Fatal
    public string Description { get; set; } = string.Empty;
    public string CorrectiveAction { get; set; } = string.Empty;
    public string Status { get; set; } = "Reported"; // Reported, UnderInvestigation, Closed
}
