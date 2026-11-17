using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Localization;

namespace PerfumexWms.Application.Validation;

/// <summary>The business-rule messages, each with its field and an actionable text in English and Arabic.</summary>
public static class BusinessRuleErrors
{
    public static ValidationAppException SkuExists() => Single("sku", MessageKeys.SkuExists);

    public static ValidationAppException CodeExists() => Single("code", MessageKeys.CodeExists);

    public static ValidationAppException NameExists() => Single("name", MessageKeys.NameExists);

    public static ValidationAppException LocationNeedsWarehouse() => Single("warehouseId", MessageKeys.LocationNeedsWarehouse);

    public static ValidationAppException ExpiryBeforeManufacturing() => Single("expiryDate", MessageKeys.ExpiryBeforeManufacturing);

    public static ValidationAppException QuantityExceedsAvailable() => Single("quantity", MessageKeys.QuantityExceedsAvailable);

    public static ValidationAppException BarcodeLinkedElsewhere() => Single("barcode", MessageKeys.BarcodeLinkedElsewhere);

    public static ValidationAppException LocationCannotHoldProductType() => Single("locationId", MessageKeys.LocationProductTypeNotAllowed);

    public static ValidationAppException ParentMismatch(string field) => Single(field, MessageKeys.ParentMismatch);

    private static ValidationAppException Single(string field, string key) =>
        new([new FieldError(field, key, key)]);
}
