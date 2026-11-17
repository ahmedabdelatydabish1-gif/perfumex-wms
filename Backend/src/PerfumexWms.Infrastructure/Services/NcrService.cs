using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Quality;
using PerfumexWms.Domain.Quality;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public sealed class NcrService : INcrService
{
    private readonly AppDbContext _db;

    public NcrService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<NonConformanceReportDto> CreateNcrAsync(CreateNcrRequest request, CancellationToken cancellationToken = default)
    {
        var count = await _db.NonConformanceReports.CountAsync(cancellationToken);
        var number = $"NCR-{DateTime.UtcNow:yyyyMMdd}-{count + 1:D4}";

        var ncr = new NonConformanceReport(
            number,
            request.Title,
            request.Severity,
            request.InspectionId,
            request.GrnId,
            request.ItemId,
            request.SupplierId,
            request.RootCauseAnalysis,
            request.Notes);

        _db.NonConformanceReports.Add(ncr);
        await _db.SaveChangesAsync(cancellationToken);

        return await GetNcrByIdAsync(ncr.Id, cancellationToken);
    }

    public async Task<NonConformanceReportDto> AddActionAsync(AddNcrActionRequest request, CancellationToken cancellationToken = default)
    {
        var ncr = await _db.NonConformanceReports.Include(x => x.CorrectiveActions).FirstOrDefaultAsync(x => x.Id == request.NcrId, cancellationToken)
            ?? throw new AppException("ncr_not_found", "NCR record not found.", 404);

        ncr.AddAction(request.ActionDescription, request.AssignedTo, request.DueDate, request.ActionType);
        await _db.SaveChangesAsync(cancellationToken);

        return await GetNcrByIdAsync(ncr.Id, cancellationToken);
    }

    public async Task<NonConformanceReportDto> CloseNcrAsync(CloseNcrRequest request, CancellationToken cancellationToken = default)
    {
        var ncr = await _db.NonConformanceReports.Include(x => x.CorrectiveActions).FirstOrDefaultAsync(x => x.Id == request.NcrId, cancellationToken)
            ?? throw new AppException("ncr_not_found", "NCR record not found.", 404);

        ncr.Close(request.ClosureEvidence);
        await _db.SaveChangesAsync(cancellationToken);

        return await GetNcrByIdAsync(ncr.Id, cancellationToken);
    }

    public async Task<NonConformanceReportDto> GetNcrByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var ncr = await _db.NonConformanceReports
            .Include(x => x.CorrectiveActions)
            .FirstOrDefaultAsync(x => x.Id == id, cancellationToken)
            ?? throw new AppException("ncr_not_found", "NCR record not found.", 404);

        var item = ncr.ItemId.HasValue ? await _db.Items.FirstOrDefaultAsync(i => i.Id == ncr.ItemId.Value, cancellationToken) : null;
        var supplier = ncr.SupplierId.HasValue ? await _db.Suppliers.FirstOrDefaultAsync(s => s.Id == ncr.SupplierId.Value, cancellationToken) : null;

        var actions = ncr.CorrectiveActions.Select(a => new CorrectiveActionDto(
            a.Id, a.NcrId, a.ActionDescription, a.AssignedTo, a.DueDate,
            a.ActionType, a.Status, a.CompletedAt, a.VerificationNotes)).ToList();

        return new NonConformanceReportDto(
            ncr.Id, ncr.NcrNumber, ncr.Title, ncr.Severity, ncr.InspectionId, ncr.GrnId,
            ncr.ItemId, item?.Sku, ncr.SupplierId, supplier?.NameEn, ncr.RootCauseAnalysis,
            ncr.Status, ncr.IssuedAt, ncr.ClosedAt, ncr.ClosureEvidence, ncr.Notes, actions);
    }

    public async Task<IReadOnlyList<NonConformanceReportDto>> GetNcrsAsync(string? status = null, CancellationToken cancellationToken = default)
    {
        var query = _db.NonConformanceReports.Include(x => x.CorrectiveActions).AsQueryable();
        if (!string.IsNullOrWhiteSpace(status)) query = query.Where(x => x.Status == status);

        var list = await query.OrderByDescending(x => x.IssuedAt).ToListAsync(cancellationToken);
        var dtos = new List<NonConformanceReportDto>();
        foreach (var ncr in list)
        {
            dtos.Add(await GetNcrByIdAsync(ncr.Id, cancellationToken));
        }
        return dtos;
    }
}
