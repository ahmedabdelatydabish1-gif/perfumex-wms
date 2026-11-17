using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Idempotency;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Persistence;
using PerfumexWms.Infrastructure.Persistence.Idempotency;
using PerfumexWms.Infrastructure.Persistence.Repositories;
using PerfumexWms.Infrastructure.Seeding;

namespace PerfumexWms.Infrastructure;

public static class DependencyInjection
{
    public const string ConnectionStringName = "Default";

    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        var connectionString = configuration.GetConnectionString(ConnectionStringName);
        if (string.IsNullOrWhiteSpace(connectionString))
        {
            throw new InvalidOperationException(
                "ConnectionStrings:Default is not configured. Set it in appsettings for this environment " +
                "or through the ConnectionStrings__Default environment variable.");
        }

        services.AddDbContext<AppDbContext>(options => options.UseSqlServer(connectionString));
        services.Configure<PasswordSecurityOptions>(configuration.GetSection(PasswordSecurityOptions.SectionName));
        services.AddSingleton<PasswordSecurityService>();
        services.AddScoped<PasswordResetService>();
        services.AddScoped<PasswordLoginService>();
        services.AddScoped<PasswordChangeService>();
        services.AddHttpContextAccessor();
        services.AddScoped<ICurrentUser, HttpCurrentUser>();
        services.Configure<JwtOptions>(configuration.GetSection(JwtOptions.SectionName));
        services.Configure<MfaOptions>(configuration.GetSection(MfaOptions.SectionName));
        services.AddSingleton<MfaCryptography>();
        services.AddScoped<MfaService>();
        services.Configure<MfaOptions>(configuration.GetSection(MfaOptions.SectionName));
        services.AddSingleton<MfaCryptography>();
        services.AddScoped<MfaService>();
        services.Configure<MfaOptions>(configuration.GetSection(MfaOptions.SectionName));
        services.AddSingleton<MfaCryptography>();
        services.AddScoped<MfaService>();
        services.AddScoped<TokenService>();
        services.AddScoped<RefreshTokenService>();
        services.AddScoped(typeof(IRepository<>), typeof(Repository<>));
        services.AddScoped<IUnitOfWork, UnitOfWork>();
        services.AddScoped<IIdempotencyStore, EfIdempotencyStore>();
        services.AddDatabaseSeeding();
        return services;
    }
}
