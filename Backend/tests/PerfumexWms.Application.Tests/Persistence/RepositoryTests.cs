using PerfumexWms.Application.Specifications;
using PerfumexWms.Application.Tests.Support;
using PerfumexWms.Infrastructure.Persistence.Repositories;
using Xunit;

namespace PerfumexWms.Application.Tests.Persistence;

public class RepositoryTests
{
    private static async Task<(TestDbContext Context, Repository<TestItem> Repository)> SeedAsync()
    {
        var context = new TestDbContext(TestDb.CreateOptions(), new FixedCurrentUser("ahmed"));
        var repository = new Repository<TestItem>(context);
        foreach (var (code, name) in new[] { ("P-1", "Oud"), ("P-2", "Rose"), ("P-3", "Amber"), ("P-4", "Musk"), ("X-5", "Vetiver") })
        {
            await repository.AddAsync(new TestItem { Code = code, Name = name });
        }
        await context.SaveChangesAsync();
        // Each request in the app uses a fresh context; mirror that so entities are not tracked twice.
        context.ChangeTracker.Clear();
        return (context, repository);
    }

    [Fact]
    public async Task GetByIdAsync_returns_the_entity_or_null()
    {
        var (context, repository) = await SeedAsync();
        using var _ = context;
        var existing = (await repository.ListAsync(new QuerySpecification<TestItem>())).First();

        Assert.NotNull(await repository.GetByIdAsync(existing.Id));
        Assert.Null(await repository.GetByIdAsync(Guid.NewGuid()));
    }

    [Fact]
    public async Task ListAsync_applies_criteria_ordering_and_paging()
    {
        var (context, repository) = await SeedAsync();
        using var _ = context;
        var spec = new QuerySpecification<TestItem>(x => x.Code.StartsWith("P-"));
        spec.AddOrderBy(x => x.Name);
        spec.ApplyPaging(skip: 1, take: 2);

        var items = await repository.ListAsync(spec);

        Assert.Equal(2, items.Count);
        Assert.Equal(new[] { "Musk", "Oud" }, items.Select(x => x.Name).ToArray());
    }

    [Fact]
    public async Task CountAsync_ignores_paging()
    {
        var (context, repository) = await SeedAsync();
        using var _ = context;
        var spec = new QuerySpecification<TestItem>(x => x.Code.StartsWith("P-"));
        spec.ApplyPaging(skip: 0, take: 1);

        Assert.Equal(4, await repository.CountAsync(spec));
    }

    [Fact]
    public async Task Delete_soft_deletes_through_the_repository()
    {
        var (context, repository) = await SeedAsync();
        using var _ = context;
        var target = (await repository.ListAsync(new QuerySpecification<TestItem>(x => x.Name == "Rose"))).Single();

        repository.Delete(target);
        await context.SaveChangesAsync();

        Assert.Null(await repository.GetByIdAsync(target.Id));
        Assert.Equal(4, await repository.CountAsync(new QuerySpecification<TestItem>()));
    }
}
