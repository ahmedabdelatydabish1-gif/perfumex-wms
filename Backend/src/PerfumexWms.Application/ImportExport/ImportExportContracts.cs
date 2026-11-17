namespace PerfumexWms.Application.ImportExport;

public record ImportPreviewRequest(
    string EntityType,
    string FileName,
    IReadOnlyList<IReadOnlyDictionary<string, string>> Rows);

public record ImportPreviewResponse(
    int TotalRows,
    int ValidRows,
    int InvalidRows,
    IReadOnlyList<ImportRowValidationError> Errors);

public record ImportRowValidationError(
    int RowNumber,
    string Column,
    string Message,
    string FixHint);

public record CommitImportRequest(
    string EntityType,
    string FileName,
    string Policy, // SkipFailed, AbortAll
    IReadOnlyList<IReadOnlyDictionary<string, string>> Rows);

public record CommitImportResponse(
    Guid BatchId,
    string BatchNumber,
    int ImportedCount,
    int FailedCount,
    string Status);

public record TemplateDefinitionDto(
    string EntityType,
    string FileName,
    IReadOnlyList<string> Columns,
    IReadOnlyDictionary<string, string> SampleRow);
