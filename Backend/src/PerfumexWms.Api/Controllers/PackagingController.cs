using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Localization;
using PerfumexWms.Application.MasterData;
using PerfumexWms.Application.Validation;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Api.Controllers;

/// <summary>Per-SKU UOM conversions, packaging definitions and live unit conversion preview.</summary>
[ApiController]
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/items/{itemId:guid}")]
[Authorize(Policy = "FullSession")]
public sealed class PackagingController(
    AppDbContext db,
    IRequestValidator validator,
    IUomConversionService conversionService,
    IStockMovementCheckService movementCheckService) : ControllerBase
{
    // --- UOM Conversions ---

    [HttpGet("uom-conversions"), HasPermission("Item.View")]
    public async Task<ActionResult<IReadOnlyList<ItemUomConversionDto>>> GetConversions(Guid itemId, CancellationToken cancellationToken)
    {
        var conversions = await conversionService.GetConversionsForItemAsync(itemId, cancellationToken);
        return Ok(conversions);
    }

    [HttpPost("uom-conversions"), HasPermission("Item.Edit")]
    public async Task<ActionResult<ItemUomConversionDto>> CreateConversion(
        Guid itemId,
        [FromBody] CreateItemUomConversionRequest request,
        CancellationToken cancellationToken)
    {
        await validator.ValidateAsync(request, cancellationToken);

        var exists = await db.ItemUomConversions.AnyAsync(
            c => c.ItemId == itemId && c.FromUomId == request.FromUomId && c.ToUomId == request.ToUomId,
            cancellationToken);

        if (exists)
        {
            throw new ValidationAppException([new FieldError("fromUomId", "duplicate_conversion", "Conversion factor between these UOMs already exists for this item.")]);
        }

        var conversion = new ItemUomConversion(
            itemId: itemId,
            fromUomId: request.FromUomId,
            toUomId: request.ToUomId,
            conversionFactor: request.ConversionFactor,
            notes: request.Notes);

        db.ItemUomConversions.Add(conversion);
        await db.SaveChangesAsync(cancellationToken);

        var fromUom = await db.Uoms.FindAsync(new object[] { request.FromUomId }, cancellationToken);
        var toUom = await db.Uoms.FindAsync(new object[] { request.ToUomId }, cancellationToken);

        return StatusCode(StatusCodes.Status201Created, new ItemUomConversionDto(
            conversion.Id,
            conversion.ItemId,
            conversion.FromUomId,
            fromUom?.Code ?? string.Empty,
            fromUom?.Name ?? string.Empty,
            conversion.ToUomId,
            toUom?.Code ?? string.Empty,
            toUom?.Name ?? string.Empty,
            conversion.ConversionFactor,
            conversion.Notes,
            conversion.IsActive));
    }

    [HttpPut("uom-conversions/{id:guid}"), HasPermission("Item.Edit")]
    public async Task<ActionResult<ItemUomConversionDto>> UpdateConversion(
        Guid itemId,
        Guid id,
        [FromBody] UpdateItemUomConversionRequest request,
        CancellationToken cancellationToken)
    {
        await validator.ValidateAsync(request, cancellationToken);

        var conversion = await db.ItemUomConversions
            .Include(c => c.FromUom)
            .Include(c => c.ToUom)
            .SingleOrDefaultAsync(c => c.ItemId == itemId && c.Id == id, cancellationToken);

        if (conversion is null) return NotFound();

        // P3-17: Block changing conversion factors once stock movements exist unless approved procedure token provided
        if (conversion.ConversionFactor != request.ConversionFactor)
        {
            var hasMovements = await movementCheckService.HasStockMovementsAsync(itemId, cancellationToken);
            if (hasMovements && string.IsNullOrWhiteSpace(request.ApprovedProcedureToken))
            {
                throw new ValidationAppException([
                    new FieldError("conversionFactor", "stock_movements_exist",
                        "Cannot modify UOM conversion factor because posted stock movements exist for this SKU. An approved procedure token is required to recalibrate active stock.")
                ]);
            }
        }

        conversion.Update(request.ConversionFactor, request.Notes, request.IsActive);
        await db.SaveChangesAsync(cancellationToken);

        return Ok(new ItemUomConversionDto(
            conversion.Id,
            conversion.ItemId,
            conversion.FromUomId,
            conversion.FromUom?.Code ?? string.Empty,
            conversion.FromUom?.Name ?? string.Empty,
            conversion.ToUomId,
            conversion.ToUom?.Code ?? string.Empty,
            conversion.ToUom?.Name ?? string.Empty,
            conversion.ConversionFactor,
            conversion.Notes,
            conversion.IsActive));
    }

    [HttpDelete("uom-conversions/{id:guid}"), HasPermission("Item.Edit")]
    public async Task<IActionResult> DeleteConversion(Guid itemId, Guid id, CancellationToken cancellationToken)
    {
        var conversion = await db.ItemUomConversions.SingleOrDefaultAsync(c => c.ItemId == itemId && c.Id == id, cancellationToken);
        if (conversion is null) return NotFound();

        var hasMovements = await movementCheckService.HasStockMovementsAsync(itemId, cancellationToken);
        if (hasMovements)
        {
            throw new ValidationAppException([
                new FieldError("id", "stock_movements_exist", "Cannot delete UOM conversion factor because posted stock movements exist for this SKU.")
            ]);
        }

        db.ItemUomConversions.Remove(conversion);
        await db.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    // --- Packaging Definitions ---

    [HttpGet("packaging"), HasPermission("Item.View")]
    public async Task<ActionResult<IReadOnlyList<PackagingDefinitionDto>>> GetPackaging(Guid itemId, CancellationToken cancellationToken)
    {
        var list = await db.PackagingDefinitions
            .AsNoTracking()
            .Include(p => p.Uom)
            .Where(p => p.ItemId == itemId && !p.IsDeleted)
            .OrderBy(p => p.Level)
            .Select(p => new PackagingDefinitionDto(
                p.Id,
                p.ItemId,
                p.UomId,
                p.Uom != null ? p.Uom.Code : string.Empty,
                p.Uom != null ? p.Uom.Name : string.Empty,
                p.Level,
                p.LevelName,
                p.Barcode,
                p.BarcodeType,
                p.QuantityInBaseUom,
                p.LengthCm,
                p.WidthCm,
                p.HeightCm,
                p.GrossWeightKg,
                p.NetWeightKg,
                p.MaxStacking,
                p.IsActive))
            .ToListAsync(cancellationToken);

        return Ok(list);
    }

    [HttpPost("packaging"), HasPermission("Item.Edit")]
    public async Task<ActionResult<PackagingDefinitionDto>> CreatePackaging(
        Guid itemId,
        [FromBody] CreatePackagingDefinitionRequest request,
        CancellationToken cancellationToken)
    {
        await validator.ValidateAsync(request, cancellationToken);

        var exists = await db.PackagingDefinitions.AnyAsync(p => p.ItemId == itemId && p.Level == request.Level, cancellationToken);
        if (exists)
        {
            throw new ValidationAppException([new FieldError("level", "duplicate_level", $"Packaging level {request.Level} is already defined for this item.")]);
        }

        var packaging = new PackagingDefinition(
            itemId: itemId,
            uomId: request.UomId,
            level: request.Level,
            levelName: request.LevelName,
            quantityInBaseUom: request.QuantityInBaseUom,
            barcode: request.Barcode,
            barcodeType: request.BarcodeType,
            lengthCm: request.LengthCm,
            widthCm: request.WidthCm,
            heightCm: request.HeightCm,
            grossWeightKg: request.GrossWeightKg,
            netWeightKg: request.NetWeightKg,
            maxStacking: request.MaxStacking);

        db.PackagingDefinitions.Add(packaging);
        await db.SaveChangesAsync(cancellationToken);

        var uom = await db.Uoms.FindAsync(new object[] { request.UomId }, cancellationToken);

        return StatusCode(StatusCodes.Status201Created, new PackagingDefinitionDto(
            packaging.Id,
            packaging.ItemId,
            packaging.UomId,
            uom?.Code ?? string.Empty,
            uom?.Name ?? string.Empty,
            packaging.Level,
            packaging.LevelName,
            packaging.Barcode,
            packaging.BarcodeType,
            packaging.QuantityInBaseUom,
            packaging.LengthCm,
            packaging.WidthCm,
            packaging.HeightCm,
            packaging.GrossWeightKg,
            packaging.NetWeightKg,
            packaging.MaxStacking,
            packaging.IsActive));
    }

    [HttpPut("packaging/{id:guid}"), HasPermission("Item.Edit")]
    public async Task<ActionResult<PackagingDefinitionDto>> UpdatePackaging(
        Guid itemId,
        Guid id,
        [FromBody] UpdatePackagingDefinitionRequest request,
        CancellationToken cancellationToken)
    {
        await validator.ValidateAsync(request, cancellationToken);

        var packaging = await db.PackagingDefinitions
            .Include(p => p.Uom)
            .SingleOrDefaultAsync(p => p.ItemId == itemId && p.Id == id, cancellationToken);

        if (packaging is null) return NotFound();

        if (packaging.QuantityInBaseUom != request.QuantityInBaseUom || packaging.UomId != request.UomId)
        {
            var hasMovements = await movementCheckService.HasStockMovementsAsync(itemId, cancellationToken);
            if (hasMovements && string.IsNullOrWhiteSpace(request.ApprovedProcedureToken))
            {
                throw new ValidationAppException([
                    new FieldError("quantityInBaseUom", "stock_movements_exist",
                        "Cannot modify packaging definition quantity because posted stock movements exist for this SKU. An approved procedure token is required.")
                ]);
            }
        }

        packaging.Update(
            request.UomId,
            request.Level,
            request.LevelName,
            request.QuantityInBaseUom,
            request.Barcode,
            request.BarcodeType,
            request.LengthCm,
            request.WidthCm,
            request.HeightCm,
            request.GrossWeightKg,
            request.NetWeightKg,
            request.MaxStacking,
            request.IsActive);

        await db.SaveChangesAsync(cancellationToken);

        return Ok(new PackagingDefinitionDto(
            packaging.Id,
            packaging.ItemId,
            packaging.UomId,
            packaging.Uom?.Code ?? string.Empty,
            packaging.Uom?.Name ?? string.Empty,
            packaging.Level,
            packaging.LevelName,
            packaging.Barcode,
            packaging.BarcodeType,
            packaging.QuantityInBaseUom,
            packaging.LengthCm,
            packaging.WidthCm,
            packaging.HeightCm,
            packaging.GrossWeightKg,
            packaging.NetWeightKg,
            packaging.MaxStacking,
            packaging.IsActive));
    }

    [HttpDelete("packaging/{id:guid}"), HasPermission("Item.Edit")]
    public async Task<IActionResult> DeletePackaging(Guid itemId, Guid id, CancellationToken cancellationToken)
    {
        var packaging = await db.PackagingDefinitions.SingleOrDefaultAsync(p => p.ItemId == itemId && p.Id == id, cancellationToken);
        if (packaging is null) return NotFound();

        var hasMovements = await movementCheckService.HasStockMovementsAsync(itemId, cancellationToken);
        if (hasMovements)
        {
            throw new ValidationAppException([
                new FieldError("id", "stock_movements_exist", "Cannot delete packaging definition because posted stock movements exist for this SKU.")
            ]);
        }

        db.PackagingDefinitions.Remove(packaging);
        await db.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    // --- Live Preview Conversion Calculation ---

    [HttpPost("convert-uom"), HasPermission("Item.View")]
    public async Task<ActionResult<ConvertUomResponse>> ConvertUom(
        Guid itemId,
        [FromBody] ConvertUomRequest request,
        CancellationToken cancellationToken)
    {
        var result = await conversionService.ConvertAsync(itemId, request.FromUomId, request.ToUomId, request.Quantity, cancellationToken);
        var factor = request.Quantity > 0 ? Math.Round(result / request.Quantity, 4) : 0;

        var fromUom = await db.Uoms.FindAsync(new object[] { request.FromUomId }, cancellationToken);
        var toUom = await db.Uoms.FindAsync(new object[] { request.ToUomId }, cancellationToken);

        var summary = $"{request.Quantity} {fromUom?.Code ?? "units"} = {result} {toUom?.Code ?? "units"}";

        return Ok(new ConvertUomResponse(result, factor, summary));
    }
}
