using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PerfumexWms.Domain.PerfumeOps;
using PerfumexWms.Domain.Production;
using PerfumexWms.Domain.Returns;

namespace PerfumexWms.Infrastructure.Persistence.Configurations;

public class DecantingConfiguration : IEntityTypeConfiguration<DecantingOrder>
{
    public void Configure(EntityTypeBuilder<DecantingOrder> builder)
    {
        builder.ToTable("DecantingOrders");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.OrderNumber).HasMaxLength(64).IsRequired();
        builder.Property(x => x.PlannedSourceVolumeMl).HasPrecision(18, 3);
        builder.Property(x => x.ActualSourceVolumeUsedMl).HasPrecision(18, 3);
        builder.Property(x => x.BottleSizeMl).HasPrecision(18, 3);
        builder.Property(x => x.ExpectedLossPercentage).HasPrecision(5, 2);
        builder.Property(x => x.LossThresholdPercentage).HasPrecision(5, 2);
        builder.Property(x => x.ActualLossMl).HasPrecision(18, 3);
        builder.Property(x => x.ActualLossPercentage).HasPrecision(5, 2);
    }
}

public class BulkContainerConfiguration : IEntityTypeConfiguration<BulkContainer>
{
    public void Configure(EntityTypeBuilder<BulkContainer> builder)
    {
        builder.ToTable("BulkContainers");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.ContainerCode).HasMaxLength(64).IsRequired();
        builder.Property(x => x.CurrentGrossWeightKg).HasPrecision(18, 3);
        builder.Property(x => x.TareWeightKg).HasPrecision(18, 3);
        builder.Property(x => x.NetVolumeLiters).HasPrecision(18, 3);
        builder.Property(x => x.DensityRefGramsPerMl).HasPrecision(18, 4);
    }
}

public class BulkMovementConfiguration : IEntityTypeConfiguration<BulkStockMovement>
{
    public void Configure(EntityTypeBuilder<BulkStockMovement> builder)
    {
        builder.ToTable("BulkStockMovements");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Amount).HasPrecision(18, 3);
        builder.Property(x => x.ConvertedLiters).HasPrecision(18, 3);
        builder.Property(x => x.ConvertedKg).HasPrecision(18, 3);
        builder.Property(x => x.DensityUsed).HasPrecision(18, 4);
    }
}

public class ProductionIssueConfiguration : IEntityTypeConfiguration<ProductionIssue>
{
    public void Configure(EntityTypeBuilder<ProductionIssue> builder)
    {
        builder.ToTable("ProductionIssues");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.IssueNumber).HasMaxLength(64).IsRequired();
    }
}

public class CustomerReturnConfiguration : IEntityTypeConfiguration<CustomerReturn>
{
    public void Configure(EntityTypeBuilder<CustomerReturn> builder)
    {
        builder.ToTable("CustomerReturns");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.ReturnRmaNumber).HasMaxLength(64).IsRequired();
    }
}

public class BatchRecallConfiguration : IEntityTypeConfiguration<BatchRecall>
{
    public void Configure(EntityTypeBuilder<BatchRecall> builder)
    {
        builder.ToTable("BatchRecalls");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.RecallCode).HasMaxLength(64).IsRequired();
        builder.Property(x => x.TargetBatchNumber).HasMaxLength(64).IsRequired();
        builder.Property(x => x.TotalAffectedStock).HasPrecision(18, 3);
        builder.Property(x => x.TotalRecoveredStock).HasPrecision(18, 3);
        builder.Property(x => x.CompletionPercentage).HasPrecision(5, 2);
        builder.Property(x => x.InitiatedBy).HasMaxLength(100);
        builder.Property(x => x.QuarantinedBy).HasMaxLength(100);
        builder.Property(x => x.NotifiedBy).HasMaxLength(100);
        builder.Property(x => x.ClosedBy).HasMaxLength(100);
        builder.Property(x => x.CloseNotes).HasMaxLength(1000);
    }
}

public class RecallAffectedLotConfiguration : IEntityTypeConfiguration<RecallAffectedLot>
{
    public void Configure(EntityTypeBuilder<RecallAffectedLot> builder)
    {
        builder.Property(x => x.BatchNumber).HasMaxLength(64);
        builder.Property(x => x.StatusBefore).HasMaxLength(50);
    }
}

public class RecallNotificationConfiguration : IEntityTypeConfiguration<RecallNotification>
{
    public void Configure(EntityTypeBuilder<RecallNotification> builder)
    {
        builder.Property(x => x.OrderNumber).HasMaxLength(64);
        builder.Property(x => x.BatchNumber).HasMaxLength(64);
    }
}
