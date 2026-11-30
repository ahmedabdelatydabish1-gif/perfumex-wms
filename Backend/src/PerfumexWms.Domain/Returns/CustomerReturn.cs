using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Returns;

public class CustomerReturn : BaseEntity, ICompanyScoped, IWarehouseScoped
{
    public Guid CompanyId { get; set; }
    public Guid WarehouseId { get; set; }
    public string ReturnRmaNumber { get; set; } = string.Empty;
    public Guid OriginalSalesOrderId { get; set; }
    public Guid CustomerId { get; set; }
    public DateTime IntakeDate { get; set; } = DateTime.UtcNow;
    public string Status { get; set; } = "IntakeComplete"; // IntakeComplete, UnderInspection, Disposed, Closed
    public ICollection<CustomerReturnLine> Lines { get; set; } = new List<CustomerReturnLine>();
}

public class CustomerReturnLine : BaseEntity, ICompanyScoped
{
    public Guid CompanyId { get; set; }
    public Guid CustomerReturnId { get; set; }
    public Guid ItemId { get; set; }
    public Guid? BatchId { get; set; }
    public decimal ReturnedQuantity { get; set; }
    public string ReasonCode { get; set; } = "WrongItem";
    public Guid IsolatedLocationId { get; set; }
    public ReturnInspection? Inspection { get; set; }
}

public class ReturnInspection : BaseEntity, ICompanyScoped
{
    public Guid CompanyId { get; set; }
    public Guid CustomerReturnLineId { get; set; }
    public string EvaluatedCondition { get; set; } = "Sealed"; // Sealed, Opened, Damaged, CounterfeitSuspicion
    public string DispositionDecision { get; set; } = "SellableSealed"; // SellableSealed, TesterSample, Damaged, Quarantine, SupplierReturn, WriteOff
    public string? InspectorNotes { get; set; }
    /// <summary>Cause analysis of the return (tasks20 T146, F52): carrier damage, picking error, product defect, ...</summary>
    public string? RootCause { get; set; }
    public string? PhotoProofUrl { get; set; }
    public bool IsApproved { get; set; }
    public string? ApprovedByUserId { get; set; }
}

public class ReturnDispositionRule : BaseEntity, ICompanyScoped
{
    public Guid CompanyId { get; set; }
    public string ConditionMatch { get; set; } = "Opened";
    public string AllowedDisposition { get; set; } = "TesterSample";
    public bool RequiresSupervisorApproval { get; set; } = true;
    public string TargetWarehouseZone { get; set; } = "REVERSE_LOGISTICS";
}
