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

public sealed class SerialConfiguration : IEntityTypeConfiguration<Serial>
{
    public void Configure(EntityTypeBuilder<Serial> builder)
    {
        builder.ToTable("Serials");
        builder.HasKey(s => s.Id);
        builder.Property(s => s.Number).HasMaxLength(100).IsRequired();
        builder.Property(s => s.ReceiptRef).HasMaxLength(100);
        builder.Property(s => s.Status).HasMaxLength(50).IsRequired().HasDefaultValue("Available");
        builder.Property(s => s.Notes).HasMaxLength(1000);

        builder.HasIndex(s => new { s.ItemId, s.Number }).IsUnique();
        builder.HasIndex(s => s.Number);

        builder.HasOne(s => s.Item)
            .WithMany()
            .HasForeignKey(s => s.ItemId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(s => s.ProductVariant)
            .WithMany()
            .HasForeignKey(s => s.ProductVariantId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(s => s.Batch)
            .WithMany()
            .HasForeignKey(s => s.BatchId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(s => s.Warehouse)
            .WithMany()
            .HasForeignKey(s => s.WarehouseId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(s => s.Location)
            .WithMany()
            .HasForeignKey(s => s.LocationId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class StockBalanceConfiguration : IEntityTypeConfiguration<StockBalance>
{
    public void Configure(EntityTypeBuilder<StockBalance> builder)
    {
        builder.ToTable("StockBalances");
        builder.HasKey(b => b.Id);
        builder.Property(b => b.Quantity).HasPrecision(18, 4).IsRequired();
        builder.Property(b => b.AllocatedQuantity).HasPrecision(18, 4).HasDefaultValue(0);

        builder.HasIndex(b => new
        {
            b.WarehouseId,
            b.LocationId,
            b.ItemId,
            b.ProductVariantId,
            b.BatchId,
            b.SerialId,
            b.StockStatusId,
            b.ProductConditionId,
            b.UomId
        }).IsUnique();

        builder.HasIndex(b => new { b.WarehouseId, b.ItemId });
        builder.HasIndex(b => b.LocationId);

        builder.HasOne(b => b.Warehouse)
            .WithMany()
            .HasForeignKey(b => b.WarehouseId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(b => b.Location)
            .WithMany()
            .HasForeignKey(b => b.LocationId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(b => b.Item)
            .WithMany()
            .HasForeignKey(b => b.ItemId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(b => b.ProductVariant)
            .WithMany()
            .HasForeignKey(b => b.ProductVariantId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(b => b.Batch)
            .WithMany()
            .HasForeignKey(b => b.BatchId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(b => b.Serial)
            .WithMany()
            .HasForeignKey(b => b.SerialId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(b => b.StockStatus)
            .WithMany()
            .HasForeignKey(b => b.StockStatusId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(b => b.ProductCondition)
            .WithMany()
            .HasForeignKey(b => b.ProductConditionId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(b => b.Uom)
            .WithMany()
            .HasForeignKey(b => b.UomId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class StockTransactionConfiguration : IEntityTypeConfiguration<StockTransaction>
{
    public void Configure(EntityTypeBuilder<StockTransaction> builder)
    {
        builder.ToTable("StockTransactions");
        builder.HasKey(t => t.Id);
        builder.Property(t => t.TransactionNumber).HasMaxLength(100).IsRequired();
        builder.Property(t => t.Type).HasMaxLength(50).IsRequired();
        builder.Property(t => t.DocumentType).HasMaxLength(50);
        builder.Property(t => t.DocumentRef).HasMaxLength(100);
        builder.Property(t => t.Status).HasMaxLength(50).IsRequired().HasDefaultValue("Posted");
        builder.Property(t => t.Reason).HasMaxLength(500);
        builder.Property(t => t.ApprovalRef).HasMaxLength(100);
        builder.Property(t => t.UserId).HasMaxLength(100);
        builder.Property(t => t.Notes).HasMaxLength(1000);

        builder.HasIndex(t => t.TransactionNumber).IsUnique();
        builder.HasIndex(t => t.TransactionDate);
        builder.HasIndex(t => t.DocumentRef);

        builder.HasMany(t => t.Movements)
            .WithOne(m => m.Transaction)
            .HasForeignKey(m => m.TransactionId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasMany(t => t.LedgerEntries)
            .WithOne(l => l.Transaction)
            .HasForeignKey(l => l.TransactionId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class StockMovementConfiguration : IEntityTypeConfiguration<StockMovement>
{
    public void Configure(EntityTypeBuilder<StockMovement> builder)
    {
        builder.ToTable("StockMovements");
        builder.HasKey(m => m.Id);
        builder.Property(m => m.Type).HasMaxLength(50).IsRequired();
        builder.Property(m => m.DocumentRef).HasMaxLength(100);
        builder.Property(m => m.PackagingUnit).HasMaxLength(100);
        builder.Property(m => m.Quantity).HasPrecision(18, 4).IsRequired();
        builder.Property(m => m.UserId).HasMaxLength(100);
        builder.Property(m => m.Reason).HasMaxLength(500);
        builder.Property(m => m.ApprovalRef).HasMaxLength(100);
        builder.Property(m => m.Notes).HasMaxLength(1000);

        builder.HasIndex(m => m.TransactionId);
        builder.HasIndex(m => m.ItemId);
        builder.HasIndex(m => m.Timestamp);

        builder.HasOne(m => m.Transaction)
            .WithMany(t => t.Movements)
            .HasForeignKey(m => m.TransactionId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(m => m.Item)
            .WithMany()
            .HasForeignKey(m => m.ItemId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(m => m.Brand)
            .WithMany()
            .HasForeignKey(m => m.BrandId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(m => m.ProductVariant)
            .WithMany()
            .HasForeignKey(m => m.ProductVariantId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(m => m.Batch)
            .WithMany()
            .HasForeignKey(m => m.BatchId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(m => m.Serial)
            .WithMany()
            .HasForeignKey(m => m.SerialId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(m => m.Uom)
            .WithMany()
            .HasForeignKey(m => m.UomId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(m => m.FromWarehouse)
            .WithMany()
            .HasForeignKey(m => m.FromWarehouseId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(m => m.ToWarehouse)
            .WithMany()
            .HasForeignKey(m => m.ToWarehouseId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(m => m.FromLocation)
            .WithMany()
            .HasForeignKey(m => m.FromLocationId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(m => m.ToLocation)
            .WithMany()
            .HasForeignKey(m => m.ToLocationId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(m => m.FromStockStatus)
            .WithMany()
            .HasForeignKey(m => m.FromStockStatusId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(m => m.ToStockStatus)
            .WithMany()
            .HasForeignKey(m => m.ToStockStatusId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(m => m.FromProductCondition)
            .WithMany()
            .HasForeignKey(m => m.FromProductConditionId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(m => m.ToProductCondition)
            .WithMany()
            .HasForeignKey(m => m.ToProductConditionId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class StockLedgerConfiguration : IEntityTypeConfiguration<StockLedger>
{
    public void Configure(EntityTypeBuilder<StockLedger> builder)
    {
        builder.ToTable("StockLedgers");
        builder.HasKey(l => l.Id);
        builder.Property(l => l.TransactionType).HasMaxLength(50).IsRequired();
        builder.Property(l => l.DocumentRef).HasMaxLength(100);
        builder.Property(l => l.PackagingUnit).HasMaxLength(100);
        builder.Property(l => l.QuantityDelta).HasPrecision(18, 4).IsRequired();
        builder.Property(l => l.BalanceBefore).HasPrecision(18, 4).IsRequired();
        builder.Property(l => l.BalanceAfter).HasPrecision(18, 4).IsRequired();
        builder.Property(l => l.UserId).HasMaxLength(100);
        builder.Property(l => l.Reason).HasMaxLength(500);
        builder.Property(l => l.ApprovalRef).HasMaxLength(100);
        builder.Property(l => l.Notes).HasMaxLength(1000);

        builder.HasIndex(l => l.TransactionId);
        builder.HasIndex(l => new { l.WarehouseId, l.ItemId, l.Timestamp });
        builder.HasIndex(l => l.LocationId);

        builder.HasOne(l => l.Transaction)
            .WithMany(t => t.LedgerEntries)
            .HasForeignKey(l => l.TransactionId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(l => l.Movement)
            .WithMany()
            .HasForeignKey(l => l.MovementId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(l => l.Item)
            .WithMany()
            .HasForeignKey(l => l.ItemId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(l => l.Brand)
            .WithMany()
            .HasForeignKey(l => l.BrandId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(l => l.ProductVariant)
            .WithMany()
            .HasForeignKey(l => l.ProductVariantId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(l => l.Warehouse)
            .WithMany()
            .HasForeignKey(l => l.WarehouseId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(l => l.Location)
            .WithMany()
            .HasForeignKey(l => l.LocationId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(l => l.Batch)
            .WithMany()
            .HasForeignKey(l => l.BatchId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(l => l.Serial)
            .WithMany()
            .HasForeignKey(l => l.SerialId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(l => l.StockStatus)
            .WithMany()
            .HasForeignKey(l => l.StockStatusId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(l => l.ProductCondition)
            .WithMany()
            .HasForeignKey(l => l.ProductConditionId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(l => l.Uom)
            .WithMany()
            .HasForeignKey(l => l.UomId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(l => l.ReversedLedger)
            .WithMany()
            .HasForeignKey(l => l.ReversedLedgerId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
