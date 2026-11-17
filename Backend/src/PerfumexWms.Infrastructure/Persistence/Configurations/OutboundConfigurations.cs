using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PerfumexWms.Domain.Outbound;

namespace PerfumexWms.Infrastructure.Persistence.Configurations;

public sealed class SalesOrderConfiguration : IEntityTypeConfiguration<SalesOrder>
{
    public void Configure(EntityTypeBuilder<SalesOrder> builder)
    {
        builder.ToTable("SalesOrders");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.OrderNumber).HasMaxLength(64).IsRequired();
        builder.Property(x => x.ExternalReference).HasMaxLength(128);
        builder.Property(x => x.Priority).HasConversion<string>().HasMaxLength(32).IsRequired();
        builder.Property(x => x.Status).HasConversion<string>().HasMaxLength(32).IsRequired();
        builder.Property(x => x.BatchRequirement).HasMaxLength(64).IsRequired();
        builder.Property(x => x.RequiredBatchNumber).HasMaxLength(128);
        builder.Property(x => x.ShippingInstructions).HasMaxLength(1000);
        builder.Property(x => x.DeliveryAddress).HasMaxLength(1000);
        builder.Property(x => x.Carrier).HasMaxLength(128);
        builder.Property(x => x.Notes).HasMaxLength(2000);
        builder.Property(x => x.CancellationReason).HasMaxLength(1000);

        builder.Property(x => x.TotalQuantity).HasPrecision(18, 4);
        builder.Property(x => x.AllocatedQuantity).HasPrecision(18, 4);
        builder.Property(x => x.PickedQuantity).HasPrecision(18, 4);
        builder.Property(x => x.ShippedQuantity).HasPrecision(18, 4);

        builder.HasIndex(x => x.OrderNumber).IsUnique();
        builder.HasIndex(x => x.ExternalReference);
        builder.HasIndex(x => x.CustomerId);
        builder.HasIndex(x => x.WarehouseId);
        builder.HasIndex(x => x.Status);
        builder.HasIndex(x => x.OrderDate);

        builder.HasMany(x => x.Lines)
            .WithOne(x => x.SalesOrder)
            .HasForeignKey(x => x.SalesOrderId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class SalesOrderLineConfiguration : IEntityTypeConfiguration<SalesOrderLine>
{
    public void Configure(EntityTypeBuilder<SalesOrderLine> builder)
    {
        builder.ToTable("SalesOrderLines");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.OrderedQuantity).HasPrecision(18, 4).IsRequired();
        builder.Property(x => x.AllocatedQuantity).HasPrecision(18, 4);
        builder.Property(x => x.PickedQuantity).HasPrecision(18, 4);
        builder.Property(x => x.ShippedQuantity).HasPrecision(18, 4);

        builder.Property(x => x.SpecificBatchNumber).HasMaxLength(128);
        builder.Property(x => x.Status).HasMaxLength(32).IsRequired();
        builder.Property(x => x.Notes).HasMaxLength(1000);

        builder.HasIndex(x => new { x.SalesOrderId, x.LineNumber }).IsUnique();
        builder.HasIndex(x => x.ItemId);
        builder.HasIndex(x => x.ProductVariantId);
    }
}
