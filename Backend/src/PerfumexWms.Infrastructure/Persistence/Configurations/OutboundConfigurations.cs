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
        builder.Property(x => x.CurrencyCode).HasMaxLength(3).IsRequired().HasDefaultValue("AED");
        builder.Property(x => x.CreditReleasedBy).HasMaxLength(100);
        builder.Property(x => x.CreditReleaseReason).HasMaxLength(500);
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


public sealed class AllocationConfiguration : IEntityTypeConfiguration<Allocation>
{
    public void Configure(EntityTypeBuilder<Allocation> builder)
    {
        builder.ToTable("Allocations");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.AllocatedQuantity).HasPrecision(18, 4).IsRequired();
        builder.Property(x => x.Status).HasConversion<string>().HasMaxLength(32).IsRequired();
        builder.Property(x => x.StrategyUsed).HasConversion<string>().HasMaxLength(32).IsRequired();
        builder.Property(x => x.Notes).HasMaxLength(1000);
        builder.HasIndex(x => new { x.SalesOrderLineId, x.Status });
        builder.HasIndex(x => new { x.WarehouseId, x.LocationId, x.ItemId });
        builder.HasIndex(x => x.BatchId);
        builder.HasIndex(x => x.SerialId);
    }
}

public sealed class ReservationConfiguration : IEntityTypeConfiguration<Reservation>
{
    public void Configure(EntityTypeBuilder<Reservation> builder)
    {
        builder.ToTable("Reservations");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Quantity).HasPrecision(18, 4).IsRequired();
        builder.Property(x => x.Status).HasConversion<string>().HasMaxLength(32).IsRequired();
        builder.Property(x => x.CancellationReason).HasMaxLength(1000);
        builder.Property(x => x.Notes).HasMaxLength(1000);
        builder.HasIndex(x => new { x.WarehouseId, x.ItemId, x.Status, x.ReservedUntil });
        builder.HasIndex(x => x.SalesOrderId);
        builder.HasIndex(x => new { x.Priority, x.ReservedUntil });
    }
}

public sealed class ReservationPolicyConfiguration : IEntityTypeConfiguration<ReservationPolicy>
{
    public void Configure(EntityTypeBuilder<ReservationPolicy> builder)
    {
        builder.ToTable("ReservationPolicies");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.CompetingOrderPriorityRule).HasMaxLength(64).IsRequired();
        builder.HasIndex(x => new { x.CompanyId, x.WarehouseId }).IsUnique();
        builder.HasIndex(x => x.IsActive);
    }
}

public sealed class AllocationRuleConfiguration : IEntityTypeConfiguration<AllocationRule>
{
    public void Configure(EntityTypeBuilder<AllocationRule> builder)
    {
        builder.ToTable("AllocationRules");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.DefaultStrategy).HasConversion<string>().HasMaxLength(32).IsRequired();
        builder.HasIndex(x => new { x.CompanyId, x.WarehouseId, x.IsActive });
        builder.HasIndex(x => new { x.ItemId, x.CustomerId });
    }
}

public sealed class WaveConfiguration : IEntityTypeConfiguration<Wave>
{
    public void Configure(EntityTypeBuilder<Wave> builder)
    {
        builder.ToTable("Waves");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.WaveNumber).HasMaxLength(64).IsRequired();
        builder.Property(x => x.PickingMethod).HasConversion<string>().HasMaxLength(32).IsRequired();
        builder.Property(x => x.Status).HasConversion<string>().HasMaxLength(32).IsRequired();
        builder.Property(x => x.AssignedTeam).HasMaxLength(128);
        builder.Property(x => x.Notes).HasMaxLength(1000);
        builder.Property(x => x.TotalQuantity).HasPrecision(18, 4);
        builder.HasIndex(x => x.WaveNumber).IsUnique();
        builder.HasIndex(x => new { x.WarehouseId, x.Status, x.Priority });
        builder.HasMany(x => x.Orders).WithOne(x => x.Wave).HasForeignKey(x => x.WaveId).OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class WaveOrderConfiguration : IEntityTypeConfiguration<WaveOrder>
{
    public void Configure(EntityTypeBuilder<WaveOrder> builder)
    {
        builder.ToTable("WaveOrders");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Status).HasMaxLength(32).IsRequired();
        builder.HasIndex(x => new { x.WaveId, x.SalesOrderId }).IsUnique();
        builder.HasIndex(x => new { x.WaveId, x.SequenceOrder });
        builder.HasIndex(x => x.SalesOrderId);
    }
}

public sealed class PickingTaskConfiguration : IEntityTypeConfiguration<PickingTask>
{
    public void Configure(EntityTypeBuilder<PickingTask> builder)
    {
        builder.ToTable("PickingTasks");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.TaskNumber).HasMaxLength(64).IsRequired();
        builder.Property(x => x.PickingMethod).HasConversion<string>().HasMaxLength(32).IsRequired();
        builder.Property(x => x.Status).HasConversion<string>().HasMaxLength(32).IsRequired();
        builder.Property(x => x.Zone).HasMaxLength(64);
        builder.Property(x => x.Notes).HasMaxLength(1000);
        builder.Property(x => x.TotalRequestedQuantity).HasPrecision(18, 4);
        builder.Property(x => x.TotalPickedQuantity).HasPrecision(18, 4);
        builder.HasIndex(x => x.TaskNumber).IsUnique();
        builder.HasIndex(x => new { x.WarehouseId, x.Status });
        builder.HasIndex(x => x.WaveId);
        builder.HasMany(x => x.Lines).WithOne(x => x.PickingTask).HasForeignKey(x => x.PickingTaskId).OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class PickingLineConfiguration : IEntityTypeConfiguration<PickingLine>
{
    public void Configure(EntityTypeBuilder<PickingLine> builder)
    {
        builder.ToTable("PickingLines");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.RequestedQuantity).HasPrecision(18, 4).IsRequired();
        builder.Property(x => x.PickedQuantity).HasPrecision(18, 4);
        builder.Property(x => x.ToteBarcode).HasMaxLength(128);
        builder.Property(x => x.Status).HasMaxLength(32).IsRequired();
        builder.HasIndex(x => new { x.PickingTaskId, x.SequenceNumber }).IsUnique();
        builder.HasIndex(x => x.SalesOrderLineId);
    }
}

public sealed class PickPathRuleConfiguration : IEntityTypeConfiguration<PickPathRule>
{
    public void Configure(EntityTypeBuilder<PickPathRule> builder)
    {
        builder.ToTable("PickPathRules");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.ZoneOrder).HasMaxLength(256).IsRequired();
        builder.Property(x => x.AisleDirection).HasMaxLength(32).IsRequired();
        builder.Property(x => x.RackSequence).HasMaxLength(32).IsRequired();
        builder.Property(x => x.BinSequence).HasMaxLength(32).IsRequired();
        builder.HasIndex(x => new { x.CompanyId, x.WarehouseId, x.IsActive });
    }
}

public sealed class ShortPickRecordConfiguration : IEntityTypeConfiguration<ShortPickRecord>
{
    public void Configure(EntityTypeBuilder<ShortPickRecord> builder)
    {
        builder.ToTable("ShortPickRecords");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.RequestedQuantity).HasPrecision(18, 4).IsRequired();
        builder.Property(x => x.PickedQuantity).HasPrecision(18, 4).IsRequired();
        builder.Property(x => x.ShortQuantity).HasPrecision(18, 4).IsRequired();
        builder.Property(x => x.Reason).HasMaxLength(128).IsRequired();
        builder.Property(x => x.ActionTaken).HasMaxLength(64).IsRequired();
        builder.Property(x => x.Notes).HasMaxLength(1000);
        builder.HasIndex(x => x.PickingLineId);
    }
}

public sealed class PackingOrderConfiguration : IEntityTypeConfiguration<PackingOrder>
{
    public void Configure(EntityTypeBuilder<PackingOrder> builder)
    {
        builder.ToTable("PackingOrders");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.PackingOrderNumber).HasMaxLength(64).IsRequired();
        builder.Property(x => x.PackingStation).HasMaxLength(64);
        builder.Property(x => x.Status).HasConversion<string>().HasMaxLength(32).IsRequired();
        builder.Property(x => x.TotalWeight).HasPrecision(18, 4);
        builder.HasIndex(x => x.PackingOrderNumber).IsUnique();
        builder.HasIndex(x => new { x.WarehouseId, x.Status });
        builder.HasIndex(x => x.SalesOrderId);
        builder.HasMany(x => x.Packages).WithOne(x => x.PackingOrder).HasForeignKey(x => x.PackingOrderId).OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class PackageConfiguration : IEntityTypeConfiguration<Package>
{
    public void Configure(EntityTypeBuilder<Package> builder)
    {
        builder.ToTable("Packages");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.PackageBarcode).HasMaxLength(128).IsRequired();
        builder.Property(x => x.Length).HasPrecision(18, 4);
        builder.Property(x => x.Width).HasPrecision(18, 4);
        builder.Property(x => x.Height).HasPrecision(18, 4);
        builder.Property(x => x.TareWeight).HasPrecision(18, 4);
        builder.Property(x => x.GrossWeight).HasPrecision(18, 4);
        builder.Property(x => x.EstimatedWeight).HasPrecision(18, 4);
        builder.Property(x => x.Status).HasConversion<string>().HasMaxLength(32).IsRequired();
        builder.HasIndex(x => x.PackageBarcode).IsUnique();
        builder.HasIndex(x => x.PackingOrderId);
        builder.HasMany(x => x.Contents).WithOne(x => x.Package).HasForeignKey(x => x.PackageId).OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class PackageContentConfiguration : IEntityTypeConfiguration<PackageContent>
{
    public void Configure(EntityTypeBuilder<PackageContent> builder)
    {
        builder.ToTable("PackageContents");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Quantity).HasPrecision(18, 4).IsRequired();
        builder.HasIndex(x => new { x.PackageId, x.ItemId, x.BatchId });
        builder.HasIndex(x => x.SerialId);
    }
}

public sealed class PackageTypeConfiguration : IEntityTypeConfiguration<PackageType>
{
    public void Configure(EntityTypeBuilder<PackageType> builder)
    {
        builder.ToTable("PackageTypes");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Code).HasMaxLength(64).IsRequired();
        builder.Property(x => x.Name).HasMaxLength(128).IsRequired();
        builder.Property(x => x.InnerLength).HasPrecision(18, 4);
        builder.Property(x => x.InnerWidth).HasPrecision(18, 4);
        builder.Property(x => x.InnerHeight).HasPrecision(18, 4);
        builder.Property(x => x.MaxWeight).HasPrecision(18, 4);
        builder.Property(x => x.TareWeight).HasPrecision(18, 4);
        builder.HasIndex(x => x.Code).IsUnique();
        builder.HasIndex(x => x.IsActive);
    }
}

public sealed class PackageValidationRuleConfiguration : IEntityTypeConfiguration<PackageValidationRule>
{
    public void Configure(EntityTypeBuilder<PackageValidationRule> builder)
    {
        builder.ToTable("PackageValidationRules");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.WeightTolerancePercentage).HasPrecision(9, 4);
        builder.HasIndex(x => new { x.CompanyId, x.WarehouseId }).IsUnique();
    }
}

public sealed class KittingTemplateConfiguration : IEntityTypeConfiguration<KittingTemplate>
{
    public void Configure(EntityTypeBuilder<KittingTemplate> builder)
    {
        builder.ToTable("KittingTemplates");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.TemplateCode).HasMaxLength(64).IsRequired();
        builder.Property(x => x.Name).HasMaxLength(128).IsRequired();
        builder.Property(x => x.AssemblyInstructions).HasMaxLength(2000);
        builder.HasIndex(x => x.TemplateCode).IsUnique();
        builder.HasMany(x => x.Components).WithOne(x => x.KittingTemplate).HasForeignKey(x => x.KittingTemplateId).OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class KittingComponentConfiguration : IEntityTypeConfiguration<KittingComponent>
{
    public void Configure(EntityTypeBuilder<KittingComponent> builder)
    {
        builder.ToTable("KittingComponents");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Quantity).HasPrecision(18, 4).IsRequired();
        builder.Property(x => x.Notes).HasMaxLength(1000);
        builder.HasIndex(x => new { x.KittingTemplateId, x.ComponentItemId }).IsUnique();
    }
}

public sealed class KittingSessionConfiguration : IEntityTypeConfiguration<KittingSession>
{
    public void Configure(EntityTypeBuilder<KittingSession> builder)
    {
        builder.ToTable("KittingSessions");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.SessionNumber).HasMaxLength(64).IsRequired();
        builder.Property(x => x.KitBarcode).HasMaxLength(128).IsRequired();
        builder.Property(x => x.QuantityToProduce).HasPrecision(18, 4);
        builder.Property(x => x.QuantityProduced).HasPrecision(18, 4);
        builder.Property(x => x.Status).HasMaxLength(32).IsRequired();
        builder.HasIndex(x => x.SessionNumber).IsUnique();
        builder.HasIndex(x => x.KitBarcode).IsUnique();
    }
}

public sealed class ShipmentConfiguration : IEntityTypeConfiguration<Shipment>
{
    public void Configure(EntityTypeBuilder<Shipment> builder)
    {
        builder.ToTable("Shipments");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.ShipmentNumber).HasMaxLength(64).IsRequired();
        builder.Property(x => x.Carrier).HasMaxLength(128);
        builder.Property(x => x.TrackingNumber).HasMaxLength(128);
        builder.Property(x => x.ShippingMethod).HasMaxLength(64);
        builder.Property(x => x.DestinationAddress).HasMaxLength(1000);
        builder.Property(x => x.Status).HasConversion<string>().HasMaxLength(32).IsRequired();
        builder.Property(x => x.TotalWeight).HasPrecision(18, 4);
        builder.HasIndex(x => x.ShipmentNumber).IsUnique();
        builder.HasIndex(x => x.TrackingNumber);
        builder.HasIndex(x => new { x.WarehouseId, x.Status });
        builder.HasIndex(x => x.SalesOrderId);
    }
}

public sealed class ShipmentConsolidationConfiguration : IEntityTypeConfiguration<ShipmentConsolidation>
{
    public void Configure(EntityTypeBuilder<ShipmentConsolidation> builder)
    {
        builder.ToTable("ShipmentConsolidations");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.ConsolidationNumber).HasMaxLength(64).IsRequired();
        builder.Property(x => x.Carrier).HasMaxLength(128).IsRequired();
        builder.Property(x => x.DestinationHub).HasMaxLength(256);
        builder.Property(x => x.Status).HasMaxLength(32).IsRequired();
        builder.HasIndex(x => x.ConsolidationNumber).IsUnique();
    }
}

public sealed class PartialShipmentRecordConfiguration : IEntityTypeConfiguration<PartialShipmentRecord>
{
    public void Configure(EntityTypeBuilder<PartialShipmentRecord> builder)
    {
        builder.ToTable("PartialShipmentRecords");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.ShippedQuantity).HasPrecision(18, 4);
        builder.Property(x => x.RemainingQuantity).HasPrecision(18, 4);
        builder.Property(x => x.BackorderReference).HasMaxLength(128);
        builder.HasIndex(x => x.SalesOrderId);
        builder.HasIndex(x => x.ShipmentId);
    }
}

public sealed class DispatchConfiguration : IEntityTypeConfiguration<Dispatch>
{
    public void Configure(EntityTypeBuilder<Dispatch> builder)
    {
        builder.ToTable("Dispatches");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.DispatchNumber).HasMaxLength(64).IsRequired();
        builder.Property(x => x.VehicleNumber).HasMaxLength(64).IsRequired();
        builder.Property(x => x.DriverName).HasMaxLength(128).IsRequired();
        builder.Property(x => x.DriverPhone).HasMaxLength(32);
        builder.Property(x => x.SealNumber).HasMaxLength(64);
        builder.Property(x => x.DispatchedBy).HasMaxLength(100);
        builder.HasIndex(x => x.DispatchNumber).IsUnique();
        builder.HasIndex(x => x.ShipmentId).IsUnique();
    }
}

public sealed class LoadingSessionConfiguration : IEntityTypeConfiguration<LoadingSession>
{
    public void Configure(EntityTypeBuilder<LoadingSession> builder)
    {
        builder.ToTable("LoadingSessions");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.SessionNumber).HasMaxLength(64).IsRequired();
        builder.Property(x => x.VehicleNumber).HasMaxLength(64).IsRequired();
        builder.Property(x => x.LoadedBarcodes).HasMaxLength(4000).IsRequired().HasDefaultValue("");
        builder.Property(x => x.Status).HasMaxLength(32).IsRequired();
        builder.HasIndex(x => x.SessionNumber).IsUnique();
        builder.HasIndex(x => new { x.ShipmentId, x.Status });
    }
}

public sealed class DeliveryConfirmationConfiguration : IEntityTypeConfiguration<DeliveryConfirmation>
{
    public void Configure(EntityTypeBuilder<DeliveryConfirmation> builder)
    {
        builder.ToTable("DeliveryConfirmations");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Status).HasMaxLength(32).IsRequired();
        builder.Property(x => x.ReceivedBy).HasMaxLength(128);
        builder.Property(x => x.ProofOfDeliveryNotes).HasMaxLength(2000);
        builder.Property(x => x.CarrierStatusUpdate).HasMaxLength(1000);
        builder.HasIndex(x => x.ShipmentId);
    }
}
