using FluentValidation;
using Microsoft.Extensions.DependencyInjection;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Lookups;
using PerfumexWms.Application.Validation;

namespace PerfumexWms.Application;

public static class DependencyInjection
{
    /// <summary>
    /// Registers the application services: every FluentValidation validator in this assembly, the request validation
    /// entry point, the lookup registry and the static reference lists (tracking methods, stock statuses, QC results, product types).
    /// </summary>
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        services.AddValidatorsFromAssemblyContaining<RequestValidator>(ServiceLifetime.Scoped);
        services.AddScoped<IRequestValidator, RequestValidator>();
        services.AddLookups();
        foreach (var provider in StaticReferenceCatalog.Providers())
        {
            services.AddSingleton<ILookupProvider>(provider);
        }

        return services;
    }
}
