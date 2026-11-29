namespace PerfumexWms.Domain.Outbound;

/// <summary>
/// Money on a sales order line (tasks20 T122, F36): net = quantity x unit price, VAT = net x rate, both rounded to 2 decimals
/// (half away from zero) per line; the order totals are the sums of the rounded lines, so the lines always add up to the total.
/// </summary>
public static class SalesPricing
{
    public static (decimal Net, decimal Vat, decimal Total) Line(decimal quantity, decimal unitPrice, decimal vatRate)
    {
        if (quantity < 0) throw new ArgumentOutOfRangeException(nameof(quantity));
        if (unitPrice < 0) throw new ArgumentOutOfRangeException(nameof(unitPrice));
        if (vatRate is < 0 or >= 1) throw new ArgumentOutOfRangeException(nameof(vatRate));
        var net = Math.Round(quantity * unitPrice, 2, MidpointRounding.AwayFromZero);
        var vat = Math.Round(net * vatRate, 2, MidpointRounding.AwayFromZero);
        return (net, vat, net + vat);
    }
}
