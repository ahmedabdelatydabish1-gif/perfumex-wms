using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.ImportExport;
using PerfumexWms.Domain.ImportExport;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Domain.Reference;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public sealed class ImportService(AppDbContext db) : IImportService
{
    private sealed record ItemReferences(
        Dictionary<string, ItemCategory> Categories,
        Dictionary<string, Brand> Brands,
        Dictionary<string, Uom> Uoms,
        List<TrackingMethod> TrackingMethods,
        HashSet<string> UsedBarcodes,
        ProductType? DefaultProductType);

    public async Task<ImportPreviewResponse> PreviewImportAsync(ImportPreviewRequest request, CancellationToken ct = default)
    {
        var errors = new List<ImportRowValidationError>();
        var invalidRows = 0;

        if (IsItems(request.EntityType))
        {
            var refs = await LoadItemReferencesAsync(ct);
            var taken = await LoadExistingSkusAsync(ct);
            for (var i = 0; i < request.Rows.Count; i++)
            {
                var before = errors.Count;
                ValidateItemRow(request.Rows[i], i + 2, refs, taken, errors);
                if (errors.Count > before) invalidRows++;
            }
        }

        var total = request.Rows.Count;
        return new ImportPreviewResponse(total, total - invalidRows, invalidRows, errors);
    }

    public async Task<CommitImportResponse> CommitImportAsync(CommitImportRequest request, CancellationToken ct = default)
    {
        var imported = 0;
        var failed = 0;
        var errors = new List<ImportRowValidationError>();

        if (IsItems(request.EntityType))
        {
            var refs = await LoadItemReferencesAsync(ct);
            var taken = await LoadExistingSkusAsync(ct);
            var valid = new List<(Item Item, int Row)>();

            for (var i = 0; i < request.Rows.Count; i++)
            {
                var before = errors.Count;
                var sku = ValidateItemRow(request.Rows[i], i + 2, refs, taken, errors);
                if (errors.Count > before || sku is null)
                {
                    failed++;
                    continue;
                }
                valid.Add((BuildItem(request.Rows[i], sku, refs), i + 2));
            }

            var abort = request.Policy.Equals("AbortAll", StringComparison.OrdinalIgnoreCase) && failed > 0;
            if (!abort)
            {
                db.Items.AddRange(valid.Select(v => v.Item));
                imported = valid.Count;
            }
            else
            {
                failed = request.Rows.Count;
            }
        }

        var batch = new ImportBatch
        {
            BatchNumber = $"IMP-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString()[..6].ToUpper()}",
            EntityType = request.EntityType,
            OriginalFileName = request.FileName,
            TotalRows = request.Rows.Count,
            SuccessfulRows = imported,
            FailedRows = failed,
            Status = failed == 0 ? "Completed" : imported == 0 ? "Failed" : "PartiallyFailed",
            PartialImportPolicy = request.Policy,
            Errors = errors.Select(error =>
            {
                var rowIndex = error.RowNumber - 2;
                var rawValue = rowIndex >= 0 && rowIndex < request.Rows.Count && request.Rows[rowIndex].TryGetValue(error.Column, out var value)
                    ? value
                    : string.Empty;
                return new ImportRowError
                {
                    RowIndex = error.RowNumber,
                    ColumnName = error.Column,
                    RawValue = rawValue,
                    ErrorMessage = error.Message,
                    RemediationHint = error.FixHint
                };
            }).ToList()
        };

        db.ImportBatches.Add(batch);
        await db.SaveChangesAsync(ct);

        return new CommitImportResponse(batch.Id, batch.BatchNumber, batch.SuccessfulRows, batch.FailedRows, batch.Status);
    }

    private static bool IsItems(string entityType) => entityType.Equals("Items", StringComparison.OrdinalIgnoreCase);

    private async Task<HashSet<string>> LoadExistingSkusAsync(CancellationToken ct)
    {
        var skus = await db.Items.IgnoreQueryFilters().Select(i => i.Sku).ToListAsync(ct);
        return new HashSet<string>(skus, StringComparer.OrdinalIgnoreCase);
    }

    private async Task<ItemReferences> LoadItemReferencesAsync(CancellationToken ct)
    {
        var categories = new Dictionary<string, ItemCategory>(StringComparer.OrdinalIgnoreCase);
        foreach (var c in await db.ItemCategories.Where(x => x.IsActive).ToListAsync(ct)) categories.TryAdd(c.Code, c);

        var brands = new Dictionary<string, Brand>(StringComparer.OrdinalIgnoreCase);
        foreach (var b in await db.Brands.Where(x => x.IsActive).ToListAsync(ct)) brands.TryAdd(b.Code, b);

        var uoms = new Dictionary<string, Uom>(StringComparer.OrdinalIgnoreCase);
        foreach (var u in await db.Uoms.Where(x => x.IsActive).ToListAsync(ct)) uoms.TryAdd(u.Code, u);

        var trackingMethods = await db.TrackingMethods.Where(x => x.IsActive).ToListAsync(ct);
        var usedBarcodes = new HashSet<string>(
            await db.Items.IgnoreQueryFilters().Where(item => item.Barcode != null).Select(item => item.Barcode!).ToListAsync(ct),
            StringComparer.OrdinalIgnoreCase);
        var productTypes = await db.ProductTypes.Where(x => x.IsActive).ToListAsync(ct);
        var defaultType = productTypes.FirstOrDefault(p => p.Code.Equals("Perfume", StringComparison.OrdinalIgnoreCase)) ?? productTypes.FirstOrDefault();

        return new ItemReferences(categories, brands, uoms, trackingMethods, usedBarcodes, defaultType);
    }

    /// <summary>Checks one item row, adds its SKU to <paramref name="taken"/> when valid, and returns the normalized SKU (null when invalid).</summary>
    private static string? ValidateItemRow(
        IReadOnlyDictionary<string, string> row,
        int rowNumber,
        ItemReferences refs,
        HashSet<string> taken,
        List<ImportRowValidationError> errors)
    {
        var before = errors.Count;
        var sku = Value(row, "SKU").ToUpperInvariant();
        var nameEn = Value(row, "NameEn");

        if (sku.Length == 0) errors.Add(new ImportRowValidationError(rowNumber, "SKU", "SKU is required", "Provide unique product SKU"));
        else if (sku.Length > 100) errors.Add(new ImportRowValidationError(rowNumber, "SKU", "SKU exceeds the maximum length of 100 characters", "Use a shorter SKU"));
        else if (taken.Contains(sku)) errors.Add(new ImportRowValidationError(rowNumber, "SKU", $"SKU {sku} already exists", "Use a new SKU"));

        if (nameEn.Length == 0) errors.Add(new ImportRowValidationError(rowNumber, "NameEn", "English name is required", "Provide item title"));
        else if (nameEn.Length > 200) errors.Add(new ImportRowValidationError(rowNumber, "NameEn", "English name exceeds 200 characters", "Use a shorter item name"));
        var nameAr = Value(row, "NameAr");
        if (nameAr.Length > 200) errors.Add(new ImportRowValidationError(rowNumber, "NameAr", "Arabic name exceeds 200 characters", "Use a shorter Arabic item name"));

        var categoryCode = Value(row, "CategoryCode");
        if (categoryCode.Length > 50) errors.Add(new ImportRowValidationError(rowNumber, "CategoryCode", "Category code exceeds 50 characters", "Use a valid category code"));
        else if (categoryCode.Length == 0 || !refs.Categories.ContainsKey(categoryCode))
            errors.Add(new ImportRowValidationError(rowNumber, "CategoryCode", $"Unknown or missing category '{categoryCode}'", "Use an active category code"));

        var brandCode = Value(row, "BrandCode");
        if (brandCode.Length > 50) errors.Add(new ImportRowValidationError(rowNumber, "BrandCode", "Brand code exceeds 50 characters", "Use a valid brand code"));
        else if (brandCode.Length > 0 && !refs.Brands.ContainsKey(brandCode))
            errors.Add(new ImportRowValidationError(rowNumber, "BrandCode", $"Unknown brand '{brandCode}'", "Use an active brand code or leave empty"));

        var uomCode = Value(row, "BaseUom");
        if (uomCode.Length > 50) errors.Add(new ImportRowValidationError(rowNumber, "BaseUom", "Unit code exceeds 50 characters", "Use a valid unit code"));
        else if (!refs.Uoms.ContainsKey(uomCode))
            errors.Add(new ImportRowValidationError(rowNumber, "BaseUom", $"Unknown unit '{uomCode}'", "Use an active UOM code, for example PCS"));

        var barcode = Value(row, "Barcode");
        if (barcode.Length > 100) errors.Add(new ImportRowValidationError(rowNumber, "Barcode", "Barcode exceeds 100 characters", "Use a shorter barcode"));
        else if (barcode.Length > 0 && refs.UsedBarcodes.Contains(barcode))
            errors.Add(new ImportRowValidationError(rowNumber, "Barcode", $"Barcode {barcode} already exists", "Use a unique barcode or leave empty"));
        var trackingCode = Value(row, "TrackingMethod");
        var tracking = trackingCode.Length > 50 ? null : FindTracking(refs, trackingCode);
        if (trackingCode.Length > 50)
            errors.Add(new ImportRowValidationError(rowNumber, "TrackingMethod", "Tracking method code exceeds 50 characters", "Use a valid tracking method code"));
        else if (tracking is null)
            errors.Add(new ImportRowValidationError(rowNumber, "TrackingMethod", "Unknown tracking method", "Use Batch, Serial or None"));
        else if (tracking.RequiresSerial && barcode.Length == 0)
            errors.Add(new ImportRowValidationError(rowNumber, "Barcode", "Serial tracking needs a barcode", "Provide the barcode"));

        if (refs.DefaultProductType is null)
            errors.Add(new ImportRowValidationError(rowNumber, "SKU", "No active product type exists", "Create a product type first"));

        var minStock = ParseStock(row, "MinStock", rowNumber, errors);
        var maxStock = ParseStock(row, "MaxStock", rowNumber, errors);
        if (minStock.HasValue && maxStock.HasValue && maxStock.Value < minStock.Value)
            errors.Add(new ImportRowValidationError(rowNumber, "MaxStock", "Maximum stock cannot be lower than minimum stock", "Set MaxStock equal to or greater than MinStock"));

        if (errors.Count > before) return null;

        taken.Add(sku);
        if (barcode.Length > 0) refs.UsedBarcodes.Add(barcode);
        return sku;
    }

    private static decimal? ParseStock(
        IReadOnlyDictionary<string, string> row,
        string column,
        int rowNumber,
        List<ImportRowValidationError> errors)
    {
        var value = Value(row, column);
        if (value.Length == 0) return null;
        if (!decimal.TryParse(value, System.Globalization.NumberStyles.Number, System.Globalization.CultureInfo.InvariantCulture, out var number) || number < 0 || number > 99999999999999.9999m || decimal.Round(number, 4) != number)
        {
            errors.Add(new ImportRowValidationError(rowNumber, column, $"{column} must be between zero and 99999999999999.9999 with at most 4 decimal places", "Enter a valid non-negative number with no more than 4 decimal places"));
            return null;
        }
        return number;
    }

    private static Item BuildItem(IReadOnlyDictionary<string, string> row, string sku, ItemReferences refs)
    {
        var brandCode = Value(row, "BrandCode");
        var barcode = Value(row, "Barcode");
        return new Item(
            sku: sku,
            nameEn: Value(row, "NameEn"),
            nameAr: Optional(row, "NameAr"),
            description: null,
            categoryId: refs.Categories[Value(row, "CategoryCode")].Id,
            brandId: brandCode.Length > 0 ? refs.Brands[brandCode].Id : null,
            manufacturerId: null,
            productTypeId: refs.DefaultProductType!.Id,
            baseUomId: refs.Uoms[Value(row, "BaseUom")].Id,
            trackingMethodId: FindTracking(refs, Value(row, "TrackingMethod"))!.Id,
            minStock: Decimal(row, "MinStock"),
            maxStock: Decimal(row, "MaxStock"),
            barcode: barcode.Length > 0 ? barcode : null);
    }

    private static TrackingMethod? FindTracking(ItemReferences refs, string value)
    {
        if (value.Length == 0) return null;
        return refs.TrackingMethods.FirstOrDefault(t =>
            t.Code.Equals(value, StringComparison.OrdinalIgnoreCase)
            || t.Name.Equals(value, StringComparison.OrdinalIgnoreCase)
            || t.Name.StartsWith(value, StringComparison.OrdinalIgnoreCase));
    }

    private static string Value(IReadOnlyDictionary<string, string> row, string column) =>
        row.TryGetValue(column, out var value) ? value.Trim() : string.Empty;

    private static string? Optional(IReadOnlyDictionary<string, string> row, string column)
    {
        var value = Value(row, column);
        return value.Length == 0 ? null : value;
    }

    private static decimal? Decimal(IReadOnlyDictionary<string, string> row, string column)
    {
        var value = Value(row, column);
        return decimal.TryParse(value, System.Globalization.NumberStyles.Number, System.Globalization.CultureInfo.InvariantCulture, out var number)
            ? number
            : null;
    }
}
