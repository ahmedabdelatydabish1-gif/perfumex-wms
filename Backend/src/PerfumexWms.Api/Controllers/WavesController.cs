using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Outbound;
using PerfumexWms.Domain.Outbound;
using PerfumexWms.Infrastructure.Identity;

namespace PerfumexWms.Api.Controllers;

[ApiController, ApiVersion("1.0"), Route("api/v{version:apiVersion}/waves"), Authorize(Policy = "FullSession")]
public sealed class WavesController(IWavePickingService waveService) : ControllerBase
{
    [HttpPost, HasPermission("Waves.Create")]
    public async Task<ActionResult<WaveDto>> Create([FromBody] CreateWaveRequest request, CancellationToken ct)
    {
        var result = await waveService.CreateWaveAsync(request, ct);
        return CreatedAtAction(nameof(GetById), new { id = result.Id }, result);
    }

    [HttpPost("{id}/release"), HasPermission("Waves.Edit")]
    public async Task<ActionResult<WaveDto>> Release(Guid id, CancellationToken ct)
    {
        var result = await waveService.ReleaseWaveAsync(id, ct);
        return Ok(result);
    }

    [HttpGet("{id}"), HasPermission("Waves.View")]
    public async Task<ActionResult<WaveDto>> GetById(Guid id, CancellationToken ct)
    {
        var result = await waveService.GetWaveByIdAsync(id, ct);
        return Ok(result);
    }

    [HttpGet, HasPermission("Waves.View")]
    public async Task<ActionResult<IReadOnlyCollection<WaveDto>>> GetList(
        [FromQuery] Guid warehouseId,
        [FromQuery] WaveStatus? status,
        CancellationToken ct)
    {
        var result = await waveService.GetWavesAsync(warehouseId, status, ct);
        return Ok(result);
    }
}
