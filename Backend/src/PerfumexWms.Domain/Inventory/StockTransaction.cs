using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Inventory;

/// <summary>
/// Business transaction header for stock posting operations (Receipt, Issue, Transfer, Relocation, Adjustment, Decant, Count).
/// </summary>
public sealed class StockTransaction : BaseEntity
{
    private readonly List<StockMovement> _movements = [];
    private readonly List<StockLedger> _ledgerEntries = [];

    private StockTransaction() { }

    public StockTransaction(
        string transactionNumber,
        string type,
        string? documentType = null,
        string? documentRef = null,
        DateTime? transactionDate = null,
        string status = "Posted",
        string? reason = null,
        string? approvalRef = null,
        string? userId = null,
        string? notes = null)
    {
        if (string.IsNullOrWhiteSpace(transactionNumber)) throw new ArgumentException("Transaction number is required.", nameof(transactionNumber));
        if (string.IsNullOrWhiteSpace(type)) throw new ArgumentException("Transaction type is required.", nameof(type));

        TransactionNumber = transactionNumber.Trim();
        Type = type.Trim();
        DocumentType = documentType?.Trim();
        DocumentRef = documentRef?.Trim();
        TransactionDate = transactionDate ?? DateTime.UtcNow;
        Status = string.IsNullOrWhiteSpace(status) ? "Posted" : status.Trim();
        Reason = reason?.Trim();
        ApprovalRef = approvalRef?.Trim();
        UserId = userId?.Trim();
        Notes = notes?.Trim();
    }

    public string TransactionNumber { get; private set; } = string.Empty;
    public string Type { get; private set; } = string.Empty; // Receipt, Issue, Transfer, Relocation, Putaway, Pick, Return, Adjustment, Decant, Count
    public string? DocumentType { get; private set; }       // GRN, SalesOrder, TransferOrder, CountSheet, AdjustmentRequest
    public string? DocumentRef { get; private set; }
    public DateTime TransactionDate { get; private set; }
    public string Status { get; private set; } = "Posted";   // Pending, Posted, Reversed, Cancelled
    public string? Reason { get; private set; }
    public string? ApprovalRef { get; private set; }
    public string? UserId { get; private set; }
    public string? Notes { get; private set; }

    public IReadOnlyCollection<StockMovement> Movements => _movements.AsReadOnly();
    public IReadOnlyCollection<StockLedger> LedgerEntries => _ledgerEntries.AsReadOnly();

    public void AddMovement(StockMovement movement)
    {
        ArgumentNullException.ThrowIfNull(movement);
        _movements.Add(movement);
    }

    public void AddLedgerEntry(StockLedger entry)
    {
        ArgumentNullException.ThrowIfNull(entry);
        _ledgerEntries.Add(entry);
    }

    public void MarkReversed(string? reason = null)
    {
        Status = "Reversed";
        if (!string.IsNullOrWhiteSpace(reason))
        {
            Notes = string.IsNullOrWhiteSpace(Notes) ? $"Reversed: {reason.Trim()}" : $"{Notes} | Reversed: {reason.Trim()}";
        }
    }
}
