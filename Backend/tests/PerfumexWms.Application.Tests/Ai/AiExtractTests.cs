using System.Reflection;
using System.Security.Claims;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using PerfumexWms.Application.Ai;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Inbound;
using PerfumexWms.Application.Outbound;
using PerfumexWms.Application.Tests.Support;
using PerfumexWms.Domain.Documents;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Domain.Reference;
using PerfumexWms.Domain.Warehouses;
using PerfumexWms.Infrastructure.Ai;
using PerfumexWms.Infrastructure.Barcodes;
using PerfumexWms.Infrastructure.Documents;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Services;

namespace PerfumexWms.Application.Tests.Ai;

/// <summary>
/// tasks20 T114 to T120: a document or message becomes a draft in the shape of the v1 create DTO; names are matched to
/// records by code, never guessed; below 0.8 a person must confirm; saving makes a Draft flagged CreatedByAi.
/// </summary>
public sealed class AiExtractTests : IDisposable
{
    private readonly string storeRoot = Path.Combine(Path.GetTempPath(), "perfumex-docs-" + Guid.NewGuid().ToString("N"));

    public void Dispose()
    {
        if (Directory.Exists(storeRoot)) Directory.Delete(storeRoot, recursive: true);
    }

    private sealed class FixedClient(string answerJson) : IAiServiceClient
    {
        public string? Path { get; private set; }
        public JsonElement Body { get; private set; }
        public string? Token { get; private set; }
        public string Mode => "real";
        public Task<bool> IsHealthyAsync(CancellationToken ct = default) => Task.FromResult(true);

        public Task<JsonElement> PostAsync(string path, object body, string? userToken, CancellationToken ct = default)
        {
            Path = path;
            Body = JsonSerializer.SerializeToElement(body, new JsonSerializerOptions(JsonSerializerDefaults.Web));
            Token = userToken;
            return Task.FromResult(JsonDocument.Parse(answerJson).RootElement);
        }
    }

    private sealed class FakeAuthorization(params string[] granted) : IAuthorizationService
    {
        public Task<AuthorizationResult> AuthorizeAsync(ClaimsPrincipal user, object? resource, IEnumerable<IAuthorizationRequirement> requirements) =>
            Task.FromResult(AuthorizationResult.Failed());

        public Task<AuthorizationResult> AuthorizeAsync(ClaimsPrincipal user, object? resource, string policyName) =>
            Task.FromResult(granted.Contains(policyName.Replace("Permission:", string.Empty)) ? AuthorizationResult.Success() : AuthorizationResult.Failed());
    }

    private sealed class Env(string root) : IHostEnvironment
    {
        public string EnvironmentName { get; set; } = "Test";
        public string ApplicationName { get; set; } = "Test";
        public string ContentRootPath { get; set; } = root;
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
    }

    private static ClaimsPrincipal User(Guid id) => new(new ClaimsIdentity(
    [
        new Claim("sub", id.ToString()), new Claim("sid", Guid.NewGuid().ToString()),
        new Claim(System.IdentityModel.Tokens.Jwt.JwtRegisteredClaimNames.Exp, DateTimeOffset.UtcNow.AddMinutes(15).ToUnixTimeSeconds().ToString()),
    ], "Bearer"));

    private sealed record World(TestDbContext Db, Warehouse Warehouse, Supplier Supplier, Customer Customer, Item Lumen100, Item Lumen50, Uom Uom);

    private static async Task<World> SeedAsync()
    {
        var db = new TestDbContext(TestDb.CreateOptions(), new SystemCurrentUser());
        var warehouse = new Warehouse(Guid.NewGuid(), Guid.NewGuid(), "WH-1", "Main", "Distribution");
        var uom = new Uom("EA", "Each");
        var supplier = new Supplier("SUP-HAR", "Al Haramain Perfumes LLC");
        var other = new Supplier("SUP-ROY", "Royal Oud Factory");
        var customer = new Customer("CUS-NOOR", "Al Noor Trading", contactEmail: "orders@alnoor-trading.ae");
        var lumen100 = new Item("PF-LUM-001", "Crystal Lumen 100ml", null, null, Guid.NewGuid(), null, null, Guid.NewGuid(), uom.Id, Guid.NewGuid(), barcode: "6291693665131");
        var lumen50 = new Item("PF-LUM-002", "Crystal Lumen 50ml", null, null, Guid.NewGuid(), null, null, Guid.NewGuid(), uom.Id, Guid.NewGuid(), barcode: "6291693665148");
        lumen100.SetListPrice(240m);
        lumen50.SetListPrice(150m);
        db.AddRange(warehouse, uom, supplier, other, customer, lumen100, lumen50);
        await db.SaveChangesAsync();
        return new World(db, warehouse, supplier, customer, lumen100, lumen50, uom);
    }

    private (AiExtractService Service, FixedClient Client) Service(World world, string answer, params string[] permissions)
    {
        var client = new FixedClient(answer);
        var tokens = new TokenService(world.Db, Options.Create(new JwtOptions { SigningKey = "test-signing-key-with-at-least-32-bytes!!" }));
        var store = new DocumentFileStore(world.Db, new Env(storeRoot), new ConfigurationBuilder().Build());
        var service = new AiExtractService(world.Db, client, tokens, store, new BarcodeService(world.Db), new AsnService(world.Db), new SalesOrderService(world.Db),
            new FakeAuthorization(permissions), new MemoryCache(new MemoryCacheOptions()), Options.Create(new AiFeaturesOptions()), NullLogger<AiExtractService>.Instance);
        return (service, client);
    }

    private async Task<Guid> UploadAsync(World world, Guid owner, string text = "packing list")
    {
        var store = new DocumentFileStore(world.Db, new Env(storeRoot), new ConfigurationBuilder().Build());
        return (await store.SaveAsync(new MemoryStream(Encoding.UTF8.GetBytes(text)), "pl.csv", "text/csv", "Inbound", owner)).Id;
    }

    // What the ai-service read from the packing list of ai-service/tests/test_extract.py.
    private const string PackingListRead = """
        { "mode": "real", "source": "text", "confidence": 0.9, "notes": [],
          "fields": [
            { "name": "supplier", "value": "Al Haramain Perfumes LLC", "confidence": 0.95, "evidence": "Supplier: Al Haramain Perfumes LLC" },
            { "name": "poReference", "value": "PO-2026-0412", "confidence": 0.95, "evidence": "PO No: PO-2026-0412" },
            { "name": "shippingReference", "value": "INV-88213", "confidence": 0.95, "evidence": "Invoice No: INV-88213" },
            { "name": "expectedArrivalDate", "value": "2026-12-03", "confidence": 0.95, "evidence": "ETA: 2026-12-03" },
            { "name": "carrierName", "value": "Aramex Freight", "confidence": 0.95, "evidence": "Carrier: Aramex Freight" } ],
          "lines": [
            { "index": 0, "sku": "PF-LUM-001", "gtin": "6291693665131", "description": "Crystal Lumen 100ml", "quantity": 240, "batch": "LUM-2611A", "expiry": "2029-10-31", "confidence": 0.9, "evidence": "PF-LUM-001,6291693665131,…", "notes": [] },
            { "index": 1, "sku": null, "gtin": "06291693665148", "description": null, "quantity": 120, "batch": "LUM-2611B", "expiry": "2029-10-31", "confidence": 0.9, "evidence": ",06291693665148,…", "notes": [] } ] }
        """;

    [Fact]
    public async Task A_packing_list_becomes_an_asn_draft_with_the_supplier_and_items_matched()
    {
        var world = await SeedAsync();
        var user = Guid.NewGuid();
        var documentId = await UploadAsync(world, user);
        var (service, client) = Service(world, PackingListRead);

        var result = await service.ExtractAsync(new RunAiExtractRequest("asn", documentId, null, world.Warehouse.Id, "en"), User(user));

        // The backend sent the file to /extract/asn with the user's own AI token.
        Assert.Equal("/extract/asn", client.Path);
        Assert.Equal("packing list", Encoding.UTF8.GetString(Convert.FromBase64String(client.Body.GetProperty("contentBase64").GetString()!)));
        Assert.NotNull(client.Token);

        var draft = Assert.IsType<AsnDraftDto>(result.Draft);
        Assert.Equal(world.Supplier.Id, draft.SupplierId);
        Assert.Equal(world.Warehouse.Id, draft.WarehouseId);
        Assert.Equal("PO-2026-0412", draft.PoReference);
        Assert.Equal("INV-88213", draft.ShippingReference);
        Assert.Equal(new DateTime(2026, 12, 3), draft.ExpectedArrivalDate!.Value.Date);
        Assert.Null(draft.VehicleInfo); // not in the document: null, not guessed
        Assert.Equal([world.Lumen100.Id, world.Lumen50.Id], draft.Lines.Select(l => l.ItemId!.Value).ToList()); // by SKU, and by GTIN-14 of an EAN-13
        Assert.All(draft.Lines, l => Assert.Equal(world.Uom.Id, l.UomId));
        Assert.Equal(240, draft.Lines[0].ExpectedQuantity);
        Assert.Equal("LUM-2611A", draft.Lines[0].ExpectedBatchCode);
        Assert.Equal(0.9, result.Confidence);
        Assert.False(result.NeedsConfirmation);
        Assert.Contains(result.Fields, f => f.Path == "lines[1].itemId" && f.MatchedName == "PF-LUM-002 · Crystal Lumen 50ml");
    }

    [Fact]
    public async Task The_draft_has_exactly_the_shape_of_the_v1_create_dto()
    {
        static IEnumerable<string> Names(Type t) => t.GetProperties(BindingFlags.Public | BindingFlags.Instance).Select(p => p.Name).OrderBy(n => n);
        Assert.Equal(Names(typeof(CreateAsnRequest)), Names(typeof(AsnDraftDto)));
        Assert.Equal(Names(typeof(CreateAsnLineRequest)), Names(typeof(AsnLineDraftDto)));
        Assert.Equal(Names(typeof(CreateSalesOrderRequest)), Names(typeof(SalesOrderDraftDto)));
        Assert.Equal(Names(typeof(CreateSalesOrderLineRequest)), Names(typeof(SalesOrderLineDraftDto)));
        // Every value is nullable: a field not found stays null.
        foreach (var t in new[] { typeof(AsnDraftDto), typeof(AsnLineDraftDto), typeof(SalesOrderDraftDto), typeof(SalesOrderLineDraftDto) })
            Assert.All(t.GetProperties().Where(p => p.PropertyType.IsValueType), p => Assert.NotNull(Nullable.GetUnderlyingType(p.PropertyType)));
    }

    [Fact]
    public async Task Unknown_names_stay_null_and_force_a_person_to_confirm()
    {
        var world = await SeedAsync();
        var user = Guid.NewGuid();
        var documentId = await UploadAsync(world, user);
        var read = PackingListRead.Replace("Al Haramain Perfumes LLC\"", "Unknown Trading Co\"").Replace("\"PF-LUM-001\"", "\"PF-XXX-999\"").Replace("\"6291693665131\"", "null");
        var (service, _) = Service(world, read);

        var result = await service.ExtractAsync(new RunAiExtractRequest("asn", documentId, null, world.Warehouse.Id, "en"), User(user));

        var draft = Assert.IsType<AsnDraftDto>(result.Draft);
        Assert.Null(draft.SupplierId);
        // The description "Crystal Lumen 100ml" names one item exactly: matched by name, at 0.85, with a note.
        Assert.Equal(world.Lumen100.Id, draft.Lines[0].ItemId);
        Assert.Contains(result.Fields, f => f.Path == "lines[0].itemId" && f.Note == "matched by the item name");
        Assert.Equal(0, result.Confidence);
        Assert.True(result.NeedsConfirmation);
        Assert.Contains(result.Fields, f => f.Path == "supplierId" && f.Value is null && f.Note == "no supplier has this name");
    }

    [Fact]
    public async Task A_code_and_a_barcode_that_name_different_items_give_no_item()
    {
        var world = await SeedAsync();
        var user = Guid.NewGuid();
        var documentId = await UploadAsync(world, user);
        var read = PackingListRead.Replace("\"6291693665131\"", "\"6291693665148\"");
        var (service, _) = Service(world, read);

        var draft = (AsnDraftDto)(await service.ExtractAsync(new RunAiExtractRequest("asn", documentId, null, world.Warehouse.Id, "en"), User(user))).Draft;
        Assert.Null(draft.Lines[0].ItemId);
    }

    [Fact]
    public async Task Someone_elses_document_needs_Document_View()
    {
        var world = await SeedAsync();
        var documentId = await UploadAsync(world, Guid.NewGuid());
        var (service, _) = Service(world, PackingListRead);
        var error = await Assert.ThrowsAsync<AppException>(() => service.ExtractAsync(new RunAiExtractRequest("asn", documentId, null, world.Warehouse.Id, "en"), User(Guid.NewGuid())));
        Assert.Equal("permission-denied", error.Code);

        var (allowed, _) = Service(world, PackingListRead, "Document.View");
        Assert.NotNull((await allowed.ExtractAsync(new RunAiExtractRequest("asn", documentId, null, world.Warehouse.Id, "en"), User(Guid.NewGuid()))).Draft);
    }

    [Fact]
    public async Task A_v1_document_row_pointing_outside_the_store_is_not_read()
    {
        var world = await SeedAsync();
        var row = new Document { Title = "x", StoragePath = "../../appsettings.json", ContentType = "text/plain" };
        world.Db.Add(row);
        await world.Db.SaveChangesAsync();
        var store = new DocumentFileStore(world.Db, new Env(storeRoot), new ConfigurationBuilder().Build());
        Assert.Null(await store.ReadAsync(row.Id));
    }

    [Fact]
    public async Task Saving_makes_a_draft_asn_flagged_created_by_ai()
    {
        var world = await SeedAsync();
        var user = Guid.NewGuid();
        var documentId = await UploadAsync(world, user);
        var (service, _) = Service(world, PackingListRead, "Inbound.Create");
        var result = await service.ExtractAsync(new RunAiExtractRequest("asn", documentId, null, world.Warehouse.Id, "en"), User(user));
        var draft = (AsnDraftDto)result.Draft;

        var request = new CreateAsnRequest(draft.SupplierId!.Value, draft.PoReference, draft.ExpectedArrivalDate!.Value, draft.WarehouseId!.Value, null, draft.ShippingReference, draft.CarrierName, null,
            draft.Lines.Select(l => new CreateAsnLineRequest(l.ItemId!.Value, l.ExpectedQuantity!.Value, l.UomId!.Value, null, l.ExpectedBatchCode, l.ExpectedExpiryDate)).ToList());
        var saved = await service.SaveAsnAsync(new SaveAsnDraftRequest(result.ExtractionId, request, ConfirmedByPerson: false), User(user));

        var asn = await world.Db.Asns.Include(a => a.Lines).SingleAsync(a => a.Id == saved.Id);
        Assert.Equal("Draft", asn.Status);
        Assert.True(asn.CreatedByAi);
        Assert.Equal(documentId, asn.SourceDocumentId);
        Assert.Equal(2, asn.Lines.Count);

        // An extraction is saved once.
        var again = await Assert.ThrowsAsync<AppException>(() => service.SaveAsnAsync(new SaveAsnDraftRequest(result.ExtractionId, request, false), User(user)));
        Assert.Equal("extraction-expired", again.Code);
    }

    [Fact]
    public async Task Below_0_8_saving_needs_the_persons_confirmation_and_existing_records()
    {
        var world = await SeedAsync();
        var user = Guid.NewGuid();
        var documentId = await UploadAsync(world, user);
        var (service, _) = Service(world, PackingListRead.Replace("\"confidence\": 0.9, \"notes\": []", "\"confidence\": 0.6, \"notes\": []"), "Inbound.Create");
        var result = await service.ExtractAsync(new RunAiExtractRequest("asn", documentId, null, world.Warehouse.Id, "en"), User(user));
        Assert.True(result.NeedsConfirmation);

        var request = new CreateAsnRequest(world.Supplier.Id, null, DateTime.UtcNow.AddDays(2), world.Warehouse.Id, null, null, null, null,
            [new CreateAsnLineRequest(Guid.NewGuid(), 5, world.Uom.Id)]);
        var unconfirmed = await Assert.ThrowsAsync<AppException>(() => service.SaveAsnAsync(new SaveAsnDraftRequest(result.ExtractionId, request, false), User(user)));
        Assert.Equal("needs-confirmation", unconfirmed.Code);

        // Confirmed, but the item does not exist: refused, never replaced by another item (v1's create would take the first item).
        var missing = await Assert.ThrowsAsync<AppException>(() => service.SaveAsnAsync(new SaveAsnDraftRequest(result.ExtractionId, request, true), User(user)));
        Assert.Equal("draft-reference-missing", missing.Code);
        Assert.Contains(missing.Errors, e => e.Field == "asn.lines[0].itemId");
        Assert.Empty(world.Db.Asns);
    }

    [Fact]
    public async Task Only_the_person_who_ran_it_with_Inbound_Create_may_save()
    {
        var world = await SeedAsync();
        var user = Guid.NewGuid();
        var documentId = await UploadAsync(world, user);
        var (service, _) = Service(world, PackingListRead, "Inbound.Create");
        var result = await service.ExtractAsync(new RunAiExtractRequest("asn", documentId, null, world.Warehouse.Id, "en"), User(user));
        var request = new CreateAsnRequest(world.Supplier.Id, null, DateTime.UtcNow, world.Warehouse.Id, null, null, null, null, [new CreateAsnLineRequest(world.Lumen100.Id, 1, world.Uom.Id)]);

        var stranger = await Assert.ThrowsAsync<AppException>(() => service.SaveAsnAsync(new SaveAsnDraftRequest(result.ExtractionId, request, true), User(Guid.NewGuid())));
        Assert.Equal("extraction-expired", stranger.Code);

        var (noRight, _) = Service(world, PackingListRead);
        var denied = await Assert.ThrowsAsync<AppException>(() => noRight.SaveAsnAsync(new SaveAsnDraftRequest(result.ExtractionId, request, true), User(user)));
        Assert.Equal("permission-denied", denied.Code);
    }

    // What the ai-service read from the customer email of ai-service/tests/test_extract.py.
    private const string CustomerMessageRead = """
        { "mode": "real", "source": "text", "confidence": 0.5, "notes": [],
          "fields": [
            { "name": "customerEmail", "value": "orders@alnoor-trading.ae", "confidence": 0.95, "evidence": "From: Sara Haddad <orders@alnoor-trading.ae>" },
            { "name": "externalReference", "value": "AN-7781", "confidence": 0.95, "evidence": "PO: AN-7781" },
            { "name": "requestedDeliveryDate", "value": "2026-12-10", "confidence": 0.95, "evidence": "Deliver by: 10 Dec 2026" } ],
          "lines": [
            { "index": 0, "sku": "PF-LUM-001", "gtin": null, "description": null, "quantity": 120, "confidence": 0.6, "evidence": "120 x PF-LUM-001", "notes": [] },
            { "index": 1, "sku": null, "gtin": null, "description": "Crystal Lumen", "quantity": 60, "confidence": 0.5, "evidence": "60 bottles of Crystal Lumen", "notes": [] } ] }
        """;

    [Fact]
    public async Task A_customer_message_becomes_a_sales_order_draft_and_an_unclear_name_stays_null()
    {
        var world = await SeedAsync();
        var user = Guid.NewGuid();
        var (service, client) = Service(world, CustomerMessageRead, "SalesOrders.Create");

        var result = await service.ExtractAsync(new RunAiExtractRequest("sales-order", null, "From: …", world.Warehouse.Id, "en"), User(user));

        Assert.Equal("/extract/sales-order", client.Path);
        Assert.Equal("From: …", client.Body.GetProperty("text").GetString());
        var draft = Assert.IsType<SalesOrderDraftDto>(result.Draft);
        Assert.Equal(world.Customer.Id, draft.CustomerId); // by the sender's email
        Assert.Equal("AN-7781", draft.ExternalReference);
        Assert.Equal(new DateTime(2026, 12, 10), draft.RequestedDeliveryDate!.Value.UtcDateTime.Date);
        Assert.Equal(world.Lumen100.Id, draft.Lines[0].ItemId);
        Assert.Equal(120, draft.Lines[0].Quantity);
        Assert.Null(draft.Lines[1].ItemId); // "Crystal Lumen" fits two items: not guessed
        Assert.Contains(result.Fields, f => f.Path == "lines[1].itemId" && f.Note == "several items match this name");
        Assert.Null(draft.Priority); // not in the message
        Assert.True(result.NeedsConfirmation);

        var order = new CreateSalesOrderRequest(draft.CustomerId!.Value, world.Warehouse.Id, null, draft.RequestedDeliveryDate, null, draft.ExternalReference, null, null, null, null, null, null, null,
            [new CreateSalesOrderLineRequest(world.Lumen100.Id, 120, world.Uom.Id, null, null, null, null), new CreateSalesOrderLineRequest(world.Lumen50.Id, 60, world.Uom.Id, null, null, null, null)]);
        var saved = await service.SaveSalesOrderAsync(new SaveSalesOrderDraftRequest(result.ExtractionId, order, ConfirmedByPerson: true), User(user));

        var so = await world.Db.SalesOrders.SingleAsync(o => o.Id == saved.Id);
        Assert.Equal("Draft", so.Status.ToString());
        Assert.True(so.CreatedByAi);
        Assert.Null(so.SourceDocumentId); // pasted text, no document
    }

    [Theory]
    [InlineData("label")]
    [InlineData("")]
    public async Task Only_built_kinds_are_accepted(string kind)
    {
        var world = await SeedAsync();
        var (service, client) = Service(world, "{}");
        var error = await Assert.ThrowsAsync<AppException>(() => service.ExtractAsync(new RunAiExtractRequest(kind, null, "x", null, "en"), User(Guid.NewGuid())));
        Assert.Equal("invalid-contract", error.Code);
        Assert.Null(client.Path);
    }
}
