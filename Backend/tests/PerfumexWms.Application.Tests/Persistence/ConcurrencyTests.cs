using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Tests.Support;
using Xunit;

namespace PerfumexWms.Application.Tests.Persistence;

public class ConcurrencyTests
{
    [Fact]
    public async Task Saving_a_row_that_changed_since_it_was_loaded_throws_a_friendly_conflict()
    {
        var options = TestDb.CreateOptions();
        using (var setup = new TestDbContext(options, new FixedCurrentUser("ahmed")))
        {
            setup.TestItems.Add(new TestItem { Code = "P-1", Name = "Oud" });
            await setup.SaveChangesAsync();
        }

        using var first = new TestDbContext(options, new FixedCurrentUser("ahmed"));
        using var second = new TestDbContext(options, new FixedCurrentUser("rania"));
        var firstCopy = await first.TestItems.SingleAsync();
        var secondCopy = await second.TestItems.SingleAsync();

        firstCopy.Name = "Oud Royal";
        await first.SaveChangesAsync();

        secondCopy.Name = "Oud Classic";
        var exception = await Assert.ThrowsAsync<ConcurrencyConflictException>(() => second.SaveChangesAsync());

        Assert.Equal(409, exception.StatusCode);
        Assert.Equal("concurrency_conflict", exception.Code);
    }

    [Fact]
    public async Task Saving_the_latest_version_succeeds()
    {
        var options = TestDb.CreateOptions();
        using (var setup = new TestDbContext(options, new FixedCurrentUser("ahmed")))
        {
            setup.TestItems.Add(new TestItem { Code = "P-1", Name = "Oud" });
            await setup.SaveChangesAsync();
        }

        using var context = new TestDbContext(options, new FixedCurrentUser("ahmed"));
        var item = await context.TestItems.SingleAsync();
        item.Name = "Oud Royal";

        await context.SaveChangesAsync();

        Assert.Equal("Oud Royal", item.Name);
    }
}
