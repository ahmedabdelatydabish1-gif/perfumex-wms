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
    Task<ScanValidationResultDto> ValidateScanAsync(ScanValidationRequest request, string currentUser, CancellationToken ct = default);
    Task<RenderLabelDto> RenderLabelAsync(RenderLabelRequest request, CancellationToken ct = default);
    Task<BarcodePrintHistoryDto> PrintAsync(PrintBarcodeRequest request, string currentUser, CancellationToken ct = default);
}
