using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PerfumexWms.Domain.Identity;
namespace PerfumexWms.Infrastructure.Persistence.Configurations;
public sealed class UserBranchConfiguration : IEntityTypeConfiguration<UserBranch>
{
    public void Configure(EntityTypeBuilder<UserBranch> builder)
    {
        builder.ToTable("UserBranches"); builder.HasKey(x=>x.Id);
        builder.HasIndex(x=>new{x.UserId,x.CompanyId,x.BranchId}).IsUnique().HasFilter("[IsDeleted] = 0");
        builder.HasIndex(x=>new{x.CompanyId,x.BranchId});
        builder.HasOne(x=>x.User).WithMany(x=>x.Branches).HasForeignKey(x=>x.UserId).OnDelete(DeleteBehavior.Restrict);
        builder.HasOne(x=>x.Branch).WithMany(x=>x.UserMemberships).HasPrincipalKey(x=>new{x.CompanyId,x.Id}).HasForeignKey(x=>new{x.CompanyId,x.BranchId}).OnDelete(DeleteBehavior.Restrict);
    }
}
