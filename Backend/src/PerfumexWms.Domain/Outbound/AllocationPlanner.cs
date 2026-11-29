namespace PerfumexWms.Domain.Outbound;

/// <summary>One stock balance that may be allocated: sellable, in the order's warehouse, for the line's item.</summary>
public sealed record AllocationCandidate(
    Guid StockBalanceId,
    Guid LocationId,
    string LocationCode,
    Guid? BatchId,
    string? BatchNumber,
    DateOnly? ExpiryDate,
    DateTime ReceivedAt,
    decimal Available);

public sealed record AllocationPick(AllocationCandidate From, decimal Quantity);

/// <summary>What the planner chose for one line, and why it chose less than needed when it did.</summary>
public sealed record AllocationPlan(IReadOnlyList<AllocationPick> Picks, decimal Needed, string? ShortReason)
{
    public decimal Planned => Picks.Sum(p => p.Quantity);
}

/// <summary>
/// Chooses the stock for one sales order line (tasks20 T126, T127; F38, F39). Pure: the caller loads the candidates.
/// <list type="bullet">
/// <item>Shelf life: a batch must expire on or after <c>today + minimum days</c> (the largest of the line's, the order's and the
/// customer's minimum). When a minimum applies, stock whose expiry is unknown is left out: it cannot be shown to meet it.</item>
/// <item>FEFO (default): earliest expiry first, then the oldest receipt, then the location code; the quantity may come from several batches.</item>
/// <item>FIFO: oldest receipt first.</item>
/// <item>Single batch (the order's batch requirement <c>SingleBatchOnly</c>): the whole line from one batch, choosing among the
/// batches that can cover it the one with the longest shelf life; when none can, nothing is allocated and the reason says so.</item>
/// </list>
/// </summary>
public static class AllocationPlanner
{
    public const string SingleBatchOnly = "SingleBatchOnly";

    public static AllocationPlan Plan(
        decimal needed,
        IEnumerable<AllocationCandidate> candidates,
        AllocationStrategy strategy,
        bool singleBatch,
        int minRemainingShelfLifeDays,
        DateOnly today)
    {
        if (needed <= 0) return new AllocationPlan([], 0, null);
        var minExpiry = minRemainingShelfLifeDays > 0 ? today.AddDays(minRemainingShelfLifeDays) : (DateOnly?)null;
        var eligible = candidates
            .Where(c => c.Available > 0)
            .Where(c => minExpiry is null || (c.ExpiryDate is { } e && e >= minExpiry.Value))
            .ToList();

        if (singleBatch)
        {
            // Per batch, the total free across its locations; pick the batch with the latest expiry that covers the line.
            var batches = eligible
                .Where(c => c.BatchId is not null)
                .GroupBy(c => c.BatchId!.Value)
                .Select(g => new { Rows = g.OrderBy(c => c.LocationCode, StringComparer.Ordinal).ToList(), Free = g.Sum(c => c.Available), Expiry = g.First().ExpiryDate })
                .Where(b => b.Free >= needed)
                .OrderByDescending(b => b.Expiry ?? DateOnly.MinValue)
                .ThenBy(b => b.Rows[0].BatchNumber, StringComparer.Ordinal)
                .FirstOrDefault();
            if (batches is null)
                return new AllocationPlan([], needed, eligible.Count == 0 ? "no eligible stock" : "no single batch holds the whole quantity");
            return new AllocationPlan(Take(batches.Rows, needed), needed, null);
        }

        var ordered = strategy switch
        {
            AllocationStrategy.FIFO => eligible.OrderBy(c => c.ReceivedAt).ThenBy(c => c.LocationCode, StringComparer.Ordinal),
            AllocationStrategy.FixedLocation => eligible.OrderBy(c => c.LocationCode, StringComparer.Ordinal).ThenBy(c => c.ExpiryDate ?? DateOnly.MaxValue),
            _ => eligible.OrderBy(c => c.ExpiryDate ?? DateOnly.MaxValue).ThenBy(c => c.ReceivedAt).ThenBy(c => c.LocationCode, StringComparer.Ordinal),
        };
        var picks = Take(ordered, needed);
        var planned = picks.Sum(p => p.Quantity);
        return new AllocationPlan(picks, needed, planned < needed ? (eligible.Count == 0 ? "no eligible stock" : "not enough eligible stock") : null);
    }

    private static List<AllocationPick> Take(IEnumerable<AllocationCandidate> rows, decimal needed)
    {
        var picks = new List<AllocationPick>();
        var left = needed;
        foreach (var row in rows)
        {
            if (left <= 0) break;
            var take = Math.Min(row.Available, left);
            picks.Add(new AllocationPick(row, take));
            left -= take;
        }
        return picks;
    }
}
