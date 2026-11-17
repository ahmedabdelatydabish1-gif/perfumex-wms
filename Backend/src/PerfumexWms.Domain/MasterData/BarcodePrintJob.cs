using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.MasterData;

public sealed class BarcodePrintJob : BaseEntity
{
    private BarcodePrintJob() { }

    public BarcodePrintJob(
        Guid templateId,
        string entityType,
        Guid entityId,
        int copies = 1,
        string? printerName = null,
        string status = "Completed")
    {
        TemplateId = templateId;
        EntityType = entityType;
        EntityId = entityId;
        Copies = Math.Max(1, copies);
        PrinterName = string.IsNullOrWhiteSpace(printerName) ? "Default Zebra ZT411" : printerName.Trim();
        Status = status;
    }

    public Guid TemplateId { get; private set; }
    public BarcodeTemplate? Template { get; private set; }
    public string EntityType { get; private set; } = string.Empty;
    public Guid EntityId { get; private set; }
    public int Copies { get; private set; } = 1;
    public string PrinterName { get; private set; } = "Default Zebra ZT411";
    public string Status { get; private set; } = "Completed";
}

public sealed class BarcodePrintHistory : BaseEntity
{
    private BarcodePrintHistory() { }

    public BarcodePrintHistory(
        string barcodeValue,
        string entityType,
        Guid entityId,
        Guid? templateId = null,
        string printedBy = "system",
        bool isReprint = false,
        string? reason = null)
    {
        BarcodeValue = barcodeValue;
        EntityType = entityType;
        EntityId = entityId;
        TemplateId = templateId;
        PrintedBy = printedBy;
        PrintedAt = DateTime.UtcNow;
        IsReprint = isReprint;
        Reason = reason;
    }

    public string BarcodeValue { get; private set; } = string.Empty;
    public string EntityType { get; private set; } = string.Empty;
    public Guid EntityId { get; private set; }
    public Guid? TemplateId { get; private set; }
    public string PrintedBy { get; private set; } = string.Empty;
    public DateTime PrintedAt { get; private set; } = DateTime.UtcNow;
    public bool IsReprint { get; private set; }
    public string? Reason { get; private set; }
}
