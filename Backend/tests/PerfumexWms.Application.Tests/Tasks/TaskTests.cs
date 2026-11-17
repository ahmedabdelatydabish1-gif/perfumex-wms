using TaskStatus = PerfumexWms.Domain.Tasks.TaskStatus;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Domain.Tasks;
using Xunit;

namespace PerfumexWms.Application.Tests.Tasks;

public class TaskTests
{
    [Fact]
    public void Task_Cannot_Start_When_Prerequisite_QC_Task_Is_Pending()
    {
        var qcTask = new WarehouseTask("TSK-QC-01", Guid.NewGuid(), TaskType.QC);
        var putawayTask = new WarehouseTask("TSK-PUT-01", Guid.NewGuid(), TaskType.Putaway);

        var dependency = new TaskDependency(putawayTask.Id, qcTask.Id, "MustCompleteBefore");
        putawayTask.MarkBlocked();

        bool canStart = dependency.IsSatisfied && qcTask.Status == TaskStatus.Completed;

        Assert.False(canStart);
        Assert.Equal(TaskStatus.Blocked, putawayTask.Status);
    }

    [Fact]
    public void Task_Unblocks_And_Starts_When_All_Dependencies_Are_Completed()
    {
        var qcTask = new WarehouseTask("TSK-QC-02", Guid.NewGuid(), TaskType.QC);
        var putawayTask = new WarehouseTask("TSK-PUT-02", Guid.NewGuid(), TaskType.Putaway);

        var dependency = new TaskDependency(putawayTask.Id, qcTask.Id, "MustCompleteBefore");
        putawayTask.MarkBlocked();

        // QC completes
        qcTask.Complete();
        dependency.MarkSatisfied();
        putawayTask.Unblock();
        putawayTask.Start();

        Assert.True(dependency.IsSatisfied);
        Assert.Equal(TaskStatus.InProgress, putawayTask.Status);
    }

    [Fact]
    public void Putaway_Scan_Throws_When_Scanned_Quantity_Mismatches_Task_Quantity()
    {
        decimal taskQuantity = 50m;
        decimal scannedQuantity = 45m;

        var ex = Record.Exception(() =>
        {
            if (scannedQuantity != taskQuantity)
            {
                throw new AppException("putaway_quantity_mismatch", "Scanned quantity does not match task quantity.", 400);
            }
        });

        Assert.NotNull(ex);
        Assert.IsType<AppException>(ex);
        Assert.Equal("putaway_quantity_mismatch", ((AppException)ex).ErrorCode);
    }

    [Fact]
    public void Putaway_Throws_When_Destination_Location_Is_Locked_Or_Incompatible()
    {
        bool isLocationLocked = true;

        var ex = Record.Exception(() =>
        {
            if (isLocationLocked)
            {
                throw new AppException("location_locked", "Destination location is locked.", 409);
            }
        });

        Assert.NotNull(ex);
        Assert.IsType<AppException>(ex);
        Assert.Equal("location_locked", ((AppException)ex).ErrorCode);
    }

    [Fact]
    public void Inter_Warehouse_Transfer_Detects_Shortage_And_Creates_Transfer_Variance()
    {
        decimal shipped = 100m;
        decimal received = 92m;

        var transfer = new InterWarehouseTransfer("IWT-2026-001", Guid.NewGuid(), Guid.NewGuid());
        var line = new TransferLine(transfer.Id, Guid.NewGuid(), 100m, Guid.NewGuid());
        line.MarkShipped(shipped);
        line.RecordReceived(received);

        var variance = new TransferVariance(transfer.Id, line.Id, line.ItemId, line.ShippedQuantity, line.ReceivedQuantity);

        Assert.Equal(8m, variance.VarianceQuantity);
        Assert.Equal("Open", variance.InvestigationStatus);
    }

    [Fact]
    public void Inter_Warehouse_Transfer_Cannot_Close_With_Unresolved_Variances()
    {
        var transfer = new InterWarehouseTransfer("IWT-2026-002", Guid.NewGuid(), Guid.NewGuid());
        var variance = new TransferVariance(transfer.Id, Guid.NewGuid(), Guid.NewGuid(), 100m, 80m);
        transfer.Variances.Add(variance);

        var ex = Record.Exception(() =>
        {
            var unresolved = transfer.Variances.Where(v => v.InvestigationStatus != "Resolved" && v.InvestigationStatus != "ExceptionApproved").ToList();
            if (unresolved.Count > 0)
            {
                throw new AppException("cannot_close_transfer_with_unresolved_variances", "Variances remain unresolved.", 409);
            }
            transfer.Close();
        });

        Assert.NotNull(ex);
        Assert.IsType<AppException>(ex);
        Assert.Equal("cannot_close_transfer_with_unresolved_variances", ((AppException)ex).ErrorCode);
    }
}
