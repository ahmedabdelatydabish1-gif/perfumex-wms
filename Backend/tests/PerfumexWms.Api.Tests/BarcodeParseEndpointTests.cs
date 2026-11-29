using System.Net;
using System.Reflection;
using PerfumexWms.Api.Controllers;
using PerfumexWms.Api.Tests.Support;
using PerfumexWms.Infrastructure.Identity;
using Xunit;

namespace PerfumexWms.Api.Tests;

/// <summary>tasks20 T112: the scan parse endpoint needs Item.View and a token.</summary>
public class BarcodeParseEndpointTests(TestApiFactory factory) : IClassFixture<TestApiFactory>
{
    [Fact]
    public void Parse_needs_Item_View()
    {
        var attribute = typeof(BarcodesController).GetMethod(nameof(BarcodesController.Parse))!.GetCustomAttribute<HasPermissionAttribute>();
        Assert.Equal("Item.View", attribute!.PermissionCode);
    }

    [Fact]
    public async Task Parse_without_a_token_is_refused()
    {
        var response = await factory.CreateClient().PostAsync("/api/v1/barcodes/parse",
            new StringContent("""{ "value": "6291041500244" }""", System.Text.Encoding.UTF8, "application/json"));
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }
}
