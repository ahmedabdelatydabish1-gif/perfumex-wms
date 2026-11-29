using PerfumexWms.Application.MasterData;

namespace PerfumexWms.Application.Barcodes;

public interface IBarcodeService
{
    bool ValidateFormat(string value, string format);
    bool ValidateEan13(string value);
    bool ValidateUpc(string value);
    bool ValidateCode128(string value);
    bool ValidateQr(string value);
    bool ValidateSscc(string value);

    Task<BarcodeDto> RegisterAsync(RegisterBarcodeRequest request, string currentUser, CancellationToken ct = default);
    Task<BarcodeDto> GenerateAsync(GenerateBarcodeRequest request, string currentUser, CancellationToken ct = default);
    Task<BarcodeResolveDto> ResolveAsync(string value, CancellationToken ct = default);

    /// <summary>Reads a scan with <see cref="Gs1Parser"/> and finds the item for its GTIN (or, for a non-GS1 code, for the code itself).</summary>
    Task<BarcodeParseDto> ParseAsync(string value, CancellationToken ct = default);
    Task<ScanValidationResultDto> ValidateScanAsync(ScanValidationRequest request, string currentUser, CancellationToken ct = default);
    Task<RenderLabelDto> RenderLabelAsync(RenderLabelRequest request, CancellationToken ct = default);
    Task<BarcodePrintHistoryDto> PrintAsync(PrintBarcodeRequest request, string currentUser, CancellationToken ct = default);
}

/// <summary>A read scan and the item it names; <see cref="Item"/> is null when no item has that GTIN or code.</summary>
public sealed record BarcodeParseDto(Gs1ParseResult Scan, BarcodeResolveDto? Item);

public sealed record BarcodeParseRequest(string Value);
