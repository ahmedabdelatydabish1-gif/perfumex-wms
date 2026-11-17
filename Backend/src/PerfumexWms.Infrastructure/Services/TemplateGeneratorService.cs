using System.Text;
using PerfumexWms.Application.ImportExport;

namespace PerfumexWms.Infrastructure.Services;

public sealed class TemplateGeneratorService : ITemplateGeneratorService
{
    public TemplateDefinitionDto GetTemplateDefinition(string entityType)
    {
        return entityType.ToLowerInvariant() switch
        {
            "items" => new TemplateDefinitionDto(
                "Items",
                "Items_Import_Template.csv",
                ["SKU", "NameEn", "NameAr", "CategoryCode", "BrandCode", "BaseUom", "Barcode", "TrackingMethod", "MinStock", "MaxStock"],
                new Dictionary<string, string>
                {
                    ["SKU"] = "PERF-BLEU-100",
                    ["NameEn"] = "Bleu Perfume 100ml",
                    ["NameAr"] = "عطر بلو 100 مل",
                    ["CategoryCode"] = "CAT-PERF",
                    ["BrandCode"] = "BR-CHANEL",
                    ["BaseUom"] = "PCS",
                    ["Barcode"] = "3145891073607",
                    ["TrackingMethod"] = "Batch",
                    ["MinStock"] = "50",
                    ["MaxStock"] = "500"
                }),
            "locations" => new TemplateDefinitionDto(
                "Locations",
                "Locations_Import_Template.csv",
                ["WarehouseCode", "ZoneCode", "AisleCode", "RackCode", "ShelfLevel", "BinCode", "Barcode", "CapacityQty", "MaxWeightKg"],
                new Dictionary<string, string>
                {
                    ["WarehouseCode"] = "WH-MAIN",
                    ["ZoneCode"] = "ZONE-A",
                    ["AisleCode"] = "A01",
                    ["RackCode"] = "R01",
                    ["ShelfLevel"] = "L1",
                    ["BinCode"] = "B01",
                    ["Barcode"] = "LOC-A01-R01-L1-B01",
                    ["CapacityQty"] = "200",
                    ["MaxWeightKg"] = "150.0"
                }),
            _ => new TemplateDefinitionDto(
                entityType,
                $"{entityType}_Template.csv",
                ["Code", "NameEn", "NameAr", "Description"],
                new Dictionary<string, string> { ["Code"] = "CODE-001", ["NameEn"] = "Sample En", ["NameAr"] = "عينة", ["Description"] = "Description" })
        };
    }

    public byte[] GenerateCsvTemplate(string entityType)
    {
        var def = GetTemplateDefinition(entityType);
        var sb = new StringBuilder();
        sb.AppendLine(string.Join(",", def.Columns));
        sb.AppendLine(string.Join(",", def.Columns.Select(c => def.SampleRow.TryGetValue(c, out var val) ? val : "")));
        return Encoding.UTF8.GetBytes(sb.ToString());
    }
}
