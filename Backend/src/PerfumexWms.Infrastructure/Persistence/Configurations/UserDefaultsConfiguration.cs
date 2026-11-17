using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PerfumexWms.Domain.Identity;
namespace PerfumexWms.Infrastructure.Persistence.Configurations;
public sealed class UserDefaultsConfiguration : IEntityTypeConfiguration<UserDefaults>
{
    public void Configure(EntityTypeBuilder<UserDefaults> builder)
    {
        builder.ToTable("UserDefaults"); builder.HasKey(x=>x.Id); builder.HasIndex(x=>x.UserId).IsUnique();
        builder.Property(x=>x.Language).HasMaxLength(5).IsRequired();
        builder.HasOne(x=>x.User).WithOne(x=>x.Defaults).HasForeignKey<UserDefaults>(x=>x.UserId).OnDelete(DeleteBehavior.Restrict);
        builder.HasOne(x=>x.DefaultCompany).WithMany().HasForeignKey(x=>x.DefaultCompanyId).OnDelete(DeleteBehavior.Restrict);
        builder.HasIndex(x=>new { x.DefaultCompanyId, x.DefaultBranchId });
        builder.HasIndex(x=>new { x.DefaultCompanyId, x.DefaultWarehouseId });
        builder.HasOne(x=>x.DefaultBranch).WithMany().HasPrincipalKey(x=>new{x.CompanyId,x.Id}).HasForeignKey(x=>new{x.DefaultCompanyId,x.DefaultBranchId}).OnDelete(DeleteBehavior.Restrict);
        builder.HasOne(x=>x.DefaultWarehouse).WithMany().HasPrincipalKey(x=>new{x.CompanyId,x.Id}).HasForeignKey(x=>new{x.DefaultCompanyId,x.DefaultWarehouseId}).OnDelete(DeleteBehavior.Restrict);
    }
}
