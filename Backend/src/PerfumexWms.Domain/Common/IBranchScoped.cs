namespace PerfumexWms.Domain.Common;

/// <summary>Marks data isolated to a company and branch pair.</summary>
public interface IBranchScoped
{
    Guid CompanyId { get; set; }
    Guid BranchId { get; set; }
}
