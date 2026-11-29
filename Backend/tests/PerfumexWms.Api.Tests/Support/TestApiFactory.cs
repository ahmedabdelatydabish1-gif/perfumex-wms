using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Api.Tests.Support;

/// <summary>Runs the real API pipeline with an in-memory database and test-only controllers.</summary>
public sealed class TestApiFactory : WebApplicationFactory<Program>
{
    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");
        // The database itself is replaced below; this only satisfies the startup configuration check.
        builder.UseSetting("ConnectionStrings:Default", "Server=localhost;Database=PerfumexWms_Test;Trusted_Connection=True;TrustServerCertificate=True");
        builder.UseSetting("Authentication:Jwt:SigningKey", "PerfumexWms_Secret_Jwt_Signing_Key_2026_Minimum_32_Chars!");
        builder.UseSetting("Authentication:Mfa:EncryptionKey", "PerfumexWms_Secret_Mfa_Encryption_Key_2026_Minimum_32_Chars!");
        // Swagger is on by default only in Development; the docs test needs it in the Testing environment too.
        builder.UseSetting("Swagger:Enabled", "true");
        builder.ConfigureServices(services =>
        {
            var dbDescriptors = services.Where(d =>
                    d.ServiceType == typeof(DbContextOptions<AppDbContext>) ||
                    d.ServiceType == typeof(DbContextOptions) ||
                    d.ServiceType == typeof(AppDbContext))
                .ToList();
            foreach (var descriptor in dbDescriptors)
            {
                services.Remove(descriptor);
            }

            services.AddDbContext<AppDbContext>(options => options.UseInMemoryDatabase("api-tests").AddInterceptors(new InMemoryRowVersion()));
            services.AddControllers().AddApplicationPart(typeof(TestApiFactory).Assembly);

            services.AddAuthorization(options =>
            {
                options.FallbackPolicy = null;
            });
        });
    }
}
