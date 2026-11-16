using PerfumexWms.Application.Tests.Support;
using PerfumexWms.Infrastructure.Persistence.Repositories;
using Xunit;

namespace PerfumexWms.Application.Tests.Persistence;

public class UnitOfWorkTests
{
    [Fact]
    public async Task SaveChangesAsync_commits_pending_repository_changes()
    {
        var options = TestDb.CreateOptions();
        using (var context = new TestDbContext(options, new FixedCurrentUser("ahmed")))
        {
            var repository = new Repository<TestItem>(context);
            var unitOfWork = new UnitOfWork(context);

            await repository.AddAsync(new TestItem { Code = "P-1", Name = "Oud" });
            var affected = await unitOfWork.SaveChangesAsync();

            Assert.Equal(1, affected);
        }

        using var verify = new TestDbContext(options, new FixedCurrentUser("ahmed"));
        Assert.Single(verify.TestItems);
    }
}
