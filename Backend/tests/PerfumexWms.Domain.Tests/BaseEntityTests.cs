using PerfumexWms.Domain.Common;
using Xunit;

namespace PerfumexWms.Domain.Tests;

public class BaseEntityTests
{
    private sealed class SampleEntity : BaseEntity;

    [Fact]
    public void New_entity_has_an_identifier_and_is_not_deleted()
    {
        var entity = new SampleEntity();

        Assert.NotEqual(Guid.Empty, entity.Id);
        Assert.False(entity.IsDeleted);
    }

    [Fact]
    public void Each_new_entity_gets_its_own_identifier()
    {
        Assert.NotEqual(new SampleEntity().Id, new SampleEntity().Id);
    }

    [Fact]
    public void MarkDeleted_soft_deletes_the_entity()
    {
        var entity = new SampleEntity();

        entity.MarkDeleted();

        Assert.True(entity.IsDeleted);
    }
}
