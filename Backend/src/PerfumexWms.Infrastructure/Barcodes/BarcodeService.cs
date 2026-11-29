using System.Text;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Barcodes;
using PerfumexWms.Application.MasterData;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Barcodes;

public sealed class BarcodeService(AppDbContext db) : IBarcodeService
{
    public bool ValidateFormat(string value, string format)
    {
        if (string.IsNullOrWhiteSpace(value)) return false;
        return format.ToUpperInvariant() switch
        {
            "EAN13" or "EAN-13" => ValidateEan13(value),
            "UPC" or "UPC-A" => ValidateUpc(value),
            "CODE128" or "CODE-128" => ValidateCode128(value),
            "QR" or "QRCODE" => ValidateQr(value),
            "SSCC" => ValidateSscc(value),
            _ => !string.IsNullOrWhiteSpace(value) && value.Length <= 100
        };
    }

    public bool ValidateEan13(string value)
    {
        if (string.IsNullOrWhiteSpace(value) || value.Length != 13 || !value.All(char.IsDigit)) return false;
        var sum = 0;
        for (var i = 0; i < 12; i++)
        {
            var digit = value[i] - '0';
            sum += (i % 2 == 0) ? digit : digit * 3;
        }
        var checkDigit = (10 - (sum % 10)) % 10;
        return (value[12] - '0') == checkDigit;
    }

    public bool ValidateUpc(string value)
    {
        if (string.IsNullOrWhiteSpace(value) || value.Length != 12 || !value.All(char.IsDigit)) return false;
        var sum = 0;
        for (var i = 0; i < 11; i++)
        {
            var digit = value[i] - '0';
            sum += (i % 2 == 0) ? digit * 3 : digit;
        }
        var checkDigit = (10 - (sum % 10)) % 10;
        return (value[11] - '0') == checkDigit;
    }

    public bool ValidateCode128(string value)
    {
        if (string.IsNullOrWhiteSpace(value) || value.Length > 80) return false;
        return value.All(c => c >= 32 && c <= 126);
    }

    public bool ValidateQr(string value)
    {
        return !string.IsNullOrWhiteSpace(value) && value.Length <= 500;
    }

    public bool ValidateSscc(string value)
    {
        if (string.IsNullOrWhiteSpace(value) || value.Length != 18 || !value.All(char.IsDigit)) return false;
        var sum = 0;
        for (var i = 0; i < 17; i++)
        {
            var digit = value[i] - '0';
            sum += (i % 2 == 0) ? digit * 3 : digit;
        }
        var checkDigit = (10 - (sum % 10)) % 10;
        return (value[17] - '0') == checkDigit;
    }

    public async Task<BarcodeDto> RegisterAsync(RegisterBarcodeRequest request, string currentUser, CancellationToken ct = default)
    {
        var val = request.Value.Trim();
        // Check uniqueness inside scope - Reject duplicate with explicit requirement message
        var existing = await db.Barcodes.FirstOrDefaultAsync(b => b.Value == val && b.Status == "Active", ct);
        if (existing != null)
        {
            if (existing.LinkedEntityId != request.LinkedEntityId || existing.LinkedEntityType != request.LinkedEntityType)
            {
                throw new InvalidOperationException("Barcode is already linked to another item");
            }
        }

        var b = new Barcode(val, request.Type, request.LinkedEntityType, request.LinkedEntityId, request.Source, "Active", request.Notes)
        {
            CreatedBy = currentUser,
            CreatedAt = DateTime.UtcNow
        };
        db.Barcodes.Add(b);
        await db.SaveChangesAsync(ct);

        return new BarcodeDto(b.Id, b.Value, b.Type, b.LinkedEntityType, b.LinkedEntityId, request.LinkedEntityType, b.Source, b.Status, b.Notes, b.CreatedAt);
    }

    public async Task<BarcodeDto> GenerateAsync(GenerateBarcodeRequest request, string currentUser, CancellationToken ct = default)
    {
        string generated;
        if (request.Type == BarcodeTypes.Pallet)
        {
            // Generate 18-digit SSCC
            var prefix = "0628000"; // GS1 company prefix sample
            var serial = DateTime.UtcNow.Ticks.ToString()[^10..];
            var base17 = "1" + prefix + serial[..9];
            var sum = 0;
            for (var i = 0; i < 17; i++) sum += (base17[i] - '0') * ((i % 2 == 0) ? 3 : 1);
            var cd = (10 - (sum % 10)) % 10;
            generated = base17 + cd;
        }
        else
        {
            // Standard EAN-13 format: 628 + 9 digits + check digit
            var base12 = "628" + Random.Shared.NextInt64(100000000, 999999999);
            var sum = 0;
            for (var i = 0; i < 12; i++) sum += (base12[i] - '0') * ((i % 2 == 0) ? 1 : 3);
            var cd = (10 - (sum % 10)) % 10;
            generated = base12 + cd;
        }

        return await RegisterAsync(new RegisterBarcodeRequest(generated, request.Type, request.LinkedEntityType, request.LinkedEntityId, request.Source, "Auto-generated"), currentUser, ct);
    }

    public async Task<BarcodeResolveDto> ResolveAsync(string value, CancellationToken ct = default)
    {
        var val = value.Trim();
        // 1. Direct barcode registry lookup
        var barcode = await db.Barcodes.FirstOrDefaultAsync(b => b.Value == val && b.Status == "Active", ct);
        if (barcode != null)
        {
            if (barcode.LinkedEntityType == BarcodeTypes.Item || barcode.LinkedEntityType == "Item")
            {
                var item = await db.Items.Include(i => i.Brand).FirstOrDefaultAsync(i => i.Id == barcode.LinkedEntityId, ct);
                if (item != null)
                {
                    return new BarcodeResolveDto(val, "Item", item.Id, item.Sku, item.NameEn, item.Brand?.Name, item.Size, item.Concentration, null, null, null, item.Status);
                }
            }
            if (barcode.LinkedEntityType == BarcodeTypes.Variant || barcode.LinkedEntityType == "Variant")
            {
                var variant = await db.ProductVariants.FirstOrDefaultAsync(v => v.Id == barcode.LinkedEntityId, ct);
                if (variant != null)
                {
                    var parent = await db.Items.Include(i => i.Brand).FirstOrDefaultAsync(i => i.Id == variant.ItemId, ct);
                    return new BarcodeResolveDto(val, "Variant", variant.Id, variant.VariantSku, parent?.NameEn ?? variant.VariantSku, parent?.Brand?.Name, variant.Size, variant.Concentration, null, null, null, variant.Status);
                }
            }
            return new BarcodeResolveDto(val, barcode.LinkedEntityType, barcode.LinkedEntityId, val, barcode.LinkedEntityType, null, null, null, null, null, null, barcode.Status);
        }

        // 2. Direct Item barcode or SKU fallback
        var itemBySku = await db.Items.Include(i => i.Brand).FirstOrDefaultAsync(i => i.Barcode == val || i.Sku == val, ct);
        if (itemBySku != null)
        {
            return new BarcodeResolveDto(val, "Item", itemBySku.Id, itemBySku.Sku, itemBySku.NameEn, itemBySku.Brand?.Name, itemBySku.Size, itemBySku.Concentration, null, null, null, itemBySku.Status);
        }

        // 3. Variant barcode or SKU fallback
        var variantBySku = await db.ProductVariants.FirstOrDefaultAsync(v => v.Barcode == val || v.VariantSku == val, ct);
        if (variantBySku != null)
        {
            var parent = await db.Items.Include(i => i.Brand).FirstOrDefaultAsync(i => i.Id == variantBySku.ItemId, ct);
            return new BarcodeResolveDto(val, "Variant", variantBySku.Id, variantBySku.VariantSku, parent?.NameEn ?? variantBySku.VariantSku, parent?.Brand?.Name, variantBySku.Size, variantBySku.Concentration, null, null, null, variantBySku.Status);
        }

        throw new KeyNotFoundException($"Barcode '{val}' could not be resolved to any entity.");
    }

    public async Task<BarcodeParseDto> ParseAsync(string value, CancellationToken ct = default)
    {
        var scan = Gs1Parser.Parse(value, DateOnly.FromDateTime(DateTime.UtcNow));
        if (!scan.IsValid && scan.Kind != ScanKinds.Other) return new BarcodeParseDto(scan, null);

        foreach (var candidate in LookupForms(scan, value))
        {
            try { return new BarcodeParseDto(scan, await ResolveAsync(candidate, ct)); }
            catch (KeyNotFoundException) { }
        }
        return new BarcodeParseDto(scan, null);
    }

    // A GTIN-14 with leading zeros is stored as EAN-13, UPC-A or EAN-8 too: try each form it can take.
    private static IEnumerable<string> LookupForms(Gs1ParseResult scan, string value)
    {
        if (scan.Gtin is not { } gtin)
        {
            if (scan.Kind == ScanKinds.Other) yield return value.Trim();
            yield break;
        }
        yield return gtin;
        foreach (var length in new[] { 13, 12, 8 })
            if (gtin[..(14 - length)].All(c => c == '0'))
                yield return gtin[(14 - length)..];
    }

    public async Task<ScanValidationResultDto> ValidateScanAsync(ScanValidationRequest request, string currentUser, CancellationToken ct = default)
    {
        var val = request.Value.Trim();
        BarcodeResolveDto resolved;
        try
        {
            resolved = await ResolveAsync(val, ct);
        }
        catch
        {
            return new ScanValidationResultDto(false, $"Barcode '{val}' not recognized in system.", "Unknown", Guid.Empty, val, "Unresolved", DateTime.UtcNow, currentUser);
        }

        // Validate entity status
        if (!string.Equals(resolved.Status, "Active", StringComparison.OrdinalIgnoreCase))
        {
            return new ScanValidationResultDto(false, $"Scanned entity is inactive ({resolved.Status}).", resolved.EntityType, resolved.EntityId, resolved.Sku, resolved.Name, DateTime.UtcNow, currentUser);
        }

        // Validate expected type for workflow step
        if (!string.IsNullOrWhiteSpace(request.ExpectedType) && !string.Equals(resolved.EntityType, request.ExpectedType, StringComparison.OrdinalIgnoreCase))
        {
            return new ScanValidationResultDto(false, $"Expected {request.ExpectedType} but scanned {resolved.EntityType}.", resolved.EntityType, resolved.EntityId, resolved.Sku, resolved.Name, DateTime.UtcNow, currentUser);
        }

        return new ScanValidationResultDto(true, "Scan validated successfully.", resolved.EntityType, resolved.EntityId, resolved.Sku, resolved.Name, DateTime.UtcNow, currentUser);
    }

    public Task<RenderLabelDto> RenderLabelAsync(RenderLabelRequest request, CancellationToken ct = default)
    {
        var sb = new StringBuilder();
        sb.AppendLine("^XA");
        sb.AppendLine("^PW800");
        sb.AppendLine("^LL1200");
        sb.AppendLine("^FO50,50^A0N,40,40^FD" + (request.Brand ?? "PERFUMEX WMS") + "^FS");
        sb.AppendLine("^FO50,110^A0N,32,32^FD" + request.Name + "^FS");
        sb.AppendLine("^FO50,160^A0N,28,28^FDSKU: " + request.Sku + (request.Size != null ? " | " + request.Size : "") + "^FS");
        if (!string.IsNullOrWhiteSpace(request.Batch))
            sb.AppendLine("^FO50,200^A0N,24,24^FDBatch: " + request.Batch + (request.Expiry.HasValue ? " | Exp: " + request.Expiry.Value.ToString("yyyy-MM-dd") : "") + "^FS");
        if (!string.IsNullOrWhiteSpace(request.Location))
            sb.AppendLine("^FO50,235^A0N,24,24^FDLoc: " + request.Location + "^FS");
        sb.AppendLine("^FO50,280^BY3,3,100^BCN,100,Y,N,N^FD" + request.BarcodeValue + "^FS");
        sb.AppendLine("^FO550,280^BQN,2,4^FDQA," + request.BarcodeValue + "^FS");
        sb.AppendLine("^XZ");

        var zpl = sb.ToString();
        var preview = "data:text/plain;base64," + Convert.ToBase64String(Encoding.UTF8.GetBytes(zpl));
        return Task.FromResult(new RenderLabelDto("ZPL", zpl, preview));
    }

    public async Task<BarcodePrintHistoryDto> PrintAsync(PrintBarcodeRequest request, string currentUser, CancellationToken ct = default)
    {
        var job = new BarcodePrintJob(request.TemplateId, request.EntityType, request.EntityId, request.Copies, request.PrinterName, "Completed")
        {
            CreatedBy = currentUser,
            CreatedAt = DateTime.UtcNow
        };
        db.BarcodePrintJobs.Add(job);

        var history = new BarcodePrintHistory(request.BarcodeValue, request.EntityType, request.EntityId, request.TemplateId, currentUser, request.IsReprint, request.Reason)
        {
            CreatedBy = currentUser,
            CreatedAt = DateTime.UtcNow
        };
        db.BarcodePrintHistories.Add(history);

        await db.SaveChangesAsync(ct);
        return new BarcodePrintHistoryDto(history.Id, history.BarcodeValue, history.EntityType, history.EntityId, history.TemplateId, history.PrintedBy, history.PrintedAt, history.IsReprint, history.Reason);
    }
}
