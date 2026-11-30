using System.Globalization;
using System.Security.Claims;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using PerfumexWms.Application.Ai;
using PerfumexWms.Application.Barcodes;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Inbound;
using PerfumexWms.Application.Localization;
using PerfumexWms.Application.Outbound;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Ai;

/// <summary>
/// CP-3 Extract (tasks20 T114 to T120). The ai-service reads the document or message into values with a confidence; this
/// service matches the names it read to records (supplier or customer, items) with plain code, builds the draft in the
/// shape of the v1 create DTO, and keeps a field null when nothing matches (it never picks "the closest" record). Nothing
/// is saved here until a person saves the draft; below 0.8 that person must confirm first.
/// </summary>
public sealed class AiExtractService(
    AppDbContext db,
    IAiServiceClient client,
    TokenService tokens,
    IDocumentFileStore files,
    IBarcodeService barcodes,
    IAsnService asns,
    ISalesOrderService salesOrders,
    IAuthorizationService authorization,
    IMemoryCache cache,
    IOptions<AiFeaturesOptions> options,
    ILogger<AiExtractService> logger) : IAiExtractService
{
    private const int MaxFileBytes = 10 * 1024 * 1024;
    private const int MaxText = 20_000;

    /// <summary>What the save step must know about an extraction; kept in memory for <see cref="AiExtractRules.Lifetime"/>.</summary>
    private sealed record Pending(string Kind, Guid? DocumentId, string UserId, bool NeedsConfirmation);

    private static string CacheKey(Guid id) => $"ai-extract:{id}";

    public async Task<AiExtractResultDto> ExtractAsync(RunAiExtractRequest request, ClaimsPrincipal caller, CancellationToken ct = default)
    {
        if (!options.Value.Enabled) throw AiProblems.Unavailable();
        var kind = request.Kind?.Trim().ToLowerInvariant() ?? string.Empty;
        if (!AiExtractKinds.Built.Contains(kind)) throw AiProblems.InvalidContract($"'kind' must be one of: {string.Join(", ", AiExtractKinds.Built)}.");
        var locale = string.IsNullOrWhiteSpace(request.Locale) ? "en" : request.Locale.Trim().ToLowerInvariant();
        if (locale is not ("ar" or "en")) throw AiProblems.InvalidContract("'locale' must be ar or en.");
        if (request.DocumentId is null && string.IsNullOrWhiteSpace(request.Text)) throw AiProblems.InvalidContract("Send 'documentId' (an uploaded document) or 'text' (a pasted message).");
        if (request.Text is { Length: > MaxText }) throw AiProblems.InvalidContract($"'text' must be at most {MaxText} characters.");
        if (kind == AiExtractKinds.Asn && request.DocumentId is null) throw AiProblems.InvalidContract("An ASN is read from an uploaded document: send 'documentId'.");

        object body;
        if (request.DocumentId is { } documentId)
        {
            var file = await files.ReadAsync(documentId, ct) ?? throw new NotFoundException("Document", documentId);
            // The uploader may read their own document; anyone else needs the documents permission.
            if (file.OwnerId != CallerId(caller) && !await MayAsync(caller, "Document.View")) throw AiProblems.PermissionDenied();
            if (file.Bytes.Length > MaxFileBytes) throw AiProblems.InvalidContract("The document is larger than 10 MB.");
            body = new { documentId, fileName = file.FileName, contentType = file.ContentType, contentBase64 = Convert.ToBase64String(file.Bytes), locale };
        }
        else
        {
            body = new { text = request.Text!.Trim(), locale };
        }

        // The ai-service gets the user's own short-lived token: any tool it calls runs with this user's rights.
        var answer = await client.PostAsync($"/extract/{kind}", body, tokens.CreateAiDelegationToken(caller), ct);
        if (answer.ValueKind != JsonValueKind.Object) throw AiProblems.InvalidContract("The extraction answer is not an object.");
        var read = Read.From(answer);

        Guid? warehouseId = request.WarehouseId is { } wh && await db.Warehouses.AnyAsync(w => w.Id == wh, ct) ? wh : null;
        var fields = new List<AiExtractFieldDto>();
        var required = new List<double>();
        object draft = kind == AiExtractKinds.Asn
            ? await AsnDraftAsync(read, warehouseId, fields, required, ct)
            : await SalesOrderDraftAsync(read, warehouseId, fields, required, ct);

        var confidence = required.Count == 0 || read.Lines.Count == 0 ? 0.0 : Math.Round(Math.Min(required.Min(), read.Confidence), 2);
        var needsConfirmation = confidence < AiExtractRules.ConfirmBelow;
        var extractionId = Guid.NewGuid();
        var expiresAt = DateTime.UtcNow.Add(AiExtractRules.Lifetime);
        cache.Set(CacheKey(extractionId), new Pending(kind, request.DocumentId, CallerId(caller)?.ToString() ?? string.Empty, needsConfirmation), expiresAt);
        logger.LogInformation("AI extraction {ExtractionId} ({Kind}) read {Lines} lines; confidence {Confidence}", extractionId, kind, read.Lines.Count, confidence);

        return new AiExtractResultDto(extractionId, kind, request.DocumentId, AiJson.String(answer, "mode") ?? client.Mode, read.Source, draft, fields,
            confidence, needsConfirmation, read.Notes, expiresAt);
    }

    private async Task<AsnDraftDto> AsnDraftAsync(Read read, Guid? warehouseId, List<AiExtractFieldDto> fields, List<double> required, CancellationToken ct)
    {
        var supplier = await MatchSupplierAsync(read.Field("supplier"), ct);
        fields.Add(supplier.Field("supplierId"));
        required.Add(supplier.Confidence);

        var eta = read.Field("expectedArrivalDate");
        DateTime? arrival = eta?.Value is { } etaText && DateTime.TryParse(etaText, CultureInfo.InvariantCulture, DateTimeStyles.AdjustToUniversal | DateTimeStyles.AssumeUniversal, out var d) ? d : null;
        fields.Add(new AiExtractFieldDto("expectedArrivalDate", eta?.Value, arrival?.ToString("yyyy-MM-dd"), arrival is null ? 0 : eta!.Confidence, eta?.Evidence, null, null));
        required.Add(arrival is null ? 0 : eta!.Confidence);

        fields.Add(new AiExtractFieldDto("warehouseId", null, warehouseId?.ToString(), warehouseId is null ? 0 : 1, null, null, warehouseId is null ? "the active warehouse" : null));
        required.Add(warehouseId is null ? 0 : 1);

        var lines = new List<AsnLineDraftDto>();
        foreach (var line in read.Lines)
        {
            var item = await MatchItemAsync(line, ct);
            var i = lines.Count;
            AddLineFields(fields, required, i, line, item, "expectedQuantity");
            fields.Add(new AiExtractFieldDto($"lines[{i}].expectedBatchCode", line.Batch, line.Batch, line.Batch is null ? 0 : line.Confidence, line.Evidence, null, null));
            fields.Add(new AiExtractFieldDto($"lines[{i}].expectedExpiryDate", line.Expiry, line.Expiry, line.Expiry is null ? 0 : line.Confidence, line.Evidence, null, null));
            lines.Add(new AsnLineDraftDto(item.ItemId, line.Quantity, item.UomId, item.VariantId, line.Batch, ParseDate(line.Expiry), null));
        }

        return new AsnDraftDto(supplier.Id, Text(read, "poReference", fields), arrival, warehouseId, Text(read, "vehicleInfo", fields),
            Text(read, "shippingReference", fields), Text(read, "carrierName", fields), null, lines);
    }

    private async Task<SalesOrderDraftDto> SalesOrderDraftAsync(Read read, Guid? warehouseId, List<AiExtractFieldDto> fields, List<double> required, CancellationToken ct)
    {
        var customer = await MatchCustomerAsync(read.Field("customerEmail"), read.Field("customerCode"), read.Field("customer"), ct);
        fields.Add(customer.Field("customerId"));
        required.Add(customer.Confidence);

        fields.Add(new AiExtractFieldDto("warehouseId", null, warehouseId?.ToString(), warehouseId is null ? 0 : 1, null, null, warehouseId is null ? "the active warehouse" : null));
        required.Add(warehouseId is null ? 0 : 1);

        var delivery = read.Field("requestedDeliveryDate");
        DateTimeOffset? requested = delivery?.Value is { } dt && DateTimeOffset.TryParse(dt, CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal, out var r) ? r : null;
        fields.Add(new AiExtractFieldDto("requestedDeliveryDate", delivery?.Value, requested?.ToString("yyyy-MM-dd"), requested is null ? 0 : delivery!.Confidence, delivery?.Evidence, null, null));

        var lines = new List<SalesOrderLineDraftDto>();
        foreach (var line in read.Lines)
        {
            var item = await MatchItemAsync(line, ct);
            AddLineFields(fields, required, lines.Count, line, item, "quantity");
            lines.Add(new SalesOrderLineDraftDto(item.ItemId, line.Quantity, item.UomId, item.VariantId, null, null, null));
        }

        return new SalesOrderDraftDto(customer.Id, warehouseId, null, requested, null, Text(read, "externalReference", fields), null, null, null, null,
            Text(read, "deliveryAddress", fields), null, null, lines);
    }

    private static void AddLineFields(List<AiExtractFieldDto> fields, List<double> required, int i, ReadLine line, ItemMatch item, string quantityName)
    {
        var readName = line.Sku ?? line.Gtin ?? line.Description;
        var itemConfidence = item.ItemId is null ? 0 : Math.Min(item.Confidence, line.Confidence);
        fields.Add(new AiExtractFieldDto($"lines[{i}].itemId", readName, item.ItemId?.ToString(), itemConfidence, line.Evidence, item.Name, item.Note ?? line.Notes.FirstOrDefault()));
        fields.Add(new AiExtractFieldDto($"lines[{i}].{quantityName}", line.Quantity?.ToString(CultureInfo.InvariantCulture), line.Quantity?.ToString(CultureInfo.InvariantCulture),
            line.Quantity is null ? 0 : line.Confidence, line.Evidence, null, null));
        required.Add(itemConfidence);
        required.Add(line.Quantity is null ? 0 : line.Confidence);
    }

    private static string? Text(Read read, string name, List<AiExtractFieldDto> fields)
    {
        var field = read.Field(name);
        fields.Add(new AiExtractFieldDto(name, field?.Value, field?.Value, field?.Confidence ?? 0, field?.Evidence, null, null));
        return field?.Value;
    }

    private static DateTime? ParseDate(string? text) =>
        text is not null && DateTime.TryParse(text, CultureInfo.InvariantCulture, DateTimeStyles.AdjustToUniversal | DateTimeStyles.AssumeUniversal, out var d) ? d : null;

    // ---- Matching. Exact code or name: the reader's confidence. A unique partial name: at most 0.6. Several or none: null.

    private sealed record RecordMatch(Guid? Id, string? Name, double Confidence, ReadField? From, string? Note)
    {
        public AiExtractFieldDto Field(string path) => new(path, From?.Value, Id?.ToString(), Id is null ? 0 : Confidence, From?.Evidence, Name, Note);
    }

    private async Task<RecordMatch> MatchSupplierAsync(ReadField? read, CancellationToken ct)
    {
        if (read?.Value is not { Length: > 0 } name) return new(null, null, 0, read, "not found in the document");
        var key = name.Trim().ToUpperInvariant();
        var exact = await db.Suppliers.AsNoTracking()
            .Where(s => s.Code.ToUpper() == key || s.NameEn.ToUpper() == key || (s.NameAr != null && s.NameAr == name.Trim()))
            .Select(s => new { s.Id, s.NameEn }).Take(2).ToListAsync(ct);
        if (exact.Count == 1) return new(exact[0].Id, exact[0].NameEn, read.Confidence, read, null);
        if (exact.Count > 1) return new(null, null, 0, read, "several suppliers have this name");
        var partial = await db.Suppliers.AsNoTracking()
            .Where(s => s.NameEn.ToUpper().Contains(key) || key.Contains(s.NameEn.ToUpper()) || (s.NameAr != null && (s.NameAr.Contains(name.Trim()) || name.Contains(s.NameAr))))
            .Select(s => new { s.Id, s.NameEn }).Take(2).ToListAsync(ct);
        return partial.Count == 1
            ? new(partial[0].Id, partial[0].NameEn, Math.Min(0.6, read.Confidence), read, "matched by part of the name")
            : new(null, null, 0, read, partial.Count > 1 ? "several suppliers match" : "no supplier has this name");
    }

    private async Task<RecordMatch> MatchCustomerAsync(ReadField? email, ReadField? code, ReadField? name, CancellationToken ct)
    {
        if (email?.Value is { Length: > 0 } mail)
        {
            var byEmail = await db.Customers.AsNoTracking().Where(c => c.ContactEmail == mail.Trim().ToLower()).Select(c => new { c.Id, c.NameEn }).Take(2).ToListAsync(ct);
            if (byEmail.Count == 1) return new(byEmail[0].Id, byEmail[0].NameEn, email.Confidence, email, "matched by the sender's email");
        }
        if (code?.Value is { Length: > 0 } c1)
        {
            var key = c1.Trim().ToUpperInvariant();
            var byCode = await db.Customers.AsNoTracking().Where(c => c.Code.ToUpper() == key).Select(c => new { c.Id, c.NameEn }).Take(2).ToListAsync(ct);
            if (byCode.Count == 1) return new(byCode[0].Id, byCode[0].NameEn, code.Confidence, code, null);
        }
        if (name?.Value is { Length: > 0 } n)
        {
            var key = n.Trim().ToUpperInvariant();
            var exact = await db.Customers.AsNoTracking()
                .Where(c => c.NameEn.ToUpper() == key || (c.NameAr != null && c.NameAr == n.Trim()))
                .Select(c => new { c.Id, c.NameEn }).Take(2).ToListAsync(ct);
            if (exact.Count == 1) return new(exact[0].Id, exact[0].NameEn, name.Confidence, name, null);
            var partial = await db.Customers.AsNoTracking()
                .Where(c => c.NameEn.ToUpper().Contains(key) || key.Contains(c.NameEn.ToUpper()) || (c.NameAr != null && (c.NameAr.Contains(n.Trim()) || n.Contains(c.NameAr))))
                .Select(c => new { c.Id, c.NameEn }).Take(2).ToListAsync(ct);
            if (partial.Count == 1) return new(partial[0].Id, partial[0].NameEn, Math.Min(0.6, name.Confidence), name, "matched by part of the name");
        }
        var from = email ?? code ?? name;
        return new(null, null, 0, from, from is null ? "not found in the message" : "no customer matches");
    }

    private sealed record ItemMatch(Guid? ItemId, Guid? VariantId, Guid? UomId, string? Name, double Confidence, string? Note);

    private async Task<ItemMatch> MatchItemAsync(ReadLine line, CancellationToken ct)
    {
        ItemMatch? bySku = null, byGtin = null;
        if (line.Sku is { Length: > 0 } sku) bySku = await ByCodeAsync(sku, ct);
        if (line.Gtin is { Length: > 0 } gtin) byGtin = await ByCodeAsync(gtin, ct);
        if (bySku?.ItemId is not null && byGtin?.ItemId is not null && bySku.ItemId != byGtin.ItemId)
            return new(null, null, null, null, 0, "the code and the barcode name different items");
        if ((bySku ?? byGtin) is { ItemId: not null } coded) return coded;
        if (line.Description is not { Length: > 0 } description)
            return new(null, null, null, null, 0, "no item has this code");

        var key = description.Trim().ToUpperInvariant();
        var exact = await db.Items.AsNoTracking()
            .Where(i => i.NameEn.ToUpper() == key || (i.NameAr != null && i.NameAr == description.Trim()))
            .Select(i => new { i.Id, i.Sku, i.NameEn, i.BaseUomId }).Take(2).ToListAsync(ct);
        if (exact.Count == 1) return new(exact[0].Id, null, exact[0].BaseUomId, $"{exact[0].Sku} · {exact[0].NameEn}", 0.85, "matched by the item name");
        var partial = await db.Items.AsNoTracking()
            .Where(i => i.NameEn.ToUpper().Contains(key) || key.Contains(i.NameEn.ToUpper()))
            .Select(i => new { i.Id, i.Sku, i.NameEn, i.BaseUomId }).Take(2).ToListAsync(ct);
        return partial.Count == 1
            ? new(partial[0].Id, null, partial[0].BaseUomId, $"{partial[0].Sku} · {partial[0].NameEn}", 0.6, "matched by part of the item name")
            : new(null, null, null, null, 0, partial.Count > 1 ? "several items match this name" : "no item has this name");
    }

    /// <summary>A SKU, EAN or GTIN through the same reader the scan screens use (GTIN forms, the barcode registry, variants).</summary>
    private async Task<ItemMatch> ByCodeAsync(string code, CancellationToken ct)
    {
        var parsed = await barcodes.ParseAsync(code, ct);
        if (parsed.Item is not { } found) return new(null, null, null, null, 0, "no item has this code");
        if (found.EntityType == "Variant")
        {
            var variant = await db.ProductVariants.AsNoTracking().Where(v => v.Id == found.EntityId).Select(v => new { v.ItemId }).FirstOrDefaultAsync(ct);
            if (variant is null) return new(null, null, null, null, 0, "no item has this code");
            var parent = await db.Items.AsNoTracking().Where(i => i.Id == variant.ItemId).Select(i => new { i.Sku, i.NameEn, i.BaseUomId }).FirstAsync(ct);
            return new(variant.ItemId, found.EntityId, parent.BaseUomId, $"{parent.Sku} · {parent.NameEn}", 1, null);
        }
        if (found.EntityType != "Item") return new(null, null, null, null, 0, "the code names something that is not an item");
        var uom = await db.Items.AsNoTracking().Where(i => i.Id == found.EntityId).Select(i => i.BaseUomId).FirstAsync(ct);
        return new(found.EntityId, null, uom, $"{found.Sku} · {found.Name}", 1, null);
    }

    // ---- Saving: only a person, only their own extraction, only with existing records; below 0.8 only after confirming.

    public async Task<AiDraftSavedDto> SaveAsnAsync(SaveAsnDraftRequest request, ClaimsPrincipal caller, CancellationToken ct = default)
    {
        if (!await MayAsync(caller, "Inbound.Create")) throw AiProblems.PermissionDenied();
        var pending = TakePending(request.ExtractionId, AiExtractKinds.Asn, caller, request.ConfirmedByPerson);
        var asn = request.Asn ?? throw AiProblems.InvalidContract("'asn' is required.");
        // An item the person chose in the panel comes without a unit: it is received in the item's base unit.
        var asnLines = new List<CreateAsnLineRequest>();
        foreach (var l in asn.Lines ?? []) asnLines.Add(l.UomId == Guid.Empty ? l with { UomId = await BaseUomAsync(l.ItemId, ct) } : l);
        asn = asn with { Lines = asnLines };
        var missing = new List<FieldError>();
        if (!await db.Suppliers.AnyAsync(s => s.Id == asn.SupplierId, ct)) missing.Add(new FieldError("asn.supplierId", "not_found", "Choose a supplier."));
        if (!await db.Warehouses.AnyAsync(w => w.Id == asn.WarehouseId, ct)) missing.Add(new FieldError("asn.warehouseId", "not_found", "Choose a warehouse."));
        if (asn.Lines is not { Count: > 0 }) missing.Add(new FieldError("asn.lines", "required", "Add at least one line."));
        for (var i = 0; i < (asn.Lines?.Count ?? 0); i++)
        {
            var line = asn.Lines![i];
            if (!await db.Items.AnyAsync(x => x.Id == line.ItemId, ct)) missing.Add(new FieldError($"asn.lines[{i}].itemId", "not_found", "Choose the item."));
            if (!await db.Uoms.AnyAsync(u => u.Id == line.UomId, ct)) missing.Add(new FieldError($"asn.lines[{i}].uomId", "not_found", "Choose the unit."));
            if (line.ExpectedQuantity <= 0) missing.Add(new FieldError($"asn.lines[{i}].expectedQuantity", "positive", "The quantity must be more than 0."));
        }
        // v1's create fills a missing supplier, warehouse or item with the first one in the table: never let a draft reach that.
        if (missing.Count > 0) throw new AppException("draft-reference-missing", MessageKeys.AiDraftReferenceMissing, 422, missing);

        var created = await asns.CreateAsnAsync(asn, ct);
        var entity = await db.Asns.FirstAsync(a => a.Id == created.Id, ct);
        entity.MarkCreatedByAi(pending.DocumentId, "AiExtract", pending.UserId);
        await db.SaveChangesAsync(ct);
        cache.Remove(CacheKey(request.ExtractionId));
        return new AiDraftSavedDto(AiExtractKinds.Asn, entity.Id, entity.AsnNumber, entity.Status, true, entity.SourceDocumentId);
    }

    public async Task<AiDraftSavedDto> SaveSalesOrderAsync(SaveSalesOrderDraftRequest request, ClaimsPrincipal caller, CancellationToken ct = default)
    {
        if (!await MayAsync(caller, "SalesOrders.Create")) throw AiProblems.PermissionDenied();
        var pending = TakePending(request.ExtractionId, AiExtractKinds.SalesOrder, caller, request.ConfirmedByPerson);
        var order = request.Order ?? throw AiProblems.InvalidContract("'order' is required.");
        var orderLines = new List<CreateSalesOrderLineRequest>();
        foreach (var l in order.Lines ?? []) orderLines.Add(l.UomId == Guid.Empty ? l with { UomId = await BaseUomAsync(l.ItemId, ct) } : l);
        order = order with { Lines = orderLines };
        var missing = new List<FieldError>();
        if (!await db.Customers.AnyAsync(c => c.Id == order.CustomerId, ct)) missing.Add(new FieldError("order.customerId", "not_found", "Choose a customer."));
        if (!await db.Warehouses.AnyAsync(w => w.Id == order.WarehouseId, ct)) missing.Add(new FieldError("order.warehouseId", "not_found", "Choose a warehouse."));
        if (order.Lines is not { Count: > 0 }) missing.Add(new FieldError("order.lines", "required", "Add at least one line."));
        var index = 0;
        foreach (var line in order.Lines ?? [])
        {
            if (!await db.Items.AnyAsync(x => x.Id == line.ItemId, ct)) missing.Add(new FieldError($"order.lines[{index}].itemId", "not_found", "Choose the item."));
            if (line.Quantity <= 0) missing.Add(new FieldError($"order.lines[{index}].quantity", "positive", "The quantity must be more than 0."));
            index++;
        }
        if (missing.Count > 0) throw new AppException("draft-reference-missing", MessageKeys.AiDraftReferenceMissing, 422, missing);

        var created = await salesOrders.CreateAsync(order, ct);
        var entity = await db.SalesOrders.FirstAsync(o => o.Id == created.Id, ct);
        entity.MarkCreatedByAi(pending.DocumentId, "AiExtract", pending.UserId);
        await db.SaveChangesAsync(ct);
        cache.Remove(CacheKey(request.ExtractionId));
        return new AiDraftSavedDto(AiExtractKinds.SalesOrder, entity.Id, entity.OrderNumber, entity.Status.ToString(), true, entity.SourceDocumentId);
    }

    private async Task<Guid> BaseUomAsync(Guid itemId, CancellationToken ct) =>
        await db.Items.AsNoTracking().Where(i => i.Id == itemId).Select(i => (Guid?)i.BaseUomId).FirstOrDefaultAsync(ct) ?? Guid.Empty;

    private Pending TakePending(Guid extractionId, string kind, ClaimsPrincipal caller, bool confirmed)
    {
        if (!cache.TryGetValue(CacheKey(extractionId), out Pending? pending) || pending is null || pending.Kind != kind
            || pending.UserId != (CallerId(caller)?.ToString() ?? string.Empty))
            throw new AppException("extraction-expired", MessageKeys.AiExtractionExpired, 410);
        if (pending.NeedsConfirmation && !confirmed)
            throw new AppException("needs-confirmation", MessageKeys.AiNeedsConfirmation, 422);
        return pending;
    }

    private static Guid? CallerId(ClaimsPrincipal caller) =>
        Guid.TryParse(caller.FindFirstValue("sub") ?? caller.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : null;

    private async Task<bool> MayAsync(ClaimsPrincipal caller, string permission) =>
        (await authorization.AuthorizeAsync(caller, resource: null, $"Permission:{permission}")).Succeeded;

    // ---- The ai-service answer, read tolerantly (a missing value is null; a wrong type is invalid-contract).

    private sealed record ReadField(string Name, string? Value, double Confidence, string? Evidence);

    private sealed record ReadLine(string? Sku, string? Gtin, string? Description, decimal? Quantity, string? Batch, string? Expiry, double Confidence, string? Evidence, IReadOnlyList<string> Notes);

    private sealed record Read(string? Source, IReadOnlyList<ReadField> Fields, IReadOnlyList<ReadLine> Lines, double Confidence, IReadOnlyList<string> Notes)
    {
        public ReadField? Field(string name) => Fields.FirstOrDefault(f => f.Name == name);

        public static Read From(JsonElement answer)
        {
            static double Number(JsonElement o, string name) =>
                o.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.Number ? Math.Clamp(v.GetDouble(), 0, 1) : 0;
            static decimal? Decimal(JsonElement o, string name) =>
                o.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.Number && v.TryGetDecimal(out var d) && d > 0 ? d : null;
            static IReadOnlyList<string> Strings(JsonElement o, string name) =>
                o.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.Array
                    ? v.EnumerateArray().Where(x => x.ValueKind == JsonValueKind.String).Select(x => x.GetString()!).ToList() : [];

            var fields = AiJson.Objects(answer, "fields")
                .Select(f => new ReadField(AiJson.String(f, "name") ?? string.Empty, ValueText(f), Number(f, "confidence"), AiJson.String(f, "evidence")))
                .Where(f => f.Name.Length > 0).ToList();
            var lines = AiJson.Objects(answer, "lines")
                .Select(l => new ReadLine(AiJson.String(l, "sku"), AiJson.String(l, "gtin"), AiJson.String(l, "description"), Decimal(l, "quantity"),
                    AiJson.String(l, "batch"), AiJson.String(l, "expiry"), Number(l, "confidence"), AiJson.String(l, "evidence"), Strings(l, "notes")))
                .Take(200).ToList();
            return new Read(AiJson.String(answer, "source"), fields, lines, Number(answer, "confidence"), Strings(answer, "notes"));
        }

        private static string? ValueText(JsonElement f) =>
            f.TryGetProperty("value", out var v) ? v.ValueKind switch
            {
                JsonValueKind.String => v.GetString(),
                JsonValueKind.Number => v.GetRawText(),
                _ => null,
            } : null;
    }
}
