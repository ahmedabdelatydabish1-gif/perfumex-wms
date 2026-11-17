using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Inventory;
using PerfumexWms.Domain.Inventory;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public sealed class PackagingUnitService(
    AppDbContext db,
    ICurrentUser currentUser,
    IStockPostingService stockPosting) : IPackagingUnitService
{
    public async Task<PackagingUnitDto> CreatePalletAsync(CreatePalletRequest request, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);
        if (string.IsNullOrWhiteSpace(request.Barcode))
            throw new AppException("barcode_required", "Pallet barcode is required.", 400);

        if (await db.PackagingUnits.AnyAsync(p => p.Barcode == request.Barcode.Trim(), cancellationToken))
            throw new AppException("barcode_exists", "Barcode already assigned to another packaging unit.", 409);

        var pallet = new PackagingUnit(
            "Pallet",
            request.Barcode,
            request.WarehouseId,
            request.LocationId,
            request.UomId,
            request.Quantity,
            parentId: null,
            itemId: request.ItemId,
            batchId: request.BatchId,
            status: "Intact",
            notes: request.Notes);

        db.PackagingUnits.Add(pallet);
        await db.SaveChangesAsync(cancellationToken);

        return ToDto(pallet);
    }

    public async Task<PackagingUnitDto> AddCartonToPalletAsync(Guid palletId, AddCartonToPalletRequest request, CancellationToken cancellationToken = default)
    {
        var pallet = await db.PackagingUnits
            .Include(p => p.ChildUnits)
            .FirstOrDefaultAsync(p => p.Id == palletId, cancellationToken)
            ?? throw new AppException("pallet_not_found", "Pallet not found.", 404);

        var policy = await GetPolicyAsync(pallet.WarehouseId, cancellationToken);

        // P7-32 Check mixed pallet policy
        if (!policy.AllowMixedPallets && pallet.ChildUnits.Count > 0)
        {
            var firstItem = pallet.ChildUnits.First().ItemId;
            if (firstItem.HasValue && firstItem.Value != request.ItemId)
                throw new AppException("mixed_pallets_disallowed", "Policy disallows mixing different items on the same pallet.", 400);
        }

        // Check mixed batch policy
        if (!policy.AllowMixedBatches && pallet.ChildUnits.Count > 0)
        {
            var firstBatch = pallet.ChildUnits.First().BatchId;
            if (firstBatch.HasValue && firstBatch.Value != request.BatchId)
                throw new AppException("mixed_batches_disallowed", "Policy disallows mixing different batches on the same pallet.", 400);
        }

        var carton = new PackagingUnit(
            "Carton",
            request.CartonBarcode,
            pallet.WarehouseId,
            pallet.LocationId,
            request.UomId,
            request.Quantity,
            parentId: pallet.Id,
            itemId: request.ItemId,
            productVariantId: request.ProductVariantId,
            batchId: request.BatchId,
            status: "Intact");

        pallet.AddChildUnit(carton);
        db.PackagingUnits.Add(carton);
        await db.SaveChangesAsync(cancellationToken);

        return ToDto(pallet);
    }

    public async Task<PackagingUnitDto> OpenCartonAsync(OpenCartonRequest request, CancellationToken cancellationToken = default)
    {
        var carton = await db.PackagingUnits
            .FirstOrDefaultAsync(p => p.Barcode == request.Barcode.Trim(), cancellationToken)
            ?? throw new AppException("carton_not_found", "Carton not found.", 404);

        var policy = await GetPolicyAsync(carton.WarehouseId, cancellationToken);
        if (!policy.AllowPartialCartonOpening)
            throw new AppException("partial_opening_disallowed", "Policy disallows opening sealed cartons for partial picking.", 400);

        carton.OpenCarton(currentUser.UserId ?? "SYSTEM", request.PartialQuantity);
        await db.SaveChangesAsync(cancellationToken);

        return ToDto(carton);
    }

    public async Task<PackagingUnitDto> MovePackagingUnitAsync(MovePackagingUnitRequest request, CancellationToken cancellationToken = default)
    {
        var unit = await db.PackagingUnits
            .Include(u => u.ChildUnits)
            .FirstOrDefaultAsync(u => u.Barcode == request.Barcode.Trim(), cancellationToken)
            ?? throw new AppException("unit_not_found", "Packaging unit not found.", 404);

        var oldLoc = unit.LocationId;
        unit.Move(request.TargetWarehouseId, request.TargetLocationId);

        // Post stock movement if item and batch are associated
        if (unit.ItemId.HasValue)
        {
            var postReq = new PostStockRequest(
                $"MOVE-{unit.Barcode}-{DateTime.UtcNow:yyyyMMddHHmmss}",
                "Relocation",
                "PackagingMove",
                unit.Barcode,
                Reason: request.Reason ?? "Packaging unit relocation",
                Items:
                [
                    new PostStockItemRequest(
                        unit.ItemId.Value,
                        unit.Quantity,
                        unit.UomId,
                        FromWarehouseId: unit.WarehouseId,
                        ToWarehouseId: request.TargetWarehouseId,
                        FromLocationId: oldLoc,
                        ToLocationId: request.TargetLocationId,
                        BatchId: unit.BatchId,
                        PackagingUnit: unit.Barcode)
                ]);

            await stockPosting.PostTransactionAsync(postReq, cancellationToken);
        }

        await db.SaveChangesAsync(cancellationToken);
        return ToDto(unit);
    }

    public async Task<PackagingPolicyDto> GetPolicyAsync(Guid? warehouseId = null, CancellationToken cancellationToken = default)
    {
        var p = await db.PackagingPolicySettings
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.WarehouseId == warehouseId || x.WarehouseId == null, cancellationToken);

        return new PackagingPolicyDto(
            warehouseId,
            p?.AllowMixedPallets ?? false,
            p?.AllowMixedBatches ?? false,
            p?.AllowPartialCartonOpening ?? false,
            p?.RequireScanToOpen ?? true,
            p?.Notes);
    }

    public async Task<PackagingPolicyDto> UpdatePolicyAsync(PackagingPolicyDto dto, CancellationToken cancellationToken = default)
    {
        var p = await db.PackagingPolicySettings.FirstOrDefaultAsync(x => x.WarehouseId == dto.WarehouseId, cancellationToken);
        if (p == null)
        {
            p = new PackagingPolicySetting(dto.WarehouseId, dto.AllowMixedPallets, dto.AllowMixedBatches, dto.AllowPartialCartonOpening, dto.RequireScanToOpen, dto.Notes);
            db.PackagingPolicySettings.Add(p);
        }
        else
        {
            p.Update(dto.AllowMixedPallets, dto.AllowMixedBatches, dto.AllowPartialCartonOpening, dto.RequireScanToOpen, dto.Notes);
        }

        await db.SaveChangesAsync(cancellationToken);
        return dto;
    }

    private static PackagingUnitDto ToDto(PackagingUnit p) => new(
        p.Id,
        p.Type,
        p.Barcode,
        p.ParentId,
        p.Parent?.Barcode,
        p.ChildUnits.Count,
        p.ItemId,
        p.Item?.Sku,
        p.Item?.NameEn,
        p.ProductVariantId,
        p.ProductVariant?.VariantSku,
        p.BatchId,
        p.Batch?.Number,
        p.Quantity,
        p.UomId,
        p.Uom?.Code ?? string.Empty,
        p.WarehouseId,
        p.Warehouse?.Name ?? string.Empty,
        p.LocationId,
        p.Location?.Barcode ?? string.Empty,
        p.Status,
        p.IsOpened,
        p.OpenedAt,
        p.OpenedByUserId,
        p.Notes);
}
