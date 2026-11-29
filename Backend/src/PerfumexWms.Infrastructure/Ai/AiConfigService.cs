using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.Extensions.Options;
using PerfumexWms.Application.Ai;

namespace PerfumexWms.Infrastructure.Ai;

/// <summary>
/// GET /api/v1/ai/config (tasks20 T054): the flags and, for the caller, which AI slots and pages to show. A slot shows only when
/// AI is on and the caller holds the slot's permission; the frontend renders nothing otherwise. Holds no data and no secrets.
/// </summary>
public sealed class AiConfigService(IOptions<AiFeaturesOptions> options, IAuthorizationService authorization, IAiServiceClient client)
{
    public async Task<AiConfigDto> GetAsync(ClaimsPrincipal caller)
    {
        var o = options.Value;
        var can = new Dictionary<string, bool>(StringComparer.Ordinal);
        foreach (var (code, _) in AiPermissions.All)
            can[code] = o.Enabled && (await authorization.AuthorizeAsync(caller, resource: null, $"Permission:{code}")).Succeeded;

        bool? reachable = null;
        if (o.Enabled && o.IsReal)
        {
            using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(2));
            try { reachable = await client.IsHealthyAsync(timeout.Token); }
            catch (OperationCanceledException) { reachable = false; }
        }

        return new AiConfigDto(
            o.Enabled,
            o.IsReal ? AiFeaturesOptions.ProviderReal : AiFeaturesOptions.ProviderMock,
            o.IsReal && !string.IsNullOrWhiteSpace(o.ServiceUrl) && !string.IsNullOrWhiteSpace(o.ServiceKey),
            reachable,
            AiSlots.PermissionBySlot.ToDictionary(slot => slot.Key, slot => can[slot.Value], StringComparer.Ordinal),
            AiSlots.PermissionByPage.Where(page => can[page.Value]).Select(page => page.Key).ToList(),
            can);
    }
}
