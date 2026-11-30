using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Returns;
using PerfumexWms.Domain.Returns;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public class CustomerReturnsService : IReturnsService
{
    private readonly AppDbContext _db;

    private readonly PerfumexWms.Application.Abstractions.ICurrentUser? _user;

    public CustomerReturnsService(AppDbContext db, PerfumexWms.Application.Abstractions.ICurrentUser? user = null)
    {
        _db = db;
        _user = user;
    }

    // The person who acted (v1 wrote fixed texts such as SUPERVISOR, INSPECTOR, FINANCE_DIRECTOR).
    private string Who => _user?.Username ?? _user?.UserId ?? "unknown";

    public async Task<Guid> IntakeCustomerReturnAsync(CustomerReturnIntakeRequest req, CancellationToken ct = default)
    {
        var cr = new CustomerReturn
        {
            WarehouseId = req.WarehouseId,
            OriginalSalesOrderId = req.SalesOrderId,
            CustomerId = req.CustomerId,
            ReturnRmaNumber = $"RMA-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString()[..6].ToUpper()}",
            Status = "IntakeComplete"
        };

        foreach (var l in req.Lines)
        {
            cr.Lines.Add(new CustomerReturnLine
            {
                ItemId = l.ItemId,
                BatchId = l.BatchId,
                ReturnedQuantity = l.Quantity,
                ReasonCode = l.ReasonCode
            });
        }

        _db.Set<CustomerReturn>().Add(cr);
        await _db.SaveChangesAsync(ct);
        return cr.Id;
    }

    public async Task InspectAndDisposeLineAsync(InspectReturnLineRequest req, CancellationToken ct = default)
    {
        var line = await _db.Set<CustomerReturnLine>().FirstOrDefaultAsync(l => l.Id == req.ReturnLineId, ct);
        if (line == null) throw new KeyNotFoundException("Customer return line not found");

        if (req.DispositionDecision != "SellableSealed" && string.IsNullOrWhiteSpace(req.RootCause))
            throw new PerfumexWms.Application.Exceptions.AppException("root_cause_required",
                "Give the cause of the return (cause analysis) unless it goes back to stock sealed.", 400);
        var inspection = new ReturnInspection
        {
            RootCause = req.RootCause?.Trim(),
            CustomerReturnLineId = line.Id,
            EvaluatedCondition = req.Condition,
            DispositionDecision = req.DispositionDecision,
            InspectorNotes = req.Notes,
            PhotoProofUrl = req.PhotoUrl,
            IsApproved = true,
            ApprovedByUserId = Who
        };

        _db.Set<ReturnInspection>().Add(inspection);
        await _db.SaveChangesAsync(ct);
    }

    public async Task<Guid> ReportDamageAsync(DamageReportRequest req, CancellationToken ct = default)
    {
        var r = new DamageReport
        {
            WarehouseId = req.WarehouseId,
            ReportNumber = $"DMG-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString()[..6].ToUpper()}",
            ItemId = req.ItemId,
            BatchId = req.BatchId,
            LocationId = req.LocationId,
            DamagedQuantity = req.DamagedQuantity,
            IncidentReason = req.Reason,
            PhotoProofUrl = req.PhotoUrl,
            Status = "Reported",
            ReportedByUserId = Who
        };
        _db.Set<DamageReport>().Add(r);
        await _db.SaveChangesAsync(ct);
        return r.Id;
    }

    public async Task<Guid> RequestWriteOffAsync(WriteOffRequest req, CancellationToken ct = default)
    {
        var w = new WriteOff
        {
            WarehouseId = req.WarehouseId,
            WriteOffNumber = $"WO-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString()[..6].ToUpper()}",
            ItemId = req.ItemId,
            BatchId = req.BatchId,
            Quantity = req.Quantity,
            TotalCostValue = req.TotalCostValue,
            DisposalMethod = req.DisposalMethod,
            Status = "PendingApproval"
        };
        _db.Set<WriteOff>().Add(w);
        await _db.SaveChangesAsync(ct);
        return w.Id;
    }

    public async Task ApproveWriteOffAsync(Guid writeOffId, CancellationToken ct = default)
    {
        var w = await _db.Set<WriteOff>().FirstOrDefaultAsync(x => x.Id == writeOffId, ct);
        if (w == null) throw new KeyNotFoundException("Write-off not found");
        w.Status = "Approved";
        w.ApprovedByUserId = Who;
        w.ExecutedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);
    }

    public async Task<List<CustomerReturnDto>> ListReturnsAsync(Guid warehouseId, CancellationToken ct = default)
    {
        return await _db.Set<CustomerReturn>()
            .Where(r => r.WarehouseId == warehouseId)
            .Select(r => new CustomerReturnDto(r.Id, r.ReturnRmaNumber, r.Status, r.Lines.Count))
            .ToListAsync(ct);
    }
}
