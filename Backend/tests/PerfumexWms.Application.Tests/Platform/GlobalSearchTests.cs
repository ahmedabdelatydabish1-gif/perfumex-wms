using PerfumexWms.Application.Tests.Support;
using PerfumexWms.Domain.Inventory;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Services;

namespace PerfumexWms.Application.Tests.Platform;

/// <summary>Found in the gate run: global search failed with 500 for every user because it filtered on Batch.BatchNumber,
/// an unmapped alias of Number that EF Core cannot translate.</summary>
public class GlobalSearchTests
{
    [Fact]
    public async Task Finds_a_batch_by_part_of_its_number()
    {
        using var db = new TestDbContext(TestDb.CreateOptions(), new SystemCurrentUser());
        db.Batches.Add(new Batch("B-2291", Guid.NewGuid()));
        await db.SaveChangesAsync();

        var results = await new GlobalSearchService(db).SearchAsync("2291");

        Assert.Contains(results, r => r.EntityType == "Batch" && r.Identifier == "B-2291");
    }
}
