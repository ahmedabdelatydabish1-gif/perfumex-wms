using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PerfumexWms.Domain.Tasks;

namespace PerfumexWms.Infrastructure.Persistence.Configurations;

public class WarehouseTaskConfiguration : IEntityTypeConfiguration<WarehouseTask>
{
    public void Configure(EntityTypeBuilder<WarehouseTask> builder)
    {
        builder.ToTable("WarehouseTasks");
        builder.HasKey(t => t.Id);
        builder.Property(t => t.TaskNumber).IsRequired().HasMaxLength(50);
        builder.HasIndex(t => t.TaskNumber).IsUnique();
        builder.HasIndex(t => new { t.WarehouseId, t.Status, t.Type });
        builder.HasIndex(t => new { t.AssignedUserId, t.Status });
        builder.Property(t => t.Quantity).HasPrecision(18, 4);
        builder.Property(t => t.RowVersion).IsRowVersion();

        builder.HasMany(t => t.Assignments)
            .WithOne()
            .HasForeignKey(a => a.TaskId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasMany(t => t.Prerequisites)
            .WithOne()
            .HasForeignKey(d => d.DependentTaskId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public class TaskAssignmentConfiguration : IEntityTypeConfiguration<TaskAssignment>
{
    public void Configure(EntityTypeBuilder<TaskAssignment> builder)
    {
        builder.ToTable("TaskAssignments");
        builder.HasKey(a => a.Id);
        builder.HasIndex(a => new { a.TaskId, a.UserId });
    }
}

public class TaskQueueConfiguration : IEntityTypeConfiguration<TaskQueue>
{
    public void Configure(EntityTypeBuilder<TaskQueue> builder)
    {
        builder.ToTable("TaskQueues");
        builder.HasKey(q => q.Id);
        builder.Property(q => q.Name).IsRequired().HasMaxLength(100);
        builder.HasIndex(q => new { q.WarehouseId, q.TaskType });
    }
}

public class TaskDependencyConfiguration : IEntityTypeConfiguration<TaskDependency>
{
    public void Configure(EntityTypeBuilder<TaskDependency> builder)
    {
        builder.ToTable("TaskDependencies");
        builder.HasKey(d => d.Id);
        builder.HasIndex(d => new { d.DependentTaskId, d.PrerequisiteTaskId }).IsUnique();
    }
}

public class PutawayTaskConfiguration : IEntityTypeConfiguration<PutawayTask>
{
    public void Configure(EntityTypeBuilder<PutawayTask> builder)
    {
        builder.ToTable("PutawayTasks");
        builder.HasKey(p => p.Id);
        builder.Property(p => p.Quantity).HasPrecision(18, 4);
        builder.HasIndex(p => p.WarehouseTaskId);
        builder.HasIndex(p => p.GrnId);
    }
}

public class InternalTransferConfiguration : IEntityTypeConfiguration<InternalTransfer>
{
    public void Configure(EntityTypeBuilder<InternalTransfer> builder)
    {
        builder.ToTable("InternalTransfers");
        builder.HasKey(t => t.Id);
        builder.Property(t => t.TransferNumber).IsRequired().HasMaxLength(50);
        builder.HasIndex(t => t.TransferNumber).IsUnique();
        builder.Property(t => t.Quantity).HasPrecision(18, 4);
        builder.HasIndex(t => new { t.WarehouseId, t.Status });
    }
}

public class InterWarehouseTransferConfiguration : IEntityTypeConfiguration<InterWarehouseTransfer>
{
    public void Configure(EntityTypeBuilder<InterWarehouseTransfer> builder)
    {
        builder.ToTable("InterWarehouseTransfers");
        builder.HasKey(t => t.Id);
        builder.Property(t => t.TransferNumber).IsRequired().HasMaxLength(50);
        builder.HasIndex(t => t.TransferNumber).IsUnique();
        builder.HasIndex(t => new { t.SourceWarehouseId, t.DestinationWarehouseId, t.Status });

        builder.HasMany(t => t.Lines)
            .WithOne()
            .HasForeignKey(l => l.InterWarehouseTransferId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasMany(t => t.Variances)
            .WithOne()
            .HasForeignKey(v => v.InterWarehouseTransferId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public class TransferLineConfiguration : IEntityTypeConfiguration<TransferLine>
{
    public void Configure(EntityTypeBuilder<TransferLine> builder)
    {
        builder.ToTable("TransferLines");
        builder.HasKey(l => l.Id);
        builder.Property(l => l.RequestedQuantity).HasPrecision(18, 4);
        builder.Property(l => l.ShippedQuantity).HasPrecision(18, 4);
        builder.Property(l => l.ReceivedQuantity).HasPrecision(18, 4);
    }
}

public class TransferVarianceConfiguration : IEntityTypeConfiguration<TransferVariance>
{
    public void Configure(EntityTypeBuilder<TransferVariance> builder)
    {
        builder.ToTable("TransferVariances");
        builder.HasKey(v => v.Id);
        builder.Property(v => v.ShippedQuantity).HasPrecision(18, 4);
        builder.Property(v => v.ReceivedQuantity).HasPrecision(18, 4);
        builder.Property(v => v.VarianceQuantity).HasPrecision(18, 4);
    }
}

public class WarehouseExceptionConfiguration : IEntityTypeConfiguration<WarehouseException>
{
    public void Configure(EntityTypeBuilder<WarehouseException> builder)
    {
        builder.ToTable("WarehouseExceptions");
        builder.HasKey(e => e.Id);
        builder.Property(e => e.ExceptionNumber).IsRequired().HasMaxLength(50);
        builder.HasIndex(e => e.ExceptionNumber).IsUnique();
        builder.HasIndex(e => new { e.WarehouseId, e.Status });
    }
}
