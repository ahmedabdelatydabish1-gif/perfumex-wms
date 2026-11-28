using PerfumexWms.Domain.Common;
using PerfumexWms.Domain.Companies;
namespace PerfumexWms.Domain.Identity;

public sealed class UserBranch : BaseEntity, ICompanyScoped, IBranchScoped
{
    private UserBranch()
    {
    }
    public UserBranch(Guid userId, Guid companyId, Guid branchId)
    {
        if (userId == Guid.Empty)
            throw new ArgumentException("User is required.", nameof(userId));
        if (companyId == Guid.Empty)
            throw new ArgumentException("Company is required.", nameof(companyId));
        if (branchId == Guid.Empty)
            throw new ArgumentException("Branch is required.", nameof(branchId));
        UserId = userId;
        CompanyId = companyId;
        BranchId = branchId;
    }
    public Guid UserId
    {
        get; private set;
    }
    public User User { get; private set; } = null!;
    public Guid CompanyId
    {
        get; private set;
    }
    public Guid BranchId
    {
        get; private set;
    }
    public Branch Branch { get; private set; } = null!;
}
