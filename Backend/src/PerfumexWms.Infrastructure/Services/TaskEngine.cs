using TaskStatus = PerfumexWms.Domain.Tasks.TaskStatus;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Tasks;
using PerfumexWms.Domain.Tasks;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public class TaskEngine(AppDbContext db, ICurrentUser currentUser) : ITaskEngine
{
    public async Task<WarehouseTaskDto> CreateTaskAsync(CreateWarehouseTaskRequest request, CancellationToken ct = default)
    {
        var count = await db.WarehouseTasks.CountAsync(ct);
        var taskNumber = $"TSK-{DateTime.UtcNow:yyyyMMdd}-{count + 1:D5}";

        var task = new WarehouseTask(
            taskNumber,
            request.WarehouseId,
            request.Type,
            request.Priority,
            request.ZoneId,
            request.SourceLocationId,
            request.DestinationLocationId,
            request.ItemId,
            request.Quantity,
            request.UomId,
            request.SourceDocumentType,
            request.SourceDocumentId);

        db.WarehouseTasks.Add(task);
        await db.SaveChangesAsync(ct);

        return MapToDto(task);
    }

    public async Task AddDependencyAsync(Guid dependentTaskId, Guid prerequisiteTaskId, string type = "MustCompleteBefore", CancellationToken ct = default)
    {
        var dep = new TaskDependency(dependentTaskId, prerequisiteTaskId, type);
        db.TaskDependencies.Add(dep);

        var task = await db.WarehouseTasks.FindAsync([dependentTaskId], ct);
        if (task != null)
        {
            task.MarkBlocked();
        }

        await db.SaveChangesAsync(ct);
    }

    public async Task<bool> CanTaskStartAsync(Guid taskId, CancellationToken ct = default)
    {
        var prerequisites = await db.TaskDependencies
            .Where(d => d.DependentTaskId == taskId)
            .Select(d => d.PrerequisiteTaskId)
            .ToListAsync(ct);

        if (prerequisites.Count == 0) return true;

        var incompleteCount = await db.WarehouseTasks
            .Where(t => prerequisites.Contains(t.Id) && t.Status != TaskStatus.Completed)
            .CountAsync(ct);

        return incompleteCount == 0;
    }

    public async Task<WarehouseTaskDto> AssignTaskAsync(AssignTaskRequest request, CancellationToken ct = default)
    {
        var task = await db.WarehouseTasks.Include(t => t.Assignments).FirstOrDefaultAsync(t => t.Id == request.TaskId, ct)
            ?? throw new AppException("task_not_found", "Warehouse task not found.", 404);

        task.AssignTo(request.UserId, request.Reason);
        await db.SaveChangesAsync(ct);

        return MapToDto(task);
    }

    public async Task<WarehouseTaskDto> AcceptTaskAsync(Guid taskId, CancellationToken ct = default)
    {
        var task = await db.WarehouseTasks.FindAsync([taskId], ct)
            ?? throw new AppException("task_not_found", "Warehouse task not found.", 404);

        task.Accept();
        await db.SaveChangesAsync(ct);

        return MapToDto(task);
    }

    public async Task<WarehouseTaskDto> StartTaskAsync(Guid taskId, CancellationToken ct = default)
    {
        var task = await db.WarehouseTasks.FindAsync([taskId], ct)
            ?? throw new AppException("task_not_found", "Warehouse task not found.", 404);

        var canStart = await CanTaskStartAsync(taskId, ct);
        if (!canStart)
        {
            throw new AppException("task_dependency_blocked", "Cannot start task: prerequisite dependencies (e.g. QC Inspection) are not yet completed.", 409);
        }

        task.Start();
        await db.SaveChangesAsync(ct);

        return MapToDto(task);
    }

    public async Task<WarehouseTaskDto> PauseTaskAsync(Guid taskId, string? reason, CancellationToken ct = default)
    {
        var task = await db.WarehouseTasks.FindAsync([taskId], ct)
            ?? throw new AppException("task_not_found", "Warehouse task not found.", 404);

        task.Pause(reason);
        await db.SaveChangesAsync(ct);

        return MapToDto(task);
    }

    public async Task<WarehouseTaskDto> CompleteTaskAsync(Guid taskId, CancellationToken ct = default)
    {
        var task = await db.WarehouseTasks.FindAsync([taskId], ct)
            ?? throw new AppException("task_not_found", "Warehouse task not found.", 404);

        task.Complete();

        // Satisfy dependencies where this task was prerequisite
        var dependentRels = await db.TaskDependencies.Where(d => d.PrerequisiteTaskId == taskId).ToListAsync(ct);
        foreach (var dep in dependentRels)
        {
            dep.MarkSatisfied();
        }

        // Unblock tasks if all their prerequisites are now done
        var dependentTaskIds = dependentRels.Select(d => d.DependentTaskId).Distinct().ToList();
        foreach (var depTaskId in dependentTaskIds)
        {
            var remaining = await db.TaskDependencies
                .Where(d => d.DependentTaskId == depTaskId && !d.IsSatisfied)
                .AnyAsync(ct);

            if (!remaining)
            {
                var depTask = await db.WarehouseTasks.FindAsync([depTaskId], ct);
                depTask?.Unblock();
            }
        }

        await db.SaveChangesAsync(ct);
        return MapToDto(task);
    }

    public async Task<WarehouseTaskDto> FailTaskAsync(FailTaskRequest request, CancellationToken ct = default)
    {
        var task = await db.WarehouseTasks.FindAsync([request.TaskId], ct)
            ?? throw new AppException("task_not_found", "Warehouse task not found.", 404);

        task.Fail(request.Reason);

        // Auto-create warehouse exception on task failure (P10-19)
        var count = await db.WarehouseExceptions.CountAsync(ct);
        var exNumber = $"EXC-{DateTime.UtcNow:yyyyMMdd}-{count + 1:D5}";
        var exception = new WarehouseException(
            exNumber,
            task.WarehouseId,
            "TaskFailed",
            "High",
            $"Task {task.TaskNumber} failed: {request.Reason}",
            relatedTaskId: task.Id,
            locationId: task.DestinationLocationId ?? task.SourceLocationId,
            itemId: task.ItemId,
            reportedByUserId: currentUser.Id != Guid.Empty ? currentUser.Id : null);

        db.WarehouseExceptions.Add(exception);
        await db.SaveChangesAsync(ct);

        return MapToDto(task);
    }

    public async Task<IReadOnlyList<WarehouseTaskDto>> GetMyTasksAsync(Guid userId, CancellationToken ct = default)
    {
        var tasks = await db.WarehouseTasks
            .Where(t => t.AssignedUserId == userId && t.Status != TaskStatus.Completed && t.Status != TaskStatus.Cancelled)
            .OrderByDescending(t => t.Priority)
            .ThenBy(t => t.CreatedAt)
            .ToListAsync(ct);

        return tasks.Select(MapToDto).ToList();
    }

    public async Task<IReadOnlyList<WarehouseTaskDto>> GetSupervisorQueueAsync(Guid warehouseId, TaskType? type, TaskPriority? priority, string? status, CancellationToken ct = default)
    {
        var query = db.WarehouseTasks.Where(t => t.WarehouseId == warehouseId);

        if (type.HasValue) query = query.Where(t => t.Type == type.Value);
        if (priority.HasValue) query = query.Where(t => t.Priority == priority.Value);
        if (!string.IsNullOrEmpty(status) && Enum.TryParse<TaskStatus>(status, out var s))
            query = query.Where(t => t.Status == s);

        var list = await query.OrderByDescending(t => t.Priority).ThenBy(t => t.CreatedAt).ToListAsync(ct);
        return list.Select(MapToDto).ToList();
    }

    private static WarehouseTaskDto MapToDto(WarehouseTask t) => new(
        t.Id,
        t.TaskNumber,
        t.WarehouseId,
        null,
        t.ZoneId,
        null,
        t.Type.ToString(),
        t.Status.ToString(),
        t.Priority.ToString(),
        t.SourceLocationId,
        null,
        t.DestinationLocationId,
        null,
        t.ItemId,
        null,
        null,
        t.Quantity,
        null,
        t.AssignedUserId,
        null,
        t.AssignedAt,
        t.StartedAt,
        t.CompletedAt,
        t.FailureReason,
        t.Status == TaskStatus.Blocked);
}
