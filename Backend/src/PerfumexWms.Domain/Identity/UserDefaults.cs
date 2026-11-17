using PerfumexWms.Domain.Common;
using PerfumexWms.Domain.Companies;
using PerfumexWms.Domain.Warehouses;
namespace PerfumexWms.Domain.Identity;
public sealed class UserDefaults : BaseEntity
{
    private UserDefaults() { }
    public UserDefaults(Guid userId, string language = "en") { if(userId==Guid.Empty) throw new ArgumentException("User is required.",nameof(userId)); UserId=userId; Language=NormalizeLanguage(language); }
    public Guid UserId { get; private set; }
    public User User { get; private set; } = null!;
    public Guid? DefaultCompanyId { get; private set; }
    public Company? DefaultCompany { get; private set; }
    public Guid? DefaultBranchId { get; private set; }
    public Branch? DefaultBranch { get; private set; }
    public Guid? DefaultWarehouseId { get; private set; }
    public Warehouse? DefaultWarehouse { get; private set; }
    public string Language { get; private set; } = "en";
    public void SetDefaults(Guid? companyId, Guid? branchId, Guid? warehouseId, string language)
    {
        if ((branchId.HasValue || warehouseId.HasValue) && !companyId.HasValue) throw new ArgumentException("A company is required when setting a branch or warehouse.",nameof(companyId));
        DefaultCompanyId=companyId; DefaultBranchId=branchId; DefaultWarehouseId=warehouseId; Language=NormalizeLanguage(language);
    }
    private static string NormalizeLanguage(string language)
    {
        if (string.IsNullOrWhiteSpace(language)) throw new ArgumentException("Language is required.",nameof(language));
        var normalized=language.Trim().ToLowerInvariant();
        if (normalized is not ("en" or "ar")) throw new ArgumentException("Language must be en or ar.",nameof(language));
        return normalized;
    }
}
