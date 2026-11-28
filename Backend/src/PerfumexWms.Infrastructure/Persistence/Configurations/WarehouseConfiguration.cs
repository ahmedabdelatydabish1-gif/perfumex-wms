using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PerfumexWms.Domain.Warehouses;

namespace PerfumexWms.Infrastructure.Persistence.Configurations;

public sealed class WarehouseConfiguration : IEntityTypeConfiguration<Warehouse>
{
    public void Configure(EntityTypeBuilder<Warehouse> builder)
    {
        builder.ToTable("Warehouses");
        builder.HasKey(warehouse => warehouse.Id);
        builder.Property(warehouse => warehouse.Code).HasMaxLength(50).IsRequired();
        builder.Property(warehouse => warehouse.Name).HasMaxLength(200).IsRequired();
        builder.Property(warehouse => warehouse.Type).HasMaxLength(50).IsRequired();
        builder.Property(warehouse => warehouse.Address).HasMaxLength(1000);
        builder.Property(warehouse => warehouse.Capacity).HasPrecision(18, 3);
        builder.Property(warehouse => warehouse.IsActive).HasDefaultValue(true);
        builder.HasAlternateKey(warehouse => new { warehouse.CompanyId, warehouse.Id });
        builder.HasIndex(warehouse => new { warehouse.CompanyId, warehouse.Code }).IsUnique();
        builder.HasOne(warehouse => warehouse.Company).WithMany(company => company.Warehouses)
            .HasForeignKey(warehouse => warehouse.CompanyId).OnDelete(DeleteBehavior.Restrict);
        builder.HasOne(warehouse => warehouse.Branch).WithMany(branch => branch.Warehouses)
            .HasPrincipalKey(branch => new { branch.CompanyId, branch.Id })
            .HasForeignKey(warehouse => new { warehouse.CompanyId, warehouse.BranchId })
            .OnDelete(DeleteBehavior.Restrict);
        builder.HasOne(warehouse => warehouse.Manager).WithMany()
            .HasForeignKey(warehouse => warehouse.ManagerUserId).OnDelete(DeleteBehavior.Restrict);
    }
}


public sealed class ZoneConfiguration : IEntityTypeConfiguration<Zone>
{
    public void Configure(EntityTypeBuilder<Zone> b)
    {
        b.ToTable("Zones");
        b.HasKey(x => x.Id);
        b.Property(x => x.Code).HasMaxLength(50).IsRequired();
        b.Property(x => x.Name).HasMaxLength(200).IsRequired();
        b.Property(x => x.Type).HasMaxLength(50).IsRequired();
        b.Property(x => x.TemperatureZone).HasMaxLength(50);
        b.Property(x => x.Description).HasMaxLength(500);
        b.HasIndex(x => new { x.WarehouseId, x.Code }).IsUnique();
        b.HasOne(x => x.Warehouse).WithMany().HasForeignKey(x => x.WarehouseId).OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class AisleConfiguration : IEntityTypeConfiguration<Aisle>
{
    public void Configure(EntityTypeBuilder<Aisle> b)
    {
        b.ToTable("Aisles");
        b.HasKey(x => x.Id);
        b.Property(x => x.Code).HasMaxLength(50).IsRequired();
        b.Property(x => x.Name).HasMaxLength(200).IsRequired();
        b.Property(x => x.Direction).HasMaxLength(30).IsRequired();
        b.HasIndex(x => new { x.ZoneId, x.Code }).IsUnique();
        b.HasOne(x => x.Zone).WithMany(x => x.Aisles).HasForeignKey(x => x.ZoneId).OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class RackConfiguration : IEntityTypeConfiguration<Rack>
{
    public void Configure(EntityTypeBuilder<Rack> b)
    {
        b.ToTable("Racks");
        b.HasKey(x => x.Id);
        b.Property(x => x.Code).HasMaxLength(50).IsRequired();
        b.Property(x => x.Name).HasMaxLength(200).IsRequired();
        b.Property(x => x.MaxWeight).HasPrecision(18, 3);
        b.HasIndex(x => new { x.AisleId, x.Code }).IsUnique();
        b.HasOne(x => x.Aisle).WithMany(x => x.Racks).HasForeignKey(x => x.AisleId).OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class ShelfConfiguration : IEntityTypeConfiguration<Shelf>
{
    public void Configure(EntityTypeBuilder<Shelf> b)
    {
        b.ToTable("Shelves");
        b.HasKey(x => x.Id);
        b.Property(x => x.Code).HasMaxLength(50).IsRequired();
        b.Property(x => x.MaxWeight).HasPrecision(18, 3);
        b.HasIndex(x => new { x.RackId, x.Code }).IsUnique();
        b.HasOne(x => x.Rack).WithMany(x => x.Shelves).HasForeignKey(x => x.RackId).OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class BinConfiguration : IEntityTypeConfiguration<Bin>
{
    public void Configure(EntityTypeBuilder<Bin> b)
    {
        b.ToTable("Bins");
        b.HasKey(x => x.Id);
        b.Property(x => x.Code).HasMaxLength(50).IsRequired();
        b.Property(x => x.MaxWeight).HasPrecision(18, 3);
        b.HasIndex(x => new { x.ShelfId, x.Code }).IsUnique();
        b.HasOne(x => x.Shelf).WithMany(x => x.Bins).HasForeignKey(x => x.ShelfId).OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class LocationConfiguration : IEntityTypeConfiguration<Location>
{
    public void Configure(EntityTypeBuilder<Location> b)
    {
        b.ToTable("Locations");
        b.HasKey(x => x.Id);
        b.Property(x => x.Code).HasMaxLength(100).IsRequired();
        b.Property(x => x.Name).HasMaxLength(200).IsRequired();
        b.Property(x => x.Barcode).HasMaxLength(120).IsRequired();
        b.Property(x => x.StorageType).HasMaxLength(50).IsRequired();
        b.Property(x => x.HazardClass).HasMaxLength(50);
        b.Property(x => x.Status).HasMaxLength(30).IsRequired();
        b.Property(x => x.Capacity).HasPrecision(18, 3);
        b.Property(x => x.MaxWeight).HasPrecision(18, 3);
        b.Property(x => x.UsedCapacity).HasPrecision(18, 3);
        b.Property(x => x.UsedWeight).HasPrecision(18, 3);
        b.Property(x => x.MinTemperature).HasPrecision(8, 2);
        b.Property(x => x.MaxTemperature).HasPrecision(8, 2);
        b.Property(x => x.MinHumidity).HasPrecision(8, 2);
        b.Property(x => x.MaxHumidity).HasPrecision(8, 2);
        b.HasIndex(x => new { x.WarehouseId, x.Code }).IsUnique();
        b.HasIndex(x => x.Barcode).IsUnique();
        b.HasOne(x => x.Warehouse).WithMany(x => x.Locations).HasForeignKey(x => x.WarehouseId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne(x => x.Zone).WithMany(x => x.Locations).HasForeignKey(x => x.ZoneId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne(x => x.Aisle).WithMany(x => x.Locations).HasForeignKey(x => x.AisleId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne(x => x.Rack).WithMany(x => x.Locations).HasForeignKey(x => x.RackId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne(x => x.Shelf).WithMany(x => x.Locations).HasForeignKey(x => x.ShelfId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne(x => x.Bin).WithMany(x => x.Locations).HasForeignKey(x => x.BinId).OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class LocationBarcodeConfiguration : IEntityTypeConfiguration<LocationBarcode>
{
    public void Configure(EntityTypeBuilder<LocationBarcode> b)
    {
        b.ToTable("LocationBarcodes");
        b.HasKey(x => x.Id);
        b.Property(x => x.Value).HasMaxLength(120).IsRequired();
        b.Property(x => x.Source).HasMaxLength(30).IsRequired();
        b.HasIndex(x => x.Value).IsUnique();
        b.HasOne(x => x.Location).WithMany(x => x.Barcodes).HasForeignKey(x => x.LocationId).OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class LocationCapacityRuleConfiguration : IEntityTypeConfiguration<LocationCapacityRule>
{
    public void Configure(EntityTypeBuilder<LocationCapacityRule> b)
    {
        b.ToTable("LocationCapacityRules");
        b.HasKey(x => x.Id);
        b.Property(x => x.Capacity).HasPrecision(18, 3);
        b.Property(x => x.MaxWeight).HasPrecision(18, 3);
        b.Property(x => x.AlertThresholdPercent).HasPrecision(5, 2);
        b.HasOne(x => x.Location).WithMany(x => x.CapacityRules).HasForeignKey(x => x.LocationId).OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class StorageRuleConfiguration : IEntityTypeConfiguration<StorageRule>
{
    public void Configure(EntityTypeBuilder<StorageRule> b)
    {
        b.ToTable("StorageRules");
        b.HasKey(x => x.Id);
        b.Property(x => x.Code).HasMaxLength(50).IsRequired();
        b.Property(x => x.Name).HasMaxLength(200).IsRequired();
        b.Property(x => x.StorageType).HasMaxLength(50).IsRequired();
        b.Property(x => x.HazardClass).HasMaxLength(50);
        b.HasIndex(x => x.Code).IsUnique();
    }
}

public sealed class StorageCompatibilityRuleConfiguration : IEntityTypeConfiguration<StorageCompatibilityRule>
{
    public void Configure(EntityTypeBuilder<StorageCompatibilityRule> b)
    {
        b.ToTable("StorageCompatibilityRules");
        b.HasKey(x => x.Id);
        b.Property(x => x.CategoryId).HasMaxLength(100).IsRequired();
        b.Property(x => x.StorageType).HasMaxLength(50).IsRequired();
        b.Property(x => x.HazardClass).HasMaxLength(50);
        b.Property(x => x.Reason).HasMaxLength(500);
        b.HasIndex(x => new { x.CategoryId, x.StorageType, x.HazardClass }).IsUnique();
    }
}

public sealed class StorageCompatibilityExceptionConfiguration : IEntityTypeConfiguration<StorageCompatibilityException>
{
    public void Configure(EntityTypeBuilder<StorageCompatibilityException> b)
    {
        b.ToTable("StorageCompatibilityExceptions");
        b.HasKey(x => x.Id);
        b.Property(x => x.Operation).HasMaxLength(50).IsRequired();
        b.Property(x => x.Reason).HasMaxLength(1000).IsRequired();
        b.Property(x => x.Actor).HasMaxLength(100);
        b.HasIndex(x => new { x.LocationId, x.OccurredAt });
    }
}

public sealed class RestrictedLocationConfiguration : IEntityTypeConfiguration<RestrictedLocation>
{
    public void Configure(EntityTypeBuilder<RestrictedLocation> b)
    {
        b.ToTable("RestrictedLocations");
        b.HasKey(x => x.Id);
        b.Property(x => x.SecurityLevel).HasMaxLength(50).IsRequired();
        b.Property(x => x.AllowedRoles).HasMaxLength(2000);
        b.Property(x => x.AllowedUsers).HasMaxLength(2000);
        b.HasOne(x => x.Location).WithMany(x => x.Restrictions).HasForeignKey(x => x.LocationId).OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class LocationAccessLogConfiguration : IEntityTypeConfiguration<LocationAccessLog>
{
    public void Configure(EntityTypeBuilder<LocationAccessLog> b)
    {
        b.ToTable("LocationAccessLogs");
        b.HasKey(x => x.Id);
        b.Property(x => x.UserId).HasMaxLength(100).IsRequired();
        b.Property(x => x.Operation).HasMaxLength(50).IsRequired();
        b.Property(x => x.Reason).HasMaxLength(500);
        b.HasIndex(x => new { x.LocationId, x.OccurredAt });
    }
}

public sealed class EnvironmentalReadingConfiguration : IEntityTypeConfiguration<EnvironmentalReading>
{
    public void Configure(EntityTypeBuilder<EnvironmentalReading> b)
    {
        b.ToTable("EnvironmentalReadings");
        b.HasKey(x => x.Id);
        b.Property(x => x.ReadingType).HasMaxLength(30).IsRequired();
        b.Property(x => x.Source).HasMaxLength(50).IsRequired();
        b.Property(x => x.Value).HasPrecision(10, 3);
        b.Property(x => x.MinThreshold).HasPrecision(10, 3);
        b.Property(x => x.MaxThreshold).HasPrecision(10, 3);
        b.Property(x => x.CorrectiveAction).HasMaxLength(1000);
        b.HasIndex(x => new { x.LocationId, x.RecordedAt });
    }
}

public sealed class WarehouseMapLayoutConfiguration : IEntityTypeConfiguration<WarehouseMapLayout>
{
    public void Configure(EntityTypeBuilder<WarehouseMapLayout> b)
    {
        b.ToTable("WarehouseMapLayouts");
        b.HasKey(x => x.Id);
        b.Property(x => x.Name).HasMaxLength(200).IsRequired();
        b.Property(x => x.LayoutJson).HasColumnType("nvarchar(max)").IsRequired();
        b.HasOne(x => x.Warehouse).WithMany().HasForeignKey(x => x.WarehouseId).OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class LocationOccupancySnapshotConfiguration : IEntityTypeConfiguration<LocationOccupancySnapshot>
{
    public void Configure(EntityTypeBuilder<LocationOccupancySnapshot> b)
    {
        b.ToTable("LocationOccupancySnapshots");
        b.HasKey(x => x.Id);
        b.Property(x => x.UsedCapacity).HasPrecision(18, 3);
        b.Property(x => x.Capacity).HasPrecision(18, 3);
        b.Property(x => x.UsedWeight).HasPrecision(18, 3);
        b.Property(x => x.Status).HasMaxLength(30).IsRequired();
        b.HasIndex(x => new { x.LocationId, x.CapturedAt });
    }
}

public sealed class WarehouseEquipmentConfiguration : IEntityTypeConfiguration<WarehouseEquipment>
{
    public void Configure(EntityTypeBuilder<WarehouseEquipment> b)
    {
        b.ToTable("Equipment");
        b.HasKey(x => x.Id);
        b.Property(x => x.Code).HasMaxLength(50).IsRequired();
        b.Property(x => x.Name).HasMaxLength(200).IsRequired();
        b.Property(x => x.Type).HasMaxLength(50).IsRequired();
        b.Property(x => x.Status).HasMaxLength(30).IsRequired();
        b.HasIndex(x => new { x.WarehouseId, x.Code }).IsUnique();
        b.HasOne(x => x.Warehouse).WithMany().HasForeignKey(x => x.WarehouseId).OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class EquipmentMaintenanceRecordConfiguration : IEntityTypeConfiguration<EquipmentMaintenanceRecord>
{
    public void Configure(EntityTypeBuilder<EquipmentMaintenanceRecord> b)
    {
        b.ToTable("EquipmentMaintenanceRecords");
        b.HasKey(x => x.Id);
        b.Property(x => x.RecordType).HasMaxLength(50).IsRequired();
        b.Property(x => x.Description).HasMaxLength(2000).IsRequired();
        b.HasOne(x => x.Equipment).WithMany(x => x.MaintenanceRecords).HasForeignKey(x => x.EquipmentId).OnDelete(DeleteBehavior.Restrict);
    }
}
