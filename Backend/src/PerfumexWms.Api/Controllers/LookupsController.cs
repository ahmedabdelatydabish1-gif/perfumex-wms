using Asp.Versioning;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Api.Contracts;
using PerfumexWms.Application.Lookups;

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
}
