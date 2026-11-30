using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Tests.Support;
using PerfumexWms.Application.Vision;
using PerfumexWms.Domain.Outbound;
using PerfumexWms.Domain.Vision;
using PerfumexWms.Domain.Warehouses;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Services;

namespace PerfumexWms.Application.Tests.Vision;

/// <summary>tasks20 T163-T170: the backend rules on vision events, and that only svc-ai writes them.</summary>
public sealed class VisionServiceTests
{
    private sealed class User(string name) : ICurrentUser
    {
        public string UserId { get; } = Guid.NewGuid().ToString();
        public string? Username => name;
        public bool IsAuthenticated => true;
        public bool IsSystemContext => false;
    }

    private static async Task<(TestDbContext Db, Camera Dock, LoadingSession Session, Guid WarehouseId)> SeedAsync()
    {
        var options = new DbContextOptionsBuilder<PerfumexWms.Infrastructure.Persistence.AppDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        var db = new TestDbContext(options, new SystemCurrentUser());
        var wh = new Warehouse(Guid.NewGuid(), Guid.NewGuid(), "WH-1", "Main", "Distribution");
        var dock = new Camera(wh.Id, "DOCK-1", "Dock 1", "Dock", CameraSources.SampleClip, "dock.avi", null, null);
        var session = new LoadingSession("LOD-1", Guid.NewGuid(), "DXB 1", 3);
        db.AddRange(wh, dock, session);
        await db.SaveChangesAsync();
        return (db, dock, session, wh.Id);
    }

    private static VisionService Service(TestDbContext db, string user) =>
        new(db, new User(user), new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?> { ["Vision:EvidenceRoot"] = Path.Combine(Path.GetTempPath(), "perfumex-vision-tests") }).Build());

    private static IngestVisionEventRequest Event(int count, Guid? session, string? snapshot = null, bool blurred = true) =>
        new("DOCK-1", VisionEventTypes.PalletCount, "sample-clip", "dock.avi", count, 0.9m, "mog2-line-count", session, "PAL-1", snapshot, blurred);

    [Fact]
    public async Task A_count_different_from_the_packed_packages_is_a_mismatch_with_a_card()
    {
        var (db, _, session, _) = await SeedAsync();
        var ev = await Service(db, "svc-ai").IngestAsync(Event(2, session.Id));
        Assert.Equal(("Mismatch", 3), (ev.Outcome, ev.ExpectedCount!.Value));
        Assert.True(ev.NeedsResolution);
        Assert.NotNull(ev.CardId);
        Assert.Equal(AiAuthorityLevelsHumanOnly, (await db.AiCards.SingleAsync()).Level);
    }

    private const string AiAuthorityLevelsHumanOnly = "HumanOnly";

    [Fact]
    public async Task A_matching_count_needs_nothing()
    {
        var (db, _, session, _) = await SeedAsync();
        var ev = await Service(db, "svc-ai").IngestAsync(Event(3, session.Id));
        Assert.Equal("Matched", ev.Outcome);
        Assert.False(ev.NeedsResolution);
        Assert.Empty(db.AiCards);
    }

    [Fact]
    public async Task Only_the_ai_service_account_writes_events_even_an_admin_cannot()
    {
        var (db, _, session, _) = await SeedAsync();
        var error = await Assert.ThrowsAsync<AppException>(() => Service(db, "admin").IngestAsync(Event(2, session.Id)));
        Assert.Equal(403, error.StatusCode);
        Assert.Empty(db.VisionEvents);
    }

    [Fact]
    public async Task An_unblurred_snapshot_is_not_stored_but_the_event_is()
    {
        var (db, _, session, _) = await SeedAsync();
        var jpeg = Convert.ToBase64String([0xFF, 0xD8, 0xFF, 0xE0, 1, 2, 3]);
        var unblurred = await Service(db, "svc-ai").IngestAsync(Event(3, session.Id, jpeg, blurred: false));
        Assert.Null(unblurred.EvidenceKey);
        var blurred = await Service(db, "svc-ai").IngestAsync(Event(3, session.Id, jpeg, blurred: true));
        Assert.NotNull(blurred.EvidenceKey);
        Assert.NotNull(await Service(db, "admin").GetEvidenceAsync(blurred.EvidenceKey!));
    }

    [Fact]
    public async Task A_resolution_needs_a_reason_and_is_recorded()
    {
        var (db, _, session, _) = await SeedAsync();
        var ev = await Service(db, "svc-ai").IngestAsync(Event(2, session.Id));
        await Assert.ThrowsAsync<AppException>(() => Service(db, "supervisor").ResolveAsync(ev.Id, "ok"));
        var resolved = await Service(db, "supervisor").ResolveAsync(ev.Id, "recounted: 3 packages on 2 pallets");
        Assert.NotNull(resolved.ResolvedAt);
        Assert.False(resolved.NeedsResolution);
    }

    [Fact]
    public async Task People_in_a_restricted_area_without_an_open_task_raise_an_alert()
    {
        var (db, _, _, warehouseId) = await SeedAsync();
        var zone = Guid.NewGuid();
        db.Add(new Camera(warehouseId, "CAGE-1", "Cage", "Restricted", CameraSources.SampleClip, "cage.avi", zone, null));
        await db.SaveChangesAsync();
        var ev = await Service(db, "svc-ai").IngestAsync(new IngestVisionEventRequest("CAGE-1", VisionEventTypes.RestrictedPresence, "sample-clip", "cage.avi", 1, 0.8m, "hog-people", null, null, null, true));
        Assert.Equal("NoTaskOrPermit", ev.Outcome);
        Assert.NotNull(ev.CardId);

        var nobody = await Service(db, "svc-ai").IngestAsync(new IngestVisionEventRequest("CAGE-1", VisionEventTypes.RestrictedPresence, "sample-clip", "cage.avi", 0, 0.8m, "hog-people", null, null, null, true));
        Assert.Equal("Info", nobody.Outcome);
    }
}
