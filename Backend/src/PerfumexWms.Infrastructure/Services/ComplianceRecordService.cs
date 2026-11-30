using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Safety;
using PerfumexWms.Domain.Safety;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public sealed class ComplianceRecordService(AppDbContext db, ICurrentUser user) : IComplianceRecordService
{
    public async Task<IReadOnlyList<ComplianceRecordDto>> ListAsync(Guid? warehouseId, string? recordType, bool overdueOnly, CancellationToken ct = default)
    {
        var now = DateTime.UtcNow;
        var q = db.ComplianceRecords.AsNoTracking().AsQueryable();
        if (warehouseId != null) q = q.Where(r => r.WarehouseId == warehouseId);
        if (!string.IsNullOrWhiteSpace(recordType)) q = q.Where(r => r.RecordType == recordType);
        if (overdueOnly) q = q.Where(r => r.NextDueAt != null && r.NextDueAt < now);
        return (await q.OrderByDescending(r => r.PerformedAt).Take(500).ToListAsync(ct)).Select(r => ToDto(r, now)).ToList();
    }

    public async Task<ComplianceRecordDto> CreateAsync(CreateComplianceRecordRequest request, CancellationToken ct = default)
    {
        if (!await db.Warehouses.AnyAsync(w => w.Id == request.WarehouseId, ct))
            throw new AppException("warehouse_not_found", "Warehouse not found.", 404);
        if (request.PerformedAt > DateTime.UtcNow.AddMinutes(5))
            throw new AppException("performed_in_future", "A record is entered after the work is done.", 400);
        ComplianceRecord record;
        try
        {
            record = new ComplianceRecord(request.WarehouseId, request.RecordType, request.Title, request.PerformedAt, request.Result,
                user.UserId, request.NextDueAt, request.DocumentId, request.Notes);
        }
        catch (ArgumentException ex)
        {
            throw new AppException("compliance_record_invalid", ex.Message, 400);
        }
        db.ComplianceRecords.Add(record);
        await db.SaveChangesAsync(ct);
        return ToDto(record, DateTime.UtcNow);
    }

    private static ComplianceRecordDto ToDto(ComplianceRecord r, DateTime now) =>
        new(r.Id, r.WarehouseId, r.RecordType, r.Title, r.PerformedAt, r.Result, r.RecordedByUserId, r.NextDueAt, r.IsOverdue(now), r.DocumentId, r.Notes);
}
