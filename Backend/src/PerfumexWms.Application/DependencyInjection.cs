using FluentValidation;
using Microsoft.Extensions.DependencyInjection;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Lookups;
using PerfumexWms.Application.Validation;

namespace PerfumexWms.Application;

public static class DependencyInjection
{
    /// <summary>
    /// Registers the application services: every FluentValidation validator in this assembly and the request validation entry point.
    /// Business logic runs through application services that call IRequestValidator before doing any work.
    /// </summary>
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        services.AddValidatorsFromAssemblyContaining<RequestValidator>(ServiceLifetime.Scoped);
        services.AddScoped<IRequestValidator, RequestValidator>();
        services.AddLookups();
        return services;
    }
}
