using PerfumexWms.Domain.Plans;

namespace PerfumexWms.Domain.Tests.Plans;

/// <summary>tasks20 T179-T185: the deterministic planners and the backend re-checks.</summary>
public sealed class PlannerTests
{
    private static PlanUnit Unit(string sku, decimal qty, decimal kg, bool fragile = false, bool flammable = false, decimal size = 10) =>
        new(sku, Guid.NewGuid(), sku, qty, size, size, size, kg, fragile, flammable);

    [Fact]
    public void A_plan_with_violations_cannot_be_accepted()
    {
        var plan = new AiPlan(null, PlanKinds.Carton, "SalesOrder", Guid.NewGuid(), "{}", "{}", "[{\"code\":\"x\"}]", 1, null, "u1");
        Assert.Throws<InvalidOperationException>(() => plan.Accept("u2"));
        Assert.Equal("Proposed", plan.Status);
    }

    [Fact]
    public void A_plan_without_violations_is_accepted_by_the_person()
    {
        var plan = new AiPlan(null, PlanKinds.Carton, "SalesOrder", Guid.NewGuid(), "{}", "{}", "[]", 0, null, "u1");
        plan.Accept("u2");
        Assert.Equal("Accepted", plan.Status);
        Assert.Equal("u2", plan.AcceptedByUserId);
    }

    [Fact]
    public void Carton_choice_takes_the_smallest_that_fits_and_needs_padding_for_fragile()
    {
        var small = new CartonOption(Guid.NewGuid(), "S", 20, 20, 20, 10, 0.2m, "None");
        var smallPadded = new CartonOption(Guid.NewGuid(), "SP", 22, 22, 22, 10, 0.3m, "Foam");
        var units = new[] { Unit("A", 4, 0.5m, fragile: true) }; // 4000 cm3
        var plan = CartonPlanner.Choose(units, [small, smallPadded]);
        Assert.Equal("SP", plan.CartonCode);
        Assert.Empty(CartonPlanner.Check(plan, units, smallPadded));
        Assert.Contains(CartonPlanner.Check(plan, units, small), v => v.Code == "fragile_without_padding");
    }

    [Fact]
    public void Pallet_puts_heavy_below_and_flammable_on_its_own_pallet()
    {
        var spec = new PalletSpec(10, 10, 100, 500); // one carton per layer
        var units = new[] { Unit("LIGHT", 1, 1), Unit("HEAVY", 1, 9), Unit("FLAM", 1, 2, flammable: true) };
        var placements = PalletPlanner.Build(units, spec);
        Assert.Empty(PalletPlanner.Check(placements, spec));
        var heavy = placements.Single(p => p.Sku == "HEAVY");
        var light = placements.Single(p => p.Sku == "LIGHT");
        Assert.True(heavy.Layer < light.Layer);
        Assert.NotEqual(heavy.Pallet, placements.Single(p => p.Sku == "FLAM").Pallet);
    }

    [Fact]
    public void Stacking_check_catches_fragile_under_load()
    {
        var spec = new PalletSpec(100, 100, 200, 500);
        var bad = new[]
        {
            new PalletPlacement(1, 0, "a", "GLASS", 5, 10, true, false),
            new PalletPlacement(1, 1, "b", "BOX", 4, 10, false, false),
        };
        Assert.Contains(PalletPlanner.Check(bad, spec), v => v.Code == "fragile_under_load");
    }

    [Fact]
    public void Load_plan_respects_the_flammable_limit_and_loads_the_last_stop_first()
    {
        var vehicle = new VehicleSpec(Guid.NewGuid(), "VAN", 1000, 4, 100);
        var stops = new[]
        {
            new LoadStop(Guid.NewGuid(), "S1", 1, 100, 1, 80),
            new LoadStop(Guid.NewGuid(), "S2", 2, 100, 1, 80),
            new LoadStop(Guid.NewGuid(), "S3", 3, 100, 1, 0),
        };
        var plan = LoadPlanner.Plan(stops, vehicle);
        Assert.Empty(LoadPlanner.Check(plan, stops, vehicle));
        Assert.Equal(2, plan.Select(p => p.Vehicle).Distinct().Count());
        var second = plan.Where(p => p.Vehicle == 2).OrderBy(p => p.LoadSequence).ToList();
        Assert.Equal("S3", second[0].Reference);
    }

    [Fact]
    public void Slotting_moves_the_most_picked_item_nearest_and_reduces_walking()
    {
        var near = new SlotLocation(Guid.NewGuid(), "A-01", 1, null, false);
        var far = new SlotLocation(Guid.NewGuid(), "A-09", 9, null, false);
        var fast = new SlotItem(Guid.NewGuid(), "FAST", 50, far.LocationId, 1, false);
        var slow = new SlotItem(Guid.NewGuid(), "SLOW", 2, near.LocationId, 1, false);
        var moves = SlottingPlanner.Propose([fast, slow], [near, far]);
        Assert.Equal(near.LocationId, moves.Single(m => m.Sku == "FAST").ToLocationId);
        var distance = new Dictionary<Guid, int> { [near.LocationId] = 1, [far.LocationId] = 9 };
        var before = SlottingPlanner.Walking([fast, slow], distance, new Dictionary<Guid, Guid?> { [fast.ItemId] = far.LocationId, [slow.ItemId] = near.LocationId });
        var after = SlottingPlanner.Walking([fast, slow], distance, moves.ToDictionary(m => m.ItemId, m => (Guid?)m.ToLocationId));
        Assert.True(after < before);
        Assert.Empty(SlottingPlanner.Check(moves, [fast, slow], [near, far]));
    }

    [Fact]
    public void Pick_plan_splits_pallets_cartons_and_units_and_covers_the_quantity()
    {
        var line = new PickLine(Guid.NewGuid(), Guid.NewGuid(), "EDP-100", 130, 12, 120, Guid.NewGuid(), "A-01-01");
        var steps = PickPlanner.Plan([line]);
        Assert.Equal(["Pallet", "Unit"], steps.Select(s => s.PickUnit));
        Assert.Empty(PickPlanner.Check(steps, [line]));
    }
}
