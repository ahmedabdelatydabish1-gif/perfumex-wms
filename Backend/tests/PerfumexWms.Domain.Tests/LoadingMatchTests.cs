using PerfumexWms.Domain.Outbound;
using Xunit;

namespace PerfumexWms.Domain.Tests;

/// <summary>tasks20 T142 (F47): a truck leaves only after the full match; a package counts once.</summary>
public sealed class LoadingMatchTests
{
    [Fact]
    public void Only_a_closed_session_with_every_package_once_is_a_full_match()
    {
        var session = new LoadingSession("LOD-1", Guid.NewGuid(), "DXB-T-1", 3);
        Assert.True(session.Load("PKG-1"));
        Assert.False(session.Load("pkg-1")); // the same package again
        Assert.True(session.Load("PKG-2"));
        session.Close();
        Assert.Equal("Discrepancy", session.Status);
        Assert.False(session.FullyMatched);

        var full = new LoadingSession("LOD-2", Guid.NewGuid(), "DXB-T-1", 2);
        full.Load("PKG-1");
        full.Load("PKG-2");
        Assert.False(full.FullyMatched); // not closed yet
        full.Close();
        Assert.True(full.FullyMatched);
    }
}
