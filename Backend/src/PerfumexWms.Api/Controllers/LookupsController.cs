using Asp.Versioning;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Api.Contracts;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Localization;
using PerfumexWms.Application.Lookups;
using PerfumexWms.Application.Validation;

namespace PerfumexWms.Api.Controllers;

/// <summary>Searchable-select data: GET /api/v1/lookups/{name}?search=&amp;page=&amp;pageSize=&amp;parentId=&amp;context=&amp;ids=</summary>
[ApiController]
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/lookups")]
public sealed class LookupsController(ILookupRegistry registry) : ControllerBase
{
    [HttpGet("{name}")]
    public async Task<ActionResult<LookupPage>> Get(string name, [FromQuery] LookupQueryParams parameters, CancellationToken cancellationToken)
    {
        var query = parameters.ToQuery();
        var provider = registry.Get(name);

        if (query.Ids.Count > 0)
        {
            var resolved = await provider.ResolveAsync(query.Ids, cancellationToken);
            return Ok(new LookupPage(resolved, resolved.Count, false));
        }

        return Ok(await provider.SearchAsync(query, cancellationToken));
    }

    /// <summary>Confirms a child (for example a location) belongs to its parent (for example its warehouse) before a dependent selection is saved.</summary>
    [HttpGet("{name}/validate-parent")]
    public async Task<IActionResult> ValidateParent(
        string name,
        [FromQuery] Guid childId,
        [FromQuery] Guid parentId,
        [FromQuery] bool? requireActive,
        CancellationToken cancellationToken)
    {
        var provider = registry.Get(name);
        if (provider.ParentLookupName is null)
        {
            throw new AppException("lookup_no_parent", MessageKeys.LookupNoParent, 400);
        }

        var belongs = await provider.BelongsToParentAsync(childId, parentId, requireActive ?? true, cancellationToken);
        if (!belongs)
        {
            throw BusinessRuleErrors.ParentMismatch("childId");
        }

        return Ok(new { valid = true, parentLookup = provider.ParentLookupName, childId, parentId });
    }
}
