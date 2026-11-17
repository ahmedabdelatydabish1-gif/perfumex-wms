using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Tasks;
using PerfumexWms.Domain.Tasks;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public class WarehouseExceptionService(AppDbContext db, ICurrentUser currentUser) : IExceptionService
{
    public async Task<WarehouseExceptionDto> ReportExceptionAsync(CreateExceptionRequest request, CancellationToken ct = default)
    {
        var count = await db.WarehouseExceptions.CountAsync(ct);
        var exNumber = $"EXC-{DateTime.UtcNow:yyyyMMdd}-{count + 1:D5}";

        var ex = new WarehouseException(
            exNumber,
            request.WarehouseId,
            request.ExceptionType,
            request.Severity,
            request.Description,
            request.RelatedTaskId,
            request.LocationId,
            request.ItemId,
            currentUser.Id != Guid.Empty ? currentUser.Id : null);

        db.WarehouseExceptions.Add(ex);
        await db.SaveChangesAsync(ct);

        return MapToDto(ex);
    }

    public async Task<WarehouseExceptionDto> AssignExceptionAsync(Guid exceptionId, Guid userId, CancellationToken ct = default)
    {
        var ex = await db.WarehouseExceptions.FindAsync([exceptionId], ct)
            ?? throw new AppException("exception_not_found", "Warehouse exception not found.", 404);

        ex.AssignTo(userId);
        await db.SaveChangesAsync(ct);

        return MapToDto(ex);
    }

    public async Task<WarehouseExceptionDto> ResolveExceptionAsync(ResolveExceptionRequest request, CancellationToken ct = default)
    {
        var ex = await db.WarehouseExceptions.FindAsync([request.ExceptionId], ct)
            ?? throw new AppException("exception_not_found", "Warehouse exception not found.", 404);

        ex.Resolve(request.ResolutionAction, request.ResolutionNotes);
        await db.SaveChangesAsync(ct);

        return MapToDto(ex);
    }

    public async Task<WarehouseExceptionDto> CloseExceptionAsync(Guid exceptionId, CancellationToken ct = default)
    {
        var ex = await db.WarehouseExceptions.FindAsync([exceptionId], ct)
            ?? throw new AppException("exception_not_found", "Warehouse exception not found.", 404);

        ex.Close();
        await db.SaveChangesAsync(ct);

        return MapToDto(ex);
    }

    public async Task<IReadOnlyList<WarehouseExceptionDto>> GetExceptionsAsync(Guid warehouseId, string? status, CancellationToken ct = default)
    {
        var query = db.WarehouseExceptions.Where(e => e.WarehouseId == warehouseId);
        if (!string.IsNullOrEmpty(status)) query = query.Where(e => e.Status == status);

        var list = await query.OrderByDescending(e => e.CreatedAt).ToListAsync(ct);
        return list.Select(MapToDto).ToList();
    }

    private static WarehouseExceptionDto MapToDto(WarehouseException e) => new(
        e.Id,
        e.ExceptionNumber,
        e.WarehouseId,
        e.ExceptionType,
        e.Severity,
        e.Description,
        e.RelatedTaskId,
        e.LocationId,
        null,
        e.ItemId,
        null,
        e.Status,
        e.ResolutionAction,
        e.ResolvedAt);
}
