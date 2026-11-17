namespace PerfumexWms.Application.Inventory;

public interface IPackagingUnitService
{
    Task<PackagingUnitDto> CreatePalletAsync(CreatePalletRequest request, CancellationToken cancellationToken = default);
    Task<PackagingUnitDto> AddCartonToPalletAsync(Guid palletId, AddCartonToPalletRequest request, CancellationToken cancellationToken = default);
    Task<PackagingUnitDto> OpenCartonAsync(OpenCartonRequest request, CancellationToken cancellationToken = default);
    Task<PackagingUnitDto> MovePackagingUnitAsync(MovePackagingUnitRequest request, CancellationToken cancellationToken = default);
    Task<PackagingPolicyDto> GetPolicyAsync(Guid? warehouseId = null, CancellationToken cancellationToken = default);
    Task<PackagingPolicyDto> UpdatePolicyAsync(PackagingPolicyDto dto, CancellationToken cancellationToken = default);
}
