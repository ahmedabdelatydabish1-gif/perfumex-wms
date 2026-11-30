using System.Net;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Integration;
using PerfumexWms.Application.Tests.Support;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Services;

namespace PerfumexWms.Application.Tests.Integration;

/// <summary>tasks20 T159 (F80): webhooks are really delivered, signed with HMAC-SHA256, and the result is logged.</summary>
public sealed class WebhookServiceTests
{
    private sealed class CapturingHandler(HttpStatusCode status) : HttpMessageHandler
    {
        public HttpRequestMessage? Request { get; private set; }
        public string? Body { get; private set; }

        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            Request = request;
            Body = await request.Content!.ReadAsStringAsync(cancellationToken);
            return new HttpResponseMessage(status);
        }
    }

    private sealed class Factory(HttpMessageHandler handler) : IHttpClientFactory
    {
        public HttpClient CreateClient(string name) => new(handler, disposeHandler: false);
    }

    private static (TestDbContext Db, WebhookService Service, CapturingHandler Handler) Build(HttpStatusCode status = HttpStatusCode.OK)
    {
        var options = new DbContextOptionsBuilder<PerfumexWms.Infrastructure.Persistence.AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        var db = new TestDbContext(options, new SystemCurrentUser());
        var handler = new CapturingHandler(status);
        return (db, new WebhookService(db, new Factory(handler)), handler);
    }

    [Fact]
    public async Task Test_delivery_is_signed_with_the_webhook_secret_and_logged()
    {
        var (db, service, handler) = Build();
        var hook = await service.RegisterAsync(new RegisterWebhookRequest("dispatch.shipped", "https://example.test/hook"));

        var result = await service.TestAsync(hook.Id);

        Assert.True(result.Delivered);
        Assert.Equal(200, result.HttpStatus);
        var signature = handler.Request!.Headers.GetValues(WebhookService.SignatureHeader).Single();
        Assert.Equal(WebhookService.Sign(hook.Secret, handler.Body!), signature);
        Assert.Contains("webhook.test", handler.Body);
        Assert.True(await db.IntegrationMessages.AnyAsync(m => m.Id == result.MessageId && m.Status == PerfumexWms.Domain.Integration.MessageStatus.Success));
    }

    [Fact]
    public async Task A_failing_receiver_is_logged_as_failed_not_success()
    {
        var (db, service, _) = Build(HttpStatusCode.InternalServerError);
        var hook = await service.RegisterAsync(new RegisterWebhookRequest("grn.completed", "https://example.test/hook"));

        var result = await service.TestAsync(hook.Id);

        Assert.False(result.Delivered);
        Assert.True(await db.IntegrationMessages.AnyAsync(m => m.Id == result.MessageId && m.Status == PerfumexWms.Domain.Integration.MessageStatus.Failed));
    }

    [Fact]
    public async Task A_non_http_target_is_refused()
    {
        var (_, service, _) = Build();
        await Assert.ThrowsAsync<AppException>(() => service.RegisterAsync(new RegisterWebhookRequest("grn.completed", "file:///etc/passwd")));
    }

    [Fact]
    public async Task Publish_reaches_only_active_subscribers_of_the_event()
    {
        var (_, service, handler) = Build();
        await service.RegisterAsync(new RegisterWebhookRequest("grn.completed", "https://example.test/a"));
        var other = await service.RegisterAsync(new RegisterWebhookRequest("dispatch.shipped", "https://example.test/b"));

        var results = await service.PublishAsync("dispatch.shipped", "{\"shipment\":\"SHP-1\"}");

        Assert.Single(results);
        Assert.Equal(other.Id, results[0].WebhookId);
        Assert.Equal("https://example.test/b", handler.Request!.RequestUri!.ToString());
    }
}
