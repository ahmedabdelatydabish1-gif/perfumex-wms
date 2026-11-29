using System.Net;
using System.Reflection;
using PerfumexWms.Api.Controllers;
using PerfumexWms.Api.Tests.Support;
using PerfumexWms.Application.Ai;
using PerfumexWms.Infrastructure.Identity;
using Xunit;

namespace PerfumexWms.Api.Tests;

/// <summary>tasks20 T114, T115, T118, T119: extraction needs Ai.Extract.Run, the upload needs Document.Edit, and both need a token.</summary>
public class AiExtractEndpointTests(TestApiFactory factory) : IClassFixture<TestApiFactory>
{
    private static string PermissionOf(Type controller, string action) =>
        controller.GetMethod(action)!.GetCustomAttribute<HasPermissionAttribute>()!.PermissionCode;

    [Fact]
    public void Each_endpoint_declares_its_permission()
    {
        Assert.Equal(AiPermissions.ExtractRun, PermissionOf(typeof(AiExtractController), nameof(AiExtractController.Extract)));
        // Saving also needs Inbound.Create or SalesOrders.Create, checked in AiExtractService (tests: AiExtractTests).
        Assert.Equal(AiPermissions.ExtractRun, PermissionOf(typeof(AiExtractController), nameof(AiExtractController.SaveAsn)));
        Assert.Equal(AiPermissions.ExtractRun, PermissionOf(typeof(AiExtractController), nameof(AiExtractController.SaveSalesOrder)));
        Assert.Equal("Document.Edit", PermissionOf(typeof(DocumentsController), nameof(DocumentsController.Upload)));
    }

    [Theory]
    [InlineData("/api/v1/ai/extract")]
    [InlineData("/api/v1/ai/extract/save/asn")]
    [InlineData("/api/v1/ai/extract/save/sales-order")]
    [InlineData("/api/v1/documents/upload")]
    public async Task Without_a_token_the_call_is_refused(string path)
    {
        HttpContent body = path.EndsWith("upload")
            ? new MultipartFormDataContent { { new ByteArrayContent("Supplier: X"u8.ToArray()), "file", "pl.txt" } }
            : new StringContent("{}", System.Text.Encoding.UTF8, "application/json");
        var response = await factory.CreateClient().PostAsync(path, body);
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }
}
