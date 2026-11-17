using System;
using PerfumexWms.Domain.Warehouses;
using Xunit;

namespace PerfumexWms.Domain.Tests;

public class WarehouseStructureTests
{
    [Fact]
    public void Location_Creation_GeneratesAutoBarcodeAndCalculatesOccupancy()
    {
        var whId = Guid.NewGuid();
        var loc = new Location(whId, "A-01-R01-L01-B01", "Bin 1", "Ambient", capacity: 100m, maxWeight: 500m);

        Assert.Equal("LOC-A-01-R01-L01-B01", loc.Barcode);
        Assert.Equal(0m, loc.OccupancyPercent);
        Assert.Equal("Available", loc.Status);

        loc.UpdateUsage(50m, 250m);
        Assert.Equal(50m, loc.OccupancyPercent);
        Assert.Equal("Occupied", loc.Status);

        loc.UpdateUsage(100m, 500m);
        Assert.Equal(100m, loc.OccupancyPercent);
        Assert.Equal("Full", loc.Status);
    }

    [Fact]
    public void Location_OverCapacity_ThrowsException()
    {
        var whId = Guid.NewGuid();
        var loc = new Location(whId, "LOC-CAP-01", "Cap Test", "Ambient", capacity: 50m, maxWeight: 200m);

        Assert.Throws<InvalidOperationException>(() => loc.UpdateUsage(55m, 100m));
        Assert.Throws<InvalidOperationException>(() => loc.UpdateUsage(40m, 250m));
    }

    [Fact]
    public void EnvironmentalReading_BreachesThreshold_FlagsAlert()
    {
        var locId = Guid.NewGuid();
        var normalReading = new EnvironmentalReading(locId, "Temperature", 18m, "Sensor", minThreshold: 15m, maxThreshold: 25m);
        Assert.False(normalReading.IsAlert);

        var alertReading = new EnvironmentalReading(locId, "Temperature", 28m, "Sensor", minThreshold: 15m, maxThreshold: 25m);
        Assert.True(alertReading.IsAlert);

        alertReading.SetCorrectiveAction("Lowered HVAC setpoint to 19°C");
        Assert.Equal("Lowered HVAC setpoint to 19°C", alertReading.CorrectiveAction);
    }

    [Fact]
    public void RestrictedLocation_AccessLog_RecordsAuthorizationAndDenials()
    {
        var locId = Guid.NewGuid();
        var restricted = new RestrictedLocation(locId, "HighSecurity", allowedRoles: "WarehouseManager,QCLead", allowedUsers: "user-admin-01");

        Assert.True(restricted.IsActive);
        Assert.Equal("HighSecurity", restricted.SecurityLevel);

        var allowedLog = new LocationAccessLog(locId, "user-admin-01", "Putaway", true, "Direct user authorization");
        Assert.True(allowedLog.WasAllowed);

        var deniedLog = new LocationAccessLog(locId, "picker-05", "Picking", false, "Role not permitted");
        Assert.False(deniedLog.WasAllowed);
        Assert.Equal("Role not permitted", deniedLog.Reason);
    }
}
