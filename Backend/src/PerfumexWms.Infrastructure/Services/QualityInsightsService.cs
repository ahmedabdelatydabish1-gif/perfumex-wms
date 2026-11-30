using System.Globalization;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Quality;
using PerfumexWms.Domain.Quality;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public sealed class QualityInsightsService(AppDbContext db) : IQualityInsightsService
{
    public async Task<IReadOnlyList<ItemSpecificationDto>> ListSpecificationAsync(Guid itemId, CancellationToken ct = default) =>
        await db.ItemSpecifications.AsNoTracking().Where(s => s.ItemId == itemId).OrderBy(s => s.Parameter)
            .Select(s => new ItemSpecificationDto(s.Id, s.ItemId, s.Parameter, s.Min, s.Max, s.Unit, s.TextValue)).ToListAsync(ct);

    public async Task<ItemSpecificationDto> AddSpecificationAsync(Guid itemId, AddSpecificationRequest r, CancellationToken ct = default)
    {
        if (!await db.Items.AnyAsync(i => i.Id == itemId, ct)) throw new NotFoundException("Item", itemId);
        ItemSpecification s;
        try { s = new ItemSpecification(itemId, r.Parameter, r.Min, r.Max, r.Unit, r.TextValue); }
        catch (ArgumentException ex) { throw new AppException("specification_invalid", ex.Message, 400); }
        if (await db.ItemSpecifications.AnyAsync(x => x.ItemId == itemId && x.Parameter == s.Parameter, ct))
            throw new AppException("specification_exists", "This parameter is already in the specification.", 409);
        db.ItemSpecifications.Add(s);
        await db.SaveChangesAsync(ct);
        return new ItemSpecificationDto(s.Id, s.ItemId, s.Parameter, s.Min, s.Max, s.Unit, s.TextValue);
    }

    public async Task<CoaComparisonDto> CompareCertificateAsync(Guid itemId, CompareCertificateRequest request, CancellationToken ct = default)
    {
        var spec = await db.ItemSpecifications.AsNoTracking().Where(s => s.ItemId == itemId).ToListAsync(ct);
        if (spec.Count == 0) throw new AppException("specification_missing", "The item has no specification to compare with.", 409);
        var values = (request.Values ?? []).GroupBy(v => Key(v.Parameter)).ToDictionary(g => g.Key, g => g.First().Value?.Trim());
        var lines = new List<CoaLineDto>();
        foreach (var s in spec.OrderBy(s => s.Parameter))
        {
            var range = s.TextValue ?? $"{s.Min?.ToString(CultureInfo.InvariantCulture) ?? "-"} .. {s.Max?.ToString(CultureInfo.InvariantCulture) ?? "-"} {s.Unit}".Trim();
            if (!values.TryGetValue(Key(s.Parameter), out var raw) || string.IsNullOrEmpty(raw))
            {
                lines.Add(new(s.Parameter, null, range, "Missing"));
                continue;
            }
            if (s.TextValue != null)
            {
                lines.Add(new(s.Parameter, raw, range, string.Equals(raw, s.TextValue, StringComparison.OrdinalIgnoreCase) ? "Within" : "Different"));
                continue;
            }
            var numeric = new string(raw.Where(ch => char.IsDigit(ch) || ch is '.' or '-').ToArray());
            if (!decimal.TryParse(numeric, NumberStyles.Number, CultureInfo.InvariantCulture, out var v))
            {
                lines.Add(new(s.Parameter, raw, range, "Unreadable"));
                continue;
            }
            var ok = (s.Min == null || v >= s.Min) && (s.Max == null || v <= s.Max);
            lines.Add(new(s.Parameter, raw, range, ok ? "Within" : "OutOfRange"));
        }
        foreach (var extra in values.Keys.Where(k => spec.All(s => Key(s.Parameter) != k)))
            lines.Add(new(request.Values!.First(v => Key(v.Parameter) == extra).Parameter, values[extra], "-", "NotInSpecification"));
        var diffs = lines.Count(l => l.Result is not ("Within" or "NotInSpecification"));
        return new CoaComparisonDto(itemId, request.BatchNumber, lines, diffs, "Differences are highlighted for quality; the release decision is a person's.");
    }

    public async Task<SupplierClaimDraftDto> DraftDamageClaimAsync(Guid grnId, CancellationToken ct = default)
    {
        var grn = await db.Grns.AsNoTracking().Include(g => g.Supplier).FirstOrDefaultAsync(g => g.Id == grnId, ct) ?? throw new NotFoundException("Grn", grnId);
        var damaged = await (from v in db.ReceivingVariances
                             join i in db.Items on v.ItemId equals i.Id
                             where v.GrnId == grnId && v.VarianceType == "Damaged"
                             select new { i.Sku, i.NameEn, v.VarianceQuantity, v.Notes }).ToListAsync(ct);
        if (damaged.Count == 0) throw new AppException("no_damage_recorded", "No damaged quantity is recorded on this goods receipt.", 409);
        var facts = damaged.Select(d => $"{d.Sku} ({d.NameEn}): {d.VarianceQuantity} damaged{(string.IsNullOrWhiteSpace(d.Notes) ? "" : " - " + d.Notes)}").ToList();
        var description = $"On {grn.ReceivedAt:yyyy-MM-dd}, goods receipt {grn.GrnNumber} recorded damage on {damaged.Count} line(s), {damaged.Sum(d => d.VarianceQuantity)} units in total.";
        var claim = $"Dear {grn.Supplier?.NameEn ?? "supplier"},\n\nWe received your delivery{(grn.PoReference is { } po ? $" for purchase order {po}" : "")}" +
                    $"{(grn.DeliveryNoteNumber is { } dn ? $" (delivery note {dn})" : "")} on {grn.ReceivedAt:yyyy-MM-dd} under goods receipt {grn.GrnNumber}. " +
                    "The following items arrived damaged:\n\n- " + string.Join("\n- ", facts) +
                    "\n\nPlease arrange a credit note or replacement. Photos and the receiving record are available on request.\n\n[Name, role]";
        return new SupplierClaimDraftDto(grnId, grn.GrnNumber, grn.Supplier?.NameEn, description, claim, facts,
            "Draft from the recorded variances only (template, no language model). A person checks, edits and sends it.");
    }

    private static string Key(string parameter) => parameter.Trim().ToLowerInvariant();
}
