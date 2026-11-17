using PerfumexWms.Domain.MasterData;
using Xunit;

namespace PerfumexWms.Domain.Tests;

public class ItemRuleTests
{
    private static Item CreateValidItem(string sku = "DIOR-SAUV-100", string name = "Sauvage Eau de Parfum")
    {
        return new Item(
            sku: sku,
            nameEn: name,
            nameAr: "سوفاج ماء عطر",
            description: "Fresh and spicy fragrance for men",
            categoryId: Guid.NewGuid(),
            brandId: Guid.NewGuid(),
            manufacturerId: Guid.NewGuid(),
            productTypeId: Guid.NewGuid(),
            baseUomId: Guid.NewGuid(),
            trackingMethodId: Guid.NewGuid(),
            weightKg: 0.35m,
            lengthCm: 8m,
            widthCm: 8m,
            heightCm: 15m,
            tempMin: 15m,
            tempMax: 25m,
            humidityMin: 30m,
            humidityMax: 60m,
            storageType: "AirConditioned",
            minStock: 10m,
            maxStock: 500m,
            reorderPoint: 50m,
            safetyStock: 20m,
            status: "Active",
            barcode: "3348901428514",
            size: "100ml",
            concentration: "Eau de Parfum",
            isDraft: false);
    }

    [Fact]
    public void CreateItem_Validates_Mandatory_Fields()
    {
        Assert.Throws<ArgumentException>(() => new Item(
            sku: "",
            nameEn: "Sauvage",
            nameAr: null,
            description: null,
            categoryId: Guid.NewGuid(),
            brandId: null,
            manufacturerId: null,
            productTypeId: Guid.NewGuid(),
            baseUomId: Guid.NewGuid(),
            trackingMethodId: Guid.NewGuid()));

        Assert.Throws<ArgumentException>(() => new Item(
            sku: "SKU-001",
            nameEn: "",
            nameAr: null,
            description: null,
            categoryId: Guid.NewGuid(),
            brandId: null,
            manufacturerId: null,
            productTypeId: Guid.NewGuid(),
            baseUomId: Guid.NewGuid(),
            trackingMethodId: Guid.NewGuid()));
    }

    [Fact]
    public void Sku_IsNormalizedToUpperCase()
    {
        var item = CreateValidItem(sku: "  chanel-no5-50ml  ");
        Assert.Equal("CHANEL-NO5-50ML", item.Sku);
    }

    [Fact]
    public void ChangeStatus_LogsAuditTrail_InStatusHistory()
    {
        var item = CreateValidItem();
        Assert.Equal("Active", item.Status);
        Assert.Empty(item.StatusHistory);

        item.ChangeStatus("Inactive", "Discontinued by manufacturer", "admin@perfumex.com");

        Assert.Equal("Inactive", item.Status);
        Assert.Single(item.StatusHistory);
        var entry = item.StatusHistory.First();
        Assert.Equal("Active", entry.OldStatus);
        Assert.Equal("Inactive", entry.NewStatus);
        Assert.Equal("Discontinued by manufacturer", entry.Reason);
        Assert.Equal("admin@perfumex.com", entry.ChangedByUser);
    }

    [Fact]
    public void Deactivate_SetsStatusToInactive_WithoutDeleting()
    {
        var item = CreateValidItem();
        item.Deactivate("Inventory audit", "supervisor@perfumex.com");

        Assert.Equal("Inactive", item.Status);
        Assert.False(item.IsDeleted);
        Assert.Single(item.StatusHistory);
    }

    [Fact]
    public void Publish_TransitionsItem_FromDraftToLive()
    {
        var item = new Item(
            sku: "DRAFT-001",
            nameEn: "Draft Item",
            nameAr: null,
            description: null,
            categoryId: Guid.NewGuid(),
            brandId: null,
            manufacturerId: null,
            productTypeId: Guid.NewGuid(),
            baseUomId: Guid.NewGuid(),
            trackingMethodId: Guid.NewGuid(),
            isDraft: true);

        Assert.True(item.IsDraft);
        item.Publish();
        Assert.False(item.IsDraft);
    }
}
