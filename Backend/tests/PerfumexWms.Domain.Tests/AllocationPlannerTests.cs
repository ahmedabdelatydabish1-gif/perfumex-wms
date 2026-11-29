using PerfumexWms.Domain.Outbound;
using Xunit;

namespace PerfumexWms.Domain.Tests;

/// <summary>tasks20 T126 (each customer's minimum remaining shelf life, FEFO) and T127 (one batch, the longest shelf life).</summary>
public sealed class AllocationPlannerTests
{
    private static readonly DateOnly Today = new(2026, 11, 29);

    private static AllocationCandidate Row(string location, string? batch, string? expiry, decimal available, int receivedDaysAgo = 30) =>
        new(Guid.NewGuid(), Guid.NewGuid(), location, batch is null ? null : DeterministicId(batch), batch,
            expiry is null ? null : DateOnly.Parse(expiry), new DateTime(2026, 11, 29).AddDays(-receivedDaysAgo), available);

    private static Guid DeterministicId(string text) => new(System.Security.Cryptography.MD5.HashData(System.Text.Encoding.UTF8.GetBytes(text)));

    private static AllocationPlan Plan(decimal needed, int minDays, bool single, params AllocationCandidate[] rows) =>
        AllocationPlanner.Plan(needed, rows, AllocationStrategy.FEFO, single, minDays, Today);

    [Fact]
    public void Fefo_takes_the_earliest_expiry_first_and_may_split()
    {
        var plan = Plan(50, 0, false,
            Row("A-01", "B-LATE", "2028-06-30", 40),
            Row("A-02", "B-SOON", "2027-01-31", 30),
            Row("A-03", "B-MID", "2027-09-30", 30));

        Assert.Equal([("B-SOON", 30m), ("B-MID", 20m)], plan.Picks.Select(p => (p.From.BatchNumber!, p.Quantity)).ToList());
        Assert.Null(plan.ShortReason);
    }

    [Fact]
    public void A_customer_minimum_of_180_days_leaves_out_batches_expiring_sooner()
    {
        // Today + 180 days = 2027-05-28.
        var plan = Plan(30, 180, false,
            Row("A-01", "B-SOON", "2027-05-27", 100),   // one day short: out
            Row("A-02", "B-OK", "2027-05-28", 100));    // exactly the minimum: in

        Assert.Equal("B-OK", Assert.Single(plan.Picks).From.BatchNumber);
    }

    [Fact]
    public void With_a_minimum_stock_of_unknown_expiry_is_left_out_without_one_it_is_used_last()
    {
        var unknown = Row("A-01", null, null, 100);
        Assert.Equal("no eligible stock", Plan(10, 90, false, unknown).ShortReason);

        var plan = Plan(15, 0, false, unknown, Row("A-02", "B-1", "2027-03-31", 10));
        Assert.Equal([("B-1", 10m), (null, 5m)], plan.Picks.Select(p => (p.From.BatchNumber, p.Quantity)).ToList());
    }

    [Fact]
    public void Not_enough_stock_says_so()
    {
        var plan = Plan(100, 0, false, Row("A-01", "B-1", "2027-03-31", 60));
        Assert.Equal(60, plan.Planned);
        Assert.Equal("not enough eligible stock", plan.ShortReason);
    }

    [Fact]
    public void Single_batch_takes_the_longest_shelf_life_among_the_batches_that_cover_the_line()
    {
        var plan = Plan(50, 0, true,
            Row("A-01", "B-SOON", "2027-01-31", 80),
            Row("A-02", "B-LONG", "2029-01-31", 30),   // longest, but 30 + 30 across two locations = 60 covers it
            Row("A-03", "B-LONG", "2029-01-31", 30),
            Row("A-04", "B-LONGER", "2030-01-31", 20)); // longest of all, but cannot cover 50

        Assert.All(plan.Picks, p => Assert.Equal("B-LONG", p.From.BatchNumber));
        Assert.Equal(50, plan.Planned);
        Assert.Equal(["A-02", "A-03"], plan.Picks.Select(p => p.From.LocationCode).ToList());
    }

    [Fact]
    public void Single_batch_never_splits_across_batches()
    {
        var plan = Plan(50, 0, true, Row("A-01", "B-1", "2027-01-31", 30), Row("A-02", "B-2", "2028-01-31", 30));
        Assert.Empty(plan.Picks);
        Assert.Equal("no single batch holds the whole quantity", plan.ShortReason);
    }

    [Fact]
    public void Single_batch_still_respects_the_shelf_life_minimum()
    {
        var plan = Plan(10, 400, true, Row("A-01", "B-SOON", "2027-06-30", 100), Row("A-02", "B-LONG", "2028-06-30", 10));
        Assert.Equal("B-LONG", Assert.Single(plan.Picks).From.BatchNumber);
    }

    [Fact]
    public void Fifo_takes_the_oldest_receipt_first()
    {
        var plan = AllocationPlanner.Plan(10, [Row("A-01", "B-NEW", "2027-01-31", 10, receivedDaysAgo: 2), Row("A-02", "B-OLD", "2029-01-31", 10, receivedDaysAgo: 90)],
            AllocationStrategy.FIFO, false, 0, Today);
        Assert.Equal("B-OLD", Assert.Single(plan.Picks).From.BatchNumber);
    }
}
