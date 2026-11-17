using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Warehouses;
using PerfumexWms.Domain.Warehouses;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Warehouses;

public interface IStorageCompatibilityEngine
{
    Task<StorageValidationResult> ValidateStorageAsync(ValidateStorageRequest request, CancellationToken ct = default);
}

public sealed class StorageCompatibilityEngine(AppDbContext db, ICapacityService capacityService) : IStorageCompatibilityEngine
{
    public async Task<StorageValidationResult> ValidateStorageAsync(ValidateStorageRequest request, CancellationToken ct = default)
    {
        var warnings = new List<string>();
        var loc = await db.Locations.FirstOrDefaultAsync(l => l.Id == request.LocationId, ct);
        if (loc == null)
        {
            return new StorageValidationResult(false, "Target location does not exist.", warnings);
        }

        if (!loc.IsActive || loc.Status == "Blocked" || loc.Status == "Maintenance")
        {
            await LogExceptionAsync(loc.Id, request.Operation, $"Location status is '{loc.Status}' and inactive for operations.", ct);
            return new StorageValidationResult(false, $"Location is not operational (Status: {loc.Status}).", warnings);
        }

        // Capacity check
        var canFit = await capacityService.CanAccommodateAsync(loc.Id, request.Quantity, request.Weight, ct);
        if (!canFit)
        {
            var msg = "Location capacity or weight limit exceeded.";
            await LogExceptionAsync(loc.Id, request.Operation, msg, ct);
            return new StorageValidationResult(false, msg, warnings);
        }

        // Hazard compatibility check
        if (!string.IsNullOrWhiteSpace(request.HazardClass))
        {
            if (string.IsNullOrWhiteSpace(loc.HazardClass) || !string.Equals(loc.HazardClass, request.HazardClass, StringComparison.OrdinalIgnoreCase))
            {
                var msg = $"Hazard class mismatch. Location requires '{loc.HazardClass ?? "None"}' but product is '{request.HazardClass}'.";
                await LogExceptionAsync(loc.Id, request.Operation, msg, ct);
                return new StorageValidationResult(false, msg, warnings);
            }
        }

        // Temperature check
        if (request.RequiredTemp.HasValue)
        {
            if (loc.MinTemperature.HasValue && request.RequiredTemp.Value < loc.MinTemperature.Value)
            {
                var msg = $"Temperature violation: required {request.RequiredTemp.Value}°C is below location min {loc.MinTemperature.Value}°C.";
                await LogExceptionAsync(loc.Id, request.Operation, msg, ct);
                return new StorageValidationResult(false, msg, warnings);
            }
            if (loc.MaxTemperature.HasValue && request.RequiredTemp.Value > loc.MaxTemperature.Value)
            {
                var msg = $"Temperature violation: required {request.RequiredTemp.Value}°C exceeds location max {loc.MaxTemperature.Value}°C.";
                await LogExceptionAsync(loc.Id, request.Operation, msg, ct);
                return new StorageValidationResult(false, msg, warnings);
            }
        }

        // Humidity check
        if (request.RequiredHumidity.HasValue)
        {
            if (loc.MaxHumidity.HasValue && request.RequiredHumidity.Value > loc.MaxHumidity.Value)
            {
                var msg = $"Humidity violation: required {request.RequiredHumidity.Value}% exceeds location max {loc.MaxHumidity.Value}%.";
                await LogExceptionAsync(loc.Id, request.Operation, msg, ct);
                return new StorageValidationResult(false, msg, warnings);
            }
        }

        // Light sensitivity
        if (request.LightSensitive && !loc.RequiresLightProtection)
        {
            warnings.Add("Product is light-sensitive but target location is not designated light-protected.");
        }

        return new StorageValidationResult(true, null, warnings);
    }

    private async Task LogExceptionAsync(Guid locId, string operation, string reason, CancellationToken ct)
    {
        var ex = new StorageCompatibilityException(locId, null, operation, reason, "SystemEngine");
        db.StorageCompatibilityExceptions.Add(ex);
        await db.SaveChangesAsync(ct);
    }
}
