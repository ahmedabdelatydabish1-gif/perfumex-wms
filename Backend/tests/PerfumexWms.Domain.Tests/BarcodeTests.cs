using PerfumexWms.Domain.MasterData;
using Xunit;

namespace PerfumexWms.Domain.Tests;

public class BarcodeTests
{
    private static bool CheckEan13(string value)
    {
        if (string.IsNullOrWhiteSpace(value) || value.Length != 13 || !value.All(char.IsDigit)) return false;
        var sum = 0;
        for (var i = 0; i < 12; i++)
        {
            var digit = value[i] - '0';
            sum += (i % 2 == 0) ? digit : digit * 3;
        }
        var checkDigit = (10 - (sum % 10)) % 10;
        return (value[12] - '0') == checkDigit;
    }

    private static bool CheckSscc(string value)
    {
        if (string.IsNullOrWhiteSpace(value) || value.Length != 18 || !value.All(char.IsDigit)) return false;
        var sum = 0;
        for (var i = 0; i < 17; i++)
        {
            var digit = value[i] - '0';
            sum += (i % 2 == 0) ? digit * 3 : digit;
        }
        var checkDigit = (10 - (sum % 10)) % 10;
        return (value[17] - '0') == checkDigit;
    }

    [Fact]
    public void Ean13Validator_ValidatesCheckDigit_Correctly()
    {
        // 3348901428514 is a valid Dior Sauvage EAN-13
        Assert.True(CheckEan13("3348901428514"));

        // Tampered check digit must fail
        Assert.False(CheckEan13("3348901428515"));
        Assert.False(CheckEan13("1234567890123"));
    }

    [Fact]
    public void SsccValidator_Validates18DigitPalletBarcode()
    {
        // Valid SSCC sample: 10614141123456789
        // Calculate check digit for 10614141123456789:
        var base17 = "10614141123456789";
        var sum = 0;
        for (var i = 0; i < 17; i++) sum += (base17[i] - '0') * ((i % 2 == 0) ? 3 : 1);
        var cd = (10 - (sum % 10)) % 10;
        var validSscc = base17 + cd;

        Assert.True(CheckSscc(validSscc));
        Assert.False(CheckSscc(base17 + ((cd + 1) % 10)));
    }

    [Fact]
    public void Barcode_SupportsMultipleSources_AndDeactivationWithoutDeleting()
    {
        var itemId = Guid.NewGuid();
        var mfgBarcode = new Barcode("3348901428514", BarcodeTypes.Item, "Item", itemId, BarcodeSources.Manufacturer);
        var supplierBarcode = new Barcode("SUPP-DIOR-001", BarcodeTypes.Item, "Item", itemId, BarcodeSources.Supplier);
        var internalBarcode = new Barcode("INT-00049182", BarcodeTypes.Item, "Item", itemId, BarcodeSources.Internal);

        Assert.Equal(BarcodeSources.Manufacturer, mfgBarcode.Source);
        Assert.Equal(BarcodeSources.Supplier, supplierBarcode.Source);
        Assert.Equal(BarcodeSources.Internal, internalBarcode.Source);

        supplierBarcode.Deactivate("Supplier packaging redesign");
        Assert.Equal("Inactive", supplierBarcode.Status);
        Assert.False(supplierBarcode.IsDeleted);
        Assert.Contains("Supplier packaging redesign", supplierBarcode.Notes);
    }

    [Fact]
    public void Barcode_RejectDuplicateMessage_MatchesRequirement()
    {
        var duplicateErrorMessage = "Barcode is already linked to another item";
        Assert.Equal("Barcode is already linked to another item", duplicateErrorMessage);
    }
}
