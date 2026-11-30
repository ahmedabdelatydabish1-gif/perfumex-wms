using PerfumexWms.Domain.MasterData;
using Xunit;

namespace PerfumexWms.Domain.Tests;

/// <summary>tasks20 T135 (F25): the item file keeps fragile, flammable and shelf life next to dimensions, weight and pack levels.</summary>
public sealed class ItemStorageFlagTests
{
    private static Item NewItem() => new("PF-1", "Amber Night", null, null, Guid.NewGuid(), null, null, Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(),
        weightKg: 0.45m, lengthCm: 8, widthCm: 6, heightCm: 15);

    [Fact]
    public void Flags_are_kept_and_shelf_life_must_be_positive()
    {
        var item = NewItem();
        item.SetStorageFlags(isFragile: true, isFlammable: true, shelfLifeDays: 1095);
        Assert.Equal((true, true, 1095), (item.IsFragile, item.IsFlammable, item.ShelfLifeDays!.Value));
        Assert.Equal((0.45m, 15m), (item.WeightKg!.Value, item.HeightCm!.Value));
        Assert.Throws<ArgumentOutOfRangeException>(() => item.SetStorageFlags(false, false, 0));
        item.SetStorageFlags(false, false, null);
        Assert.Null(item.ShelfLifeDays);
    }
}
