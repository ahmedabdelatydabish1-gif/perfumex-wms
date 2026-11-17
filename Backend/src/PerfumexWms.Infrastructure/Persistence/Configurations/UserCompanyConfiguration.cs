using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PerfumexWms.Domain.Identity;
namespace PerfumexWms.Infrastructure.Persistence.Configurations;
public sealed class UserCompanyConfiguration : IEntityTypeConfiguration<UserCompany>
{
    public void Configure(EntityTypeBuilder<UserCompany> builder)
    {
        builder.ToTable("UserCompanies"); builder.HasKey(x=>x.Id);
        builder.HasIndex(x=>new{x.UserId,x.CompanyId}).IsUnique().HasFilter("[IsDeleted] = 0");
        builder.HasIndex(x=>x.CompanyId);
        builder.HasOne(x=>x.User).WithMany(x=>x.Companies).HasForeignKey(x=>x.UserId).OnDelete(DeleteBehavior.Restrict);
        builder.HasOne(x=>x.Company).WithMany(x=>x.UserMemberships).HasForeignKey(x=>x.CompanyId).OnDelete(DeleteBehavior.Restrict);
    }
}
