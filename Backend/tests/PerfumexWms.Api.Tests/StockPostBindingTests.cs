using System.Text.Json;
using PerfumexWms.Api.Controllers;
using PerfumexWms.Application.Inventory;
using Xunit;

namespace PerfumexWms.Api.Tests;

/// <summary>POST /api/v1/stock/post answered 500 on every call in v1: its body type cannot be read from JSON (found in tasks20 T130).</summary>
public class StockPostBindingTests
{
    private const string Body = """
        { "transactionNumber": "RCV-1", "transactionType": "Receipt", "reason": "test",
          "items": [ { "itemId": "6f1c8f9e-0000-4000-8000-000000000001", "quantity": 100, "uomId": "6f1c8f9e-0000-4000-8000-000000000002",
                       "batchId": "6f1c8f9e-0000-4000-8000-000000000003", "toWarehouseId": "6f1c8f9e-0000-4000-8000-000000000004",
                       "toLocationId": "6f1c8f9e-0000-4000-8000-000000000005", "transactionType": "Receipt" } ] }
        """;

    private static readonly JsonSerializerOptions Web = new(JsonSerializerDefaults.Web);

    [Fact]
    public void The_endpoint_body_is_read_from_json()
    {
        var body = JsonSerializer.Deserialize<StockPostingController.StockPostBody>(Body, Web)!;
        Assert.Equal(("RCV-1", "Receipt"), (body.TransactionNumber, body.TransactionType));
        var item = Assert.Single(body.Items!);
        Assert.Equal(100, item.Quantity);
        Assert.NotNull(item.BatchId);
    }

    [Fact]
    public void The_service_request_type_itself_cannot_be_read_from_json()
    {
        Assert.Throws<NotSupportedException>(() => JsonSerializer.Deserialize<PostStockRequest>(Body, Web));
    }
}
