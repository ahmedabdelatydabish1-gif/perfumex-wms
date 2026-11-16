using Microsoft.Extensions.DependencyInjection;

namespace PerfumexWms.Application.Lookups;

public static class LookupServiceCollectionExtensions
{
    /// <summary>Registers the lookup registry. Each entity adds its own provider with AddLookupProvider.</summary>
    public static IServiceCollection AddLookups(this IServiceCollection services)
    {
        services.AddScoped<ILookupRegistry, LookupRegistry>();
        return services;
    }

    public static IServiceCollection AddLookupProvider<TProvider>(this IServiceCollection services)
        where TProvider : class, ILookupProvider
    {
        services.AddScoped<ILookupProvider, TProvider>();
        return services;
    }
}
