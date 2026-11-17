namespace PerfumexWms.Domain.Inventory;

public static class StockTransactionType
{
    public const string Receipt = "Receipt";
    public const string Issue = "Issue";
    public const string Transfer = "Transfer";
    public const string Relocation = "Relocation";
    public const string Adjustment = "Adjustment";
    public const string StatusChange = "StatusChange";
}
