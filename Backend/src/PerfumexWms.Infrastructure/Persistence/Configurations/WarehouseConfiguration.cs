using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PerfumexWms.Domain.Warehouses;

namespace PerfumexWms.Infrastructure.Persistence.Configurations;

public sealed class WarehouseConfiguration : IEntityTypeConfiguration<Warehouse>
{
    public void Configure(EntityTypeBuilder<Warehouse> builder)
    {
        builder.ToTable("Warehouses");
        builder.HasKey(warehouse => warehouse.Id);
        builder.Property(warehouse => warehouse.Code).HasMaxLength(50).IsRequired();
        builder.Property(warehouse => warehouse.Name).HasMaxLength(200).IsRequired();
        builder.Property(warehouse => warehouse.Type).HasMaxLength(50).IsRequired();
        builder.Property(warehouse => warehouse.Address).HasMaxLength(1000);
        builder.Property(warehouse => warehouse.Capacity).HasPrecision(18, 3);
        builder.Property(warehouse => warehouse.IsActive).HasDefaultValue(true);
        builder.HasAlternateKey(warehouse => new { warehouse.CompanyId, warehouse.Id });
        builder.HasIndex(warehouse => new { warehouse.CompanyId, warehouse.Code }).IsUnique();
        builder.HasOne(warehouse => warehouse.Company).WithMany(company => company.Warehouses)
            .HasForeignKey(warehouse => warehouse.CompanyId).OnDelete(DeleteBehavior.Restrict);
        builder.HasOne(warehouse => warehouse.Branch).WithMany(branch => branch.Warehouses)
            .HasPrincipalKey(branch => new { branch.CompanyId, branch.Id })
            .HasForeignKey(warehouse => new { warehouse.CompanyId, warehouse.BranchId })
            .OnDelete(DeleteBehavior.Restrict);
        builder.HasOne(warehouse => warehouse.Manager).WithMany()
            .HasForeignKey(warehouse => warehouse.ManagerUserId).OnDelete(DeleteBehavior.Restrict);
    }
}
