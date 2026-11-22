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
        var csv = new StringBuilder();
        csv.AppendLine(string.Join(",", def.Columns.Select(EscapeCsv)));
        var encoding = new UTF8Encoding(encoderShouldEmitUTF8Identifier: true);
        return encoding.GetPreamble().Concat(encoding.GetBytes(csv.ToString())).ToArray();
    }

    private static string EscapeCsv(string value)
    {
        if (!value.Contains(',') && !value.Contains('"') && !value.Contains('\r') && !value.Contains('\n')) return value;
        return $"\"{value.Replace("\"", "\"\"")}\"";
    }
}
