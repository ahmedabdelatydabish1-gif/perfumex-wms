using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.MasterData;

public sealed class BarcodeTemplate : BaseEntity
{
    private BarcodeTemplate() { }

    public BarcodeTemplate(
        string code,
        string name,
        string entityType,
        string templateType = "ZPL",
        string? layoutDefinition = null,
        string? supportedFields = null,
        int defaultWidthMm = 100,
        int defaultHeightMm = 150,
        bool isActive = true)
    {
        if (string.IsNullOrWhiteSpace(code)) throw new ArgumentException("Template code is required.", nameof(code));
        if (string.IsNullOrWhiteSpace(name)) throw new ArgumentException("Template name is required.", nameof(name));

        Code = code.Trim().ToUpperInvariant();
        Name = name.Trim();
        EntityType = string.IsNullOrWhiteSpace(entityType) ? "Item" : entityType.Trim();
        TemplateType = string.IsNullOrWhiteSpace(templateType) ? "ZPL" : templateType.Trim();
        LayoutDefinition = layoutDefinition ?? "^XA^FO50,50^ADN,36,20^FD{{Name}}^FS^FO50,100^BY3^BCN,100,Y,N,N^FD{{Barcode}}^FS^XZ";
        SupportedFields = supportedFields ?? "SKU,Name,Brand,Size,Batch,Expiry,Serial,Location,QR,Barcode";
        DefaultWidthMm = Math.Max(10, defaultWidthMm);
        DefaultHeightMm = Math.Max(10, defaultHeightMm);
        IsActive = isActive;
    }

    public string Code { get; private set; } = string.Empty;
    public string Name { get; private set; } = string.Empty;
    public string EntityType { get; private set; } = "Item";
    public string TemplateType { get; private set; } = "ZPL";
    public string LayoutDefinition { get; private set; } = string.Empty;
    public string SupportedFields { get; private set; } = string.Empty;
    public int DefaultWidthMm { get; private set; } = 100;
    public int DefaultHeightMm { get; private set; } = 150;
    public bool IsActive { get; private set; } = true;

    public void Update(string name, string templateType, string layoutDefinition, string supportedFields, int width, int height, bool isActive)
    {
        Name = name.Trim();
        TemplateType = templateType.Trim();
        LayoutDefinition = layoutDefinition;
        SupportedFields = supportedFields;
        DefaultWidthMm = Math.Max(10, width);
        DefaultHeightMm = Math.Max(10, height);
        IsActive = isActive;
    }
}
