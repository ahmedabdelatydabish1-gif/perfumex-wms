using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Tests.Support;
using Xunit;

namespace PerfumexWms.Application.Tests.Persistence;

public class AuditAndSoftDeleteTests
{
    [Fact]
    public async Task Added_entity_gets_creation_audit_fields()
    {
        var options = TestDb.CreateOptions();
        var item = new TestItem { Code = "P-001", Name = "Oud" };

        using (var context = new TestDbContext(options, new FixedCurrentUser("ahmed")))
        {
            context.TestItems.Add(item);
            await context.SaveChangesAsync();
        }

        Assert.Equal("ahmed", item.CreatedBy);
        Assert.NotEqual(default, item.CreatedAt);
        Assert.Null(item.UpdatedAt);
    }

    [Fact]
    public async Task Modified_entity_gets_update_audit_fields()
    {
        var options = TestDb.CreateOptions();
        var id = Guid.Empty;

        using (var context = new TestDbContext(options, new FixedCurrentUser("ahmed")))
        {
            var item = new TestItem { Code = "P-001", Name = "Oud" };
            context.TestItems.Add(item);
            await context.SaveChangesAsync();
            id = item.Id;
        }

        using (var context = new TestDbContext(options, new FixedCurrentUser("sara")))
        {
            var item = await context.TestItems.SingleAsync(x => x.Id == id);
            item.Name = "Oud Premium";
            await context.SaveChangesAsync();
        }

        using var verify = new TestDbContext(options, new FixedCurrentUser("sara"));
        var saved = await verify.TestItems.SingleAsync(x => x.Id == id);
        Assert.Equal("sara", saved.UpdatedBy);
        Assert.NotNull(saved.UpdatedAt);
        Assert.Equal("ahmed", saved.CreatedBy);
    }

    [Fact]
    public async Task Removed_entity_is_soft_deleted_and_hidden_from_queries()
    {
        var options = TestDb.CreateOptions();
        var id = Guid.Empty;

        using (var context = new TestDbContext(options, new FixedCurrentUser("ahmed")))
        {
            var item = new TestItem { Code = "P-001", Name = "Oud" };
            context.TestItems.Add(item);
            await context.SaveChangesAsync();
            id = item.Id;
        }

        using (var context = new TestDbContext(options, new FixedCurrentUser("ahmed")))
        {
            var item = await context.TestItems.SingleAsync(x => x.Id == id);
            context.TestItems.Remove(item);
            await context.SaveChangesAsync();
        }

        using var verify = new TestDbContext(options, new FixedCurrentUser("ahmed"));
        Assert.Empty(verify.TestItems);

        var stored = await verify.TestItems.IgnoreQueryFilters().SingleAsync(x => x.Id == id);
        Assert.True(stored.IsDeleted);
    }
}
