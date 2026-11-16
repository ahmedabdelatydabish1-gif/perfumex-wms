using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Localization;

namespace PerfumexWms.Application.Lookups;

public sealed class LookupRegistry(IEnumerable<ILookupProvider> providers) : ILookupRegistry
{
    // Duplicate names fail here, at startup, instead of silently serving the wrong data.
    private readonly Dictionary<string, ILookupProvider> _byName =
        providers.ToDictionary(provider => provider.Name, StringComparer.OrdinalIgnoreCase);

    public ILookupProvider Get(string name) =>
        _byName.TryGetValue(name, out var provider)
            ? provider
            : throw new AppException("lookup_not_found", MessageKeys.LookupNotFound, 404);
}
