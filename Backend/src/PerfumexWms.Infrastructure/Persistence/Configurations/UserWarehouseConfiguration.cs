using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PerfumexWms.Domain.Identity;
namespace PerfumexWms.Infrastructure.Persistence.Configurations;
public sealed class UserWarehouseConfiguration : IEntityTypeConfiguration<UserWarehouse>
{
    public void Configure(EntityTypeBuilder<UserWarehouse> builder)
    {
        builder.ToTable("UserWarehouses"); builder.HasKey(x=>x.Id);
        builder.HasIndex(x=>new{x.UserId,x.CompanyId,x.WarehouseId}).IsUnique().HasFilter("[IsDeleted] = 0");
        builder.HasIndex(x=>new{x.CompanyId,x.WarehouseId});
        builder.HasOne(x=>x.User).WithMany(x=>x.Warehouses).HasForeignKey(x=>x.UserId).OnDelete(DeleteBehavior.Restrict);
        builder.HasOne(x=>x.Warehouse).WithMany(x=>x.UserAssignments).HasPrincipalKey(x=>new{x.CompanyId,x.Id}).HasForeignKey(x=>new{x.CompanyId,x.WarehouseId}).OnDelete(DeleteBehavior.Restrict);
    }
}
