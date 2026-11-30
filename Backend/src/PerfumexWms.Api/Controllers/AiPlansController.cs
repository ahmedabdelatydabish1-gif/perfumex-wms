using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Ai;
using PerfumexWms.Application.Plans;
using PerfumexWms.Infrastructure.Identity;

namespace PerfumexWms.Api.Controllers;

/// <summary>CP-5 plans (tasks20 T177, T178, T184) and the pallet and vehicle types they use (T175).</summary>
[ApiController, Authorize(Policy = "FullSession")]
[Route("api/v1/ai/plans")]
public sealed class AiPlansController(IPlanService plans) : ControllerBase
{
    [HttpPost, HasPermission(AiPermissions.PlansRun)]
    public async Task<ActionResult<PlanDto>> Create([FromBody] CreatePlanRequest request, CancellationToken ct) =>
        StatusCode(201, await plans.CreateAsync(request, ct));

    [HttpGet("{id:guid}"), HasPermission(AiPermissions.PlansRun)]
    public async Task<ActionResult<PlanDto>> Get(Guid id, CancellationToken ct) => Ok(await plans.GetAsync(id, ct));

    /// <summary>409 plan_has_violations when the re-check found any (T179).</summary>
    [HttpPost("{id:guid}/accept"), HasPermission(AiPermissions.PlansRun)]
    public async Task<ActionResult<PlanDto>> Accept(Guid id, CancellationToken ct) => Ok(await plans.AcceptAsync(id, ct));

    [HttpPost("what-if"), HasPermission(AiPermissions.PlansRun)]
    public async Task<ActionResult<WhatIfDto>> WhatIf([FromBody] WhatIfBody body, CancellationToken ct) =>
        Ok(await plans.WhatIfAsync(body.WarehouseId, body.Days ?? 90, ct));

    [HttpGet("carton-types"), HasPermission("Packing.View")]
    public async Task<ActionResult<IReadOnlyList<CartonTypeDto>>> CartonTypes(CancellationToken ct) => Ok(await plans.ListCartonTypesAsync(ct));

    [HttpPost("carton-types"), HasPermission("Packaging.Create")]
    public async Task<ActionResult<CartonTypeDto>> CreateCartonType([FromBody] CreateCartonTypeRequest request, CancellationToken ct) =>
        Ok(await plans.CreateCartonTypeAsync(request, ct));

    [HttpPut("carton-types/{id:guid}/padding"), HasPermission("Packaging.Edit")]
    public async Task<ActionResult<CartonTypeDto>> SetPadding(Guid id, [FromBody] SetPaddingBody body, CancellationToken ct) =>
        Ok(await plans.SetCartonPaddingAsync(id, body.PaddingType, ct));

    [HttpGet("pallet-types"), HasPermission("Warehouse.View")]
    public async Task<ActionResult<IReadOnlyList<PalletTypeDto>>> PalletTypes(CancellationToken ct) => Ok(await plans.ListPalletTypesAsync(ct));

    [HttpPost("pallet-types"), HasPermission("Warehouse.Edit")]
    public async Task<ActionResult<PalletTypeDto>> CreatePalletType([FromBody] CreatePalletTypeRequest request, CancellationToken ct) =>
        Ok(await plans.CreatePalletTypeAsync(request, ct));

    [HttpGet("vehicle-types"), HasPermission("Warehouse.View")]
    public async Task<ActionResult<IReadOnlyList<VehicleTypeDto>>> VehicleTypes(CancellationToken ct) => Ok(await plans.ListVehicleTypesAsync(ct));

    [HttpPost("vehicle-types"), HasPermission("Warehouse.Edit")]
    public async Task<ActionResult<VehicleTypeDto>> CreateVehicleType([FromBody] CreateVehicleTypeRequest request, CancellationToken ct) =>
        Ok(await plans.CreateVehicleTypeAsync(request, ct));
}

public sealed record WhatIfBody(Guid WarehouseId, int? Days);
public sealed record SetPaddingBody(string PaddingType);
