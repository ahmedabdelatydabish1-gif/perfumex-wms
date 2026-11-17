using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.PerfumeOps;
using PerfumexWms.Domain.PerfumeOps;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public class BulkOilService : IBulkOilService
{
    private readonly AppDbContext _db;

    public BulkOilService(AppDbContext db) => _db = db;

    public async Task<BulkMovementResultDto> WithdrawStockAsync(Guid containerId, BulkWithdrawalRequest req, CancellationToken ct = default)
    {
        var container = await _db.Set<BulkContainer>().FirstOrDefaultAsync(c => c.Id == containerId, ct);
        if (container == null) throw new KeyNotFoundException("Bulk container not found");

        decimal density = container.DensityRefGramsPerMl > 0 ? container.DensityRefGramsPerMl : 0.950m;
        decimal litersWithdrawn = 0;
        decimal kgWithdrawn = 0;

        switch (req.Uom.ToUpperInvariant())
        {
            case "L":
                litersWithdrawn = req.Quantity;
                kgWithdrawn = litersWithdrawn * density;
                break;
            case "ML":
                litersWithdrawn = req.Quantity / 1000m;
                kgWithdrawn = litersWithdrawn * density;
                break;
            case "KG":
                kgWithdrawn = req.Quantity;
                litersWithdrawn = kgWithdrawn / density;
                break;
            case "G":
                kgWithdrawn = req.Quantity / 1000m;
                litersWithdrawn = kgWithdrawn / density;
                break;
            default:
                throw new ArgumentException("Unsupported UOM for bulk fragrance oil");
        }

        if (container.NetVolumeLiters < litersWithdrawn)
            throw new InvalidOperationException("Insufficient bulk oil volume available in container");

        container.NetVolumeLiters -= litersWithdrawn;
        container.CurrentGrossWeightKg -= kgWithdrawn;
        container.LastWithdrawalDate = DateTime.UtcNow;

        var movement = new BulkStockMovement
        {
            BulkContainerId = container.Id,
            MovementType = "Withdrawal",
            Amount = req.Quantity,
            UnitOfMeasure = req.Uom,
            ConvertedLiters = litersWithdrawn,
            ConvertedKg = kgWithdrawn,
            DensityUsed = density,
            ReferenceNumber = req.ReferenceNumber,
            PerformedByUserId = "WMS_OPERATOR",
            Reason = req.Reason
        };

        _db.Set<BulkStockMovement>().Add(movement);
        await _db.SaveChangesAsync(ct);

        return new BulkMovementResultDto(movement.Id, litersWithdrawn, kgWithdrawn, container.NetVolumeLiters);
    }

    public async Task<List<BulkContainerDto>> GetContainersAsync(Guid warehouseId, CancellationToken ct = default)
    {
        return await _db.Set<BulkContainer>()
            .Where(c => c.WarehouseId == warehouseId)
            .Select(c => new BulkContainerDto(c.Id, c.ContainerCode, c.ItemId, c.LocationId, c.NetVolumeLiters, c.DensityRefGramsPerMl, c.CurrentGrossWeightKg, c.Status))
            .ToListAsync(ct);
    }

    public async Task<SellabilityPolicyDto> GetSellabilityPolicyAsync(string conditionCode, CancellationToken ct = default)
    {
        var policy = await _db.Set<SellabilityPolicy>().FirstOrDefaultAsync(p => p.ConditionCode == conditionCode, ct);
        if (policy == null)
        {
            return new SellabilityPolicyDto(conditionCode, conditionCode == "Tester", false, 30.0m, true);
        }
        return new SellabilityPolicyDto(policy.ConditionCode, policy.IsSellableB2B, policy.IsSellableRetail, policy.MaxDiscountPercentageAllowed, policy.RequireManagerApproval);
    }
}
