using PerfumexWms.Domain.Common;
using PerfumexWms.Domain.Companies;
namespace PerfumexWms.Domain.Identity;
public sealed class UserCompany : BaseEntity, ICompanyScoped
{
    private UserCompany() { }
    public UserCompany(Guid userId, Guid companyId) { if(userId==Guid.Empty) throw new ArgumentException("User is required.",nameof(userId)); if(companyId==Guid.Empty) throw new ArgumentException("Company is required.",nameof(companyId)); UserId=userId; CompanyId=companyId; }
    public Guid UserId { get; private set; }
    public User User { get; private set; } = null!;
    public Guid CompanyId { get; private set; }
    public Company Company { get; private set; } = null!;
}
