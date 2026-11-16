namespace PerfumexWms.Domain.Common;

/// <summary>Marks data that belongs to one company and must be isolated per company.</summary>
public interface ICompanyScoped
{
    Guid CompanyId { get; set; }
}
