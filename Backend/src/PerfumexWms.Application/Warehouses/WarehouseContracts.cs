using System;
using System.Collections.Generic;

namespace PerfumexWms.Application.Warehouses;

// Hierarchy DTOs
public sealed record ZoneDto(Guid Id, Guid WarehouseId, string Code, string Name, string Type, string? TemperatureZone, string? Description, bool IsActive);
public sealed record ZoneRequest(Guid WarehouseId, string Code, string Name, string Type, string? TemperatureZone, string? Description, bool IsActive = true);

public sealed record AisleDto(Guid Id, Guid ZoneId, string Code, string Name, string Direction, bool IsActive);
public sealed record AisleRequest(Guid ZoneId, string Code, string Name, string Direction = "Bidirectional", bool IsActive = true);

public sealed record RackDto(Guid Id, Guid AisleId, string Code, string Name, decimal? MaxWeight, bool IsActive);
public sealed record RackRequest(Guid AisleId, string Code, string Name, decimal? MaxWeight, bool IsActive = true);

public sealed record ShelfDto(Guid Id, Guid RackId, string Code, int LevelNumber, decimal? MaxWeight, bool IsActive);
public sealed record ShelfRequest(Guid RackId, string Code, int LevelNumber, decimal? MaxWeight, bool IsActive = true);

public sealed record BinDto(Guid Id, Guid ShelfId, string Code, int Position, decimal? MaxWeight, bool IsActive);
public sealed record BinRequest(Guid ShelfId, string Code, int Position, decimal? MaxWeight, bool IsActive = true);

// Location DTOs
public sealed record LocationDto(
    Guid Id,
    Guid WarehouseId,
    string WarehouseName,
    Guid? ZoneId,
    string? ZoneName,
    Guid? AisleId,
    string? AisleCode,
    Guid? RackId,
    string? RackCode,
    Guid? ShelfId,
    string? ShelfCode,
    Guid? BinId,
    string? BinCode,
    string Code,
    string Name,
    string Barcode,
    string StorageType,
    decimal? Capacity,
    decimal? MaxWeight,
    decimal UsedCapacity,
    decimal UsedWeight,
    decimal OccupancyPercent,
    decimal? MinTemperature,
    decimal? MaxTemperature,
    decimal? MinHumidity,
    decimal? MaxHumidity,
    string? HazardClass,
    bool RequiresLightProtection,
    string Status,
    bool IsActive
);

public sealed record CreateLocationRequest(
    Guid WarehouseId,
    Guid? ZoneId,
    Guid? AisleId,
    Guid? RackId,
    Guid? ShelfId,
    Guid? BinId,
    string Code,
    string Name,
    string StorageType,
    decimal? Capacity,
    decimal? MaxWeight,
    decimal? MinTemperature,
    decimal? MaxTemperature,
    decimal? MinHumidity,
    decimal? MaxHumidity,
    string? HazardClass,
    bool RequiresLightProtection,
    bool IsActive = true
);

public sealed record UpdateLocationRequest(
    string Name,
    string StorageType,
    decimal? Capacity,
    decimal? MaxWeight,
    decimal? MinTemperature,
    decimal? MaxTemperature,
    decimal? MinHumidity,
    decimal? MaxHumidity,
    string? HazardClass,
    bool RequiresLightProtection,
    string Status,
    bool IsActive
);

// Bulk Generator
public sealed record BulkLocationGeneratorRequest(
    Guid WarehouseId,
    Guid ZoneId,
    string AislePrefix,
    int AisleStart,
    int AisleEnd,
    int RacksPerAisle,
    int ShelvesPerRack,
    int BinsPerShelf,
    string StorageType,
    decimal DefaultCapacity,
    decimal DefaultMaxWeight
);

public sealed record BulkLocationPreviewItem(
    string Code,
    string Barcode,
    string AisleCode,
    string RackCode,
    string ShelfCode,
    string BinCode,
    string StorageType,
    decimal Capacity,
    decimal MaxWeight
);

// Capacity Management
public sealed record LocationCapacityStatusDto(
    Guid LocationId,
    string LocationCode,
    string WarehouseName,
    string ZoneName,
    decimal Capacity,
    decimal UsedCapacity,
    decimal AvailableCapacity,
    decimal OccupancyPercent,
    decimal MaxWeight,
    decimal UsedWeight,
    string Status,
    bool IsOverCapacity,
    bool IsAlertTriggered
);

// Storage Compatibility
public sealed record StorageCompatibilityRuleDto(
    Guid Id,
    string CategoryId,
    string StorageType,
    bool IsCompatible,
    string? HazardClass,
    string? Reason,
    bool IsActive
);

public sealed record StorageCompatibilityRuleRequest(
    string CategoryId,
    string StorageType,
    bool IsCompatible,
    string? HazardClass,
    string? Reason
);

public sealed record ValidateStorageRequest(
    Guid LocationId,
    string CategoryId,
    string? HazardClass,
    decimal? RequiredTemp,
    decimal? RequiredHumidity,
    bool LightSensitive,
    decimal Quantity,
    decimal Weight,
    string Operation // Putaway, Relocation, Picking
);

public sealed record StorageValidationResult(
    bool IsAllowed,
    string? RejectionReason,
    List<string> Warnings
);

// Restricted Location
public sealed record RestrictedLocationDto(
    Guid Id,
    Guid LocationId,
    string LocationCode,
    string SecurityLevel,
    List<string> AllowedRoles,
    List<string> AllowedUsers,
    bool ApprovalRequired,
    bool IsActive
);

public sealed record RestrictedLocationRequest(
    Guid LocationId,
    string SecurityLevel,
    List<string> AllowedRoles,
    List<string> AllowedUsers,
    bool ApprovalRequired
);

public sealed record CheckLocationAccessRequest(
    Guid LocationId,
    string UserId,
    List<string> UserRoles,
    string Operation
);

public sealed record LocationAccessCheckResult(
    bool IsGranted,
    string? Reason
);

// Environmental Monitoring
public sealed record EnvironmentalReadingDto(
    Guid Id,
    Guid LocationId,
    string LocationCode,
    string ReadingType,
    decimal Value,
    string Source,
    decimal? MinThreshold,
    decimal? MaxThreshold,
    DateTime RecordedAt,
    bool IsAlert,
    string? CorrectiveAction
);

public sealed record RecordEnvironmentalReadingRequest(
    Guid LocationId,
    string ReadingType, // Temperature, Humidity
    decimal Value,
    string Source = "Sensor",
    decimal? MinThreshold = null,
    decimal? MaxThreshold = null
);

public sealed record RecordCorrectiveActionRequest(
    Guid ReadingId,
    string CorrectiveAction
);

// Warehouse Map
public sealed record WarehouseMapNode(
    Guid LocationId,
    string Code,
    string Barcode,
    string StorageType,
    string Status,
    decimal OccupancyPercent,
    decimal UsedCapacity,
    decimal Capacity,
    int ActiveTasksCount,
    DateTime LastUpdated,
    int X,
    int Y
);

public sealed record ZoneMapDto(
    Guid ZoneId,
    string ZoneCode,
    string ZoneName,
    string Type,
    List<WarehouseMapNode> Locations
);

// Equipment & Maintenance
public sealed record EquipmentDto(
    Guid Id,
    Guid WarehouseId,
    string WarehouseName,
    string Code,
    string Name,
    string Type,
    string Status,
    DateTime? NextMaintenanceAt,
    List<EquipmentMaintenanceRecordDto> MaintenanceHistory
);

public sealed record EquipmentMaintenanceRecordDto(
    Guid Id,
    Guid EquipmentId,
    string RecordType,
    string Description,
    DateTime PerformedAt,
    DateTime? NextMaintenanceAt
);

public sealed record CreateEquipmentRequest(
    Guid WarehouseId,
    string Code,
    string Name,
    string Type,
    DateTime? NextMaintenanceAt
);

public sealed record LogEquipmentFaultRequest(
    Guid EquipmentId,
    string Description
);
