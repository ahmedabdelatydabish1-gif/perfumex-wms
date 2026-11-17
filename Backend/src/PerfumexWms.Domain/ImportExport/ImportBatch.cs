using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.ImportExport;

public class ImportBatch : BaseEntity
{
    public string BatchNumber { get; set; } = string.Empty;
    public string EntityType { get; set; } = string.Empty; // Item, Supplier, Customer, Location, etc.
    public string OriginalFileName { get; set; } = string.Empty;
    public int TotalRows { get; set; }
    public int SuccessfulRows { get; set; }
    public int FailedRows { get; set; }
    public string Status { get; set; } = "Completed"; // Validating, Processing, Completed, PartiallyFailed, Failed
    public string PartialImportPolicy { get; set; } = "SkipFailed"; // SkipFailed, AbortAll
    public List<ImportRowError> Errors { get; set; } = [];
}

public class ImportRowError : BaseEntity
{
    public Guid BatchId { get; set; }
    public int RowIndex { get; set; }
    public string ColumnName { get; set; } = string.Empty;
    public string RawValue { get; set; } = string.Empty;
    public string ErrorMessage { get; set; } = string.Empty;
    public string RemediationHint { get; set; } = string.Empty;
}
