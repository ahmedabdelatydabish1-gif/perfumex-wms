using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PerfumexWms.Domain.Inventory;

namespace PerfumexWms.Infrastructure.Persistence.Configurations;

public sealed class StockStatusConfiguration : IEntityTypeConfiguration<StockStatus>
{
    public void Configure(EntityTypeBuilder<StockStatus> builder)
    {
        builder.ToTable("StockStatuses");
        builder.HasKey(s => s.Id);
        builder.Property(s => s.Code).HasMaxLength(50).IsRequired();
        builder.Property(s => s.Name).HasMaxLength(100).IsRequired();
        builder.Property(s => s.NameAr).HasMaxLength(100);
        builder.Property(s => s.Description).HasMaxLength(500);
        builder.Property(s => s.IsAvailable).IsRequired();
        builder.Property(s => s.IsSystem).HasDefaultValue(true);
        builder.Property(s => s.IsActive).HasDefaultValue(true);

        builder.HasIndex(s => s.Code).IsUnique();
    }
}

public sealed class BatchConfiguration : IEntityTypeConfiguration<Batch>
{
    public void Configure(EntityTypeBuilder<Batch> builder)
    {
        builder.ToTable("Batches");
        builder.HasKey(b => b.Id);
        builder.Property(b => b.Number).HasMaxLength(100).IsRequired();
        builder.Property(b => b.SupplierBatchCode).HasMaxLength(100);
        builder.Property(b => b.InternalBatchCode).HasMaxLength(100);
        builder.Property(b => b.QcStatus).HasMaxLength(50).IsRequired().HasDefaultValue("Pending");
        builder.Property(b => b.Status).HasMaxLength(50).IsRequired().HasDefaultValue("Active");
        builder.Property(b => b.Notes).HasMaxLength(1000);

        builder.HasIndex(b => new { b.ItemId, b.Number }).IsUnique();

        builder.HasOne(b => b.Item)
            .WithMany()
            .HasForeignKey(b => b.ItemId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(b => b.Brand)
            .WithMany()
            .HasForeignKey(b => b.BrandId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(b => b.Supplier)
            .WithMany()
            .HasForeignKey(b => b.SupplierId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(b => b.Manufacturer)
            .WithMany()
            .HasForeignKey(b => b.ManufacturerId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
