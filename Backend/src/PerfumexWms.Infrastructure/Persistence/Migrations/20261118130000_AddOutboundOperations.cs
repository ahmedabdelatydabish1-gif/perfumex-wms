using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using PerfumexWms.Infrastructure.Persistence;

#nullable disable

namespace PerfumexWms.Infrastructure.Persistence.Migrations;

[DbContext(typeof(AppDbContext))]
[Migration("20261118130000_AddOutboundOperations")]
public partial class AddOutboundOperations : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql(@"
-- These core tables are prerequisites for the outbound foreign keys below.
-- Earlier migrations did not create them, so create them before outbound tables.
CREATE TABLE dbo.SalesOrders (
 Id uniqueidentifier NOT NULL PRIMARY KEY,
 CreatedAt datetime2 NOT NULL, CreatedBy nvarchar(100) NULL, UpdatedAt datetime2 NULL, UpdatedBy nvarchar(100) NULL,
 IsDeleted bit NOT NULL DEFAULT 0, RowVersion rowversion NOT NULL,
 OrderNumber nvarchar(64) NOT NULL, ExternalReference nvarchar(128) NULL, CustomerId uniqueidentifier NOT NULL,
 WarehouseId uniqueidentifier NOT NULL, OrderDate datetimeoffset NOT NULL, RequestedDeliveryDate datetimeoffset NULL,
 PromisedDeliveryDate datetimeoffset NULL, Status nvarchar(32) NOT NULL, Priority nvarchar(32) NOT NULL,
 BatchRequirement nvarchar(64) NOT NULL, RequiredBatchNumber nvarchar(128) NULL, MinRemainingShelfLifeDays int NOT NULL,
 ShippingInstructions nvarchar(1000) NULL, DeliveryAddress nvarchar(1000) NULL, Carrier nvarchar(128) NULL,
 TotalQuantity decimal(18,4) NOT NULL, AllocatedQuantity decimal(18,4) NOT NULL, PickedQuantity decimal(18,4) NOT NULL,
 ShippedQuantity decimal(18,4) NOT NULL, Notes nvarchar(2000) NULL, CancellationReason nvarchar(1000) NULL);
CREATE UNIQUE INDEX IX_SalesOrders_OrderNumber ON dbo.SalesOrders(OrderNumber);
CREATE INDEX IX_SalesOrders_ExternalReference ON dbo.SalesOrders(ExternalReference);
CREATE INDEX IX_SalesOrders_CustomerId ON dbo.SalesOrders(CustomerId);
CREATE INDEX IX_SalesOrders_WarehouseId ON dbo.SalesOrders(WarehouseId);
CREATE INDEX IX_SalesOrders_Status ON dbo.SalesOrders(Status);
CREATE INDEX IX_SalesOrders_OrderDate ON dbo.SalesOrders(OrderDate);

CREATE TABLE dbo.SalesOrderLines (
 Id uniqueidentifier NOT NULL PRIMARY KEY,
 CreatedAt datetime2 NOT NULL, CreatedBy nvarchar(100) NULL, UpdatedAt datetime2 NULL, UpdatedBy nvarchar(100) NULL,
 IsDeleted bit NOT NULL DEFAULT 0, RowVersion rowversion NOT NULL,
 SalesOrderId uniqueidentifier NOT NULL, LineNumber int NOT NULL, ItemId uniqueidentifier NOT NULL,
 ProductVariantId uniqueidentifier NULL, OrderedQuantity decimal(18,4) NOT NULL,
 AllocatedQuantity decimal(18,4) NOT NULL, PickedQuantity decimal(18,4) NOT NULL, ShippedQuantity decimal(18,4) NOT NULL,
 UomId uniqueidentifier NOT NULL, SpecificBatchNumber nvarchar(128) NULL, MinRemainingShelfLifeDays int NOT NULL,
 Notes nvarchar(1000) NULL, Status nvarchar(32) NOT NULL,
 CONSTRAINT FK_SalesOrderLines_SalesOrders FOREIGN KEY(SalesOrderId) REFERENCES dbo.SalesOrders(Id) ON DELETE CASCADE);
CREATE UNIQUE INDEX IX_SalesOrderLines_SalesOrderId_LineNumber ON dbo.SalesOrderLines(SalesOrderId, LineNumber);
CREATE INDEX IX_SalesOrderLines_ItemId ON dbo.SalesOrderLines(ItemId);
CREATE INDEX IX_SalesOrderLines_ProductVariantId ON dbo.SalesOrderLines(ProductVariantId);

CREATE TABLE dbo.StockBalances (
 Id uniqueidentifier NOT NULL PRIMARY KEY,
 CreatedAt datetime2 NOT NULL, CreatedBy nvarchar(100) NULL, UpdatedAt datetime2 NULL, UpdatedBy nvarchar(100) NULL,
 IsDeleted bit NOT NULL DEFAULT 0, RowVersion rowversion NOT NULL,
 WarehouseId uniqueidentifier NOT NULL, LocationId uniqueidentifier NOT NULL, ItemId uniqueidentifier NOT NULL,
 ProductVariantId uniqueidentifier NULL, BatchId uniqueidentifier NULL, SerialId uniqueidentifier NULL,
 StockStatusId uniqueidentifier NOT NULL, ProductConditionId uniqueidentifier NULL, UomId uniqueidentifier NOT NULL,
 Quantity decimal(18,4) NOT NULL, AllocatedQuantity decimal(18,4) NOT NULL DEFAULT 0);
CREATE INDEX IX_StockBalances_WarehouseId_ItemId ON dbo.StockBalances(WarehouseId, ItemId);
CREATE INDEX IX_StockBalances_LocationId ON dbo.StockBalances(LocationId);
CREATE UNIQUE INDEX IX_StockBalances_Grain ON dbo.StockBalances(WarehouseId, LocationId, ItemId, ProductVariantId, BatchId, SerialId, StockStatusId, ProductConditionId, UomId);

CREATE TABLE dbo.ReservationPolicies (
 Id uniqueidentifier NOT NULL PRIMARY KEY, Name nvarchar(100) NOT NULL, Priority int NOT NULL,
 ExpiryMinutes int NOT NULL, RequiresApprovalForCancellation bit NOT NULL DEFAULT 0,
 IsActive bit NOT NULL DEFAULT 1, CreatedAt datetime2 NOT NULL, CreatedBy nvarchar(100) NULL,
 UpdatedAt datetime2 NULL, UpdatedBy nvarchar(100) NULL, IsDeleted bit NOT NULL DEFAULT 0, RowVersion rowversion NOT NULL);
CREATE TABLE dbo.AllocationRules (
 Id uniqueidentifier NOT NULL PRIMARY KEY, Name nvarchar(100) NOT NULL, Strategy nvarchar(50) NOT NULL,
 Priority int NOT NULL, WarehouseId uniqueidentifier NULL, ZoneId uniqueidentifier NULL, LocationId uniqueidentifier NULL,
 BatchId uniqueidentifier NULL, SerialId uniqueidentifier NULL, IsActive bit NOT NULL DEFAULT 1,
 CreatedAt datetime2 NOT NULL, CreatedBy nvarchar(100) NULL, UpdatedAt datetime2 NULL, UpdatedBy nvarchar(100) NULL,
 IsDeleted bit NOT NULL DEFAULT 0, RowVersion rowversion NOT NULL);
CREATE TABLE dbo.Allocations (
 Id uniqueidentifier NOT NULL PRIMARY KEY, SalesOrderId uniqueidentifier NOT NULL, SalesOrderLineId uniqueidentifier NOT NULL,
 StockBalanceId uniqueidentifier NOT NULL, WarehouseId uniqueidentifier NOT NULL, LocationId uniqueidentifier NOT NULL,
 ItemId uniqueidentifier NOT NULL, VariantId uniqueidentifier NULL, BatchId uniqueidentifier NULL, SerialId uniqueidentifier NULL,
 AllocatedQuantity decimal(18,4) NOT NULL, Strategy nvarchar(50) NOT NULL, Status nvarchar(50) NOT NULL,
 CreatedAt datetime2 NOT NULL, CreatedBy nvarchar(100) NULL, UpdatedAt datetime2 NULL, UpdatedBy nvarchar(100) NULL,
 IsDeleted bit NOT NULL DEFAULT 0, RowVersion rowversion NOT NULL,
 CONSTRAINT FK_Allocations_SalesOrders FOREIGN KEY(SalesOrderId) REFERENCES dbo.SalesOrders(Id),
 CONSTRAINT FK_Allocations_SalesOrderLines FOREIGN KEY(SalesOrderLineId) REFERENCES dbo.SalesOrderLines(Id),
 CONSTRAINT FK_Allocations_StockBalances FOREIGN KEY(StockBalanceId) REFERENCES dbo.StockBalances(Id));
CREATE INDEX IX_Allocations_SalesOrderId_Status ON dbo.Allocations(SalesOrderId, Status);
CREATE INDEX IX_Allocations_StockBalanceId_Status ON dbo.Allocations(StockBalanceId, Status);
CREATE TABLE dbo.Reservations (
 Id uniqueidentifier NOT NULL PRIMARY KEY, AllocationId uniqueidentifier NOT NULL, ReservationNumber nvarchar(50) NOT NULL,
 Status nvarchar(50) NOT NULL, ExpiresAt datetime2 NULL, CancelReason nvarchar(500) NULL, CancelledAt datetime2 NULL,
 CreatedAt datetime2 NOT NULL, CreatedBy nvarchar(100) NULL, UpdatedAt datetime2 NULL, UpdatedBy nvarchar(100) NULL,
 IsDeleted bit NOT NULL DEFAULT 0, RowVersion rowversion NOT NULL,
 CONSTRAINT FK_Reservations_Allocations FOREIGN KEY(AllocationId) REFERENCES dbo.Allocations(Id));
CREATE UNIQUE INDEX IX_Reservations_ReservationNumber ON dbo.Reservations(ReservationNumber);
CREATE INDEX IX_Reservations_Status_ExpiresAt ON dbo.Reservations(Status, ExpiresAt);
CREATE TABLE dbo.Waves (
 Id uniqueidentifier NOT NULL PRIMARY KEY, WaveNumber nvarchar(50) NOT NULL, WarehouseId uniqueidentifier NOT NULL,
 PickingMethod int NOT NULL, Status nvarchar(50) NOT NULL, Priority int NOT NULL DEFAULT 0, AssignedTeam nvarchar(100) NULL,
 CreatedAt datetime2 NOT NULL, CreatedBy nvarchar(100) NULL, UpdatedAt datetime2 NULL, UpdatedBy nvarchar(100) NULL,
 IsDeleted bit NOT NULL DEFAULT 0, RowVersion rowversion NOT NULL);
CREATE UNIQUE INDEX IX_Waves_WaveNumber ON dbo.Waves(WaveNumber);
CREATE INDEX IX_Waves_WarehouseId_Status ON dbo.Waves(WarehouseId, Status);
CREATE TABLE dbo.WaveOrders (
 Id uniqueidentifier NOT NULL PRIMARY KEY, WaveId uniqueidentifier NOT NULL, SalesOrderId uniqueidentifier NOT NULL,
 Priority int NOT NULL DEFAULT 0, CreatedAt datetime2 NOT NULL, CreatedBy nvarchar(100) NULL,
 UpdatedAt datetime2 NULL, UpdatedBy nvarchar(100) NULL, IsDeleted bit NOT NULL DEFAULT 0, RowVersion rowversion NOT NULL,
 CONSTRAINT FK_WaveOrders_Waves FOREIGN KEY(WaveId) REFERENCES dbo.Waves(Id) ON DELETE CASCADE,
 CONSTRAINT FK_WaveOrders_SalesOrders FOREIGN KEY(SalesOrderId) REFERENCES dbo.SalesOrders(Id));
CREATE UNIQUE INDEX IX_WaveOrders_WaveId_SalesOrderId ON dbo.WaveOrders(WaveId, SalesOrderId);
CREATE TABLE dbo.PickingTasks (
 Id uniqueidentifier NOT NULL PRIMARY KEY, TaskNumber nvarchar(50) NOT NULL, WaveId uniqueidentifier NULL,
 SalesOrderId uniqueidentifier NOT NULL, WarehouseId uniqueidentifier NOT NULL, PickingMethod int NOT NULL,
 Status nvarchar(50) NOT NULL, AssignedTeam nvarchar(100) NULL, TotalRequestedQuantity decimal(18,4) NOT NULL DEFAULT 0,
 TotalPickedQuantity decimal(18,4) NOT NULL DEFAULT 0, CreatedAt datetime2 NOT NULL, CreatedBy nvarchar(100) NULL,
 UpdatedAt datetime2 NULL, UpdatedBy nvarchar(100) NULL, IsDeleted bit NOT NULL DEFAULT 0, RowVersion rowversion NOT NULL,
 CONSTRAINT FK_PickingTasks_Waves FOREIGN KEY(WaveId) REFERENCES dbo.Waves(Id),
 CONSTRAINT FK_PickingTasks_SalesOrders FOREIGN KEY(SalesOrderId) REFERENCES dbo.SalesOrders(Id));
CREATE UNIQUE INDEX IX_PickingTasks_TaskNumber ON dbo.PickingTasks(TaskNumber);
CREATE INDEX IX_PickingTasks_WarehouseId_Status ON dbo.PickingTasks(WarehouseId, Status);
CREATE TABLE dbo.PickingLines (
 Id uniqueidentifier NOT NULL PRIMARY KEY, PickingTaskId uniqueidentifier NOT NULL, AllocationId uniqueidentifier NOT NULL,
 StockBalanceId uniqueidentifier NOT NULL, ItemId uniqueidentifier NOT NULL, BatchId uniqueidentifier NULL, SerialId uniqueidentifier NULL,
 FromLocationId uniqueidentifier NOT NULL, SequenceNumber int NOT NULL, RequestedQuantity decimal(18,4) NOT NULL,
 PickedQuantity decimal(18,4) NOT NULL DEFAULT 0, Status nvarchar(50) NOT NULL, ToteBarcode nvarchar(100) NULL,
 CreatedAt datetime2 NOT NULL, CreatedBy nvarchar(100) NULL, UpdatedAt datetime2 NULL, UpdatedBy nvarchar(100) NULL,
 IsDeleted bit NOT NULL DEFAULT 0, RowVersion rowversion NOT NULL,
 CONSTRAINT FK_PickingLines_PickingTasks FOREIGN KEY(PickingTaskId) REFERENCES dbo.PickingTasks(Id) ON DELETE CASCADE,
 CONSTRAINT FK_PickingLines_Allocations FOREIGN KEY(AllocationId) REFERENCES dbo.Allocations(Id),
 CONSTRAINT FK_PickingLines_StockBalances FOREIGN KEY(StockBalanceId) REFERENCES dbo.StockBalances(Id));
CREATE INDEX IX_PickingLines_TaskId_SequenceNumber ON dbo.PickingLines(PickingTaskId, SequenceNumber);
CREATE TABLE dbo.PickPathRules (
 Id uniqueidentifier NOT NULL PRIMARY KEY, WarehouseId uniqueidentifier NOT NULL, ZoneSequence int NOT NULL DEFAULT 0,
 AisleSequence int NOT NULL DEFAULT 0, RackSequence int NOT NULL DEFAULT 0, BinSequence int NOT NULL DEFAULT 0,
 Direction nvarchar(20) NOT NULL DEFAULT N'Ascending', IsActive bit NOT NULL DEFAULT 1,
 CreatedAt datetime2 NOT NULL, CreatedBy nvarchar(100) NULL, UpdatedAt datetime2 NULL, UpdatedBy nvarchar(100) NULL,
 IsDeleted bit NOT NULL DEFAULT 0, RowVersion rowversion NOT NULL);
CREATE TABLE dbo.ShortPickRecords (
 Id uniqueidentifier NOT NULL PRIMARY KEY, PickingTaskId uniqueidentifier NOT NULL, PickingLineId uniqueidentifier NOT NULL,
 RequestedQuantity decimal(18,4) NOT NULL, PickedQuantity decimal(18,4) NOT NULL, ShortQuantity decimal(18,4) NOT NULL,
 Reason nvarchar(500) NOT NULL, BackorderReference nvarchar(100) NULL, Status nvarchar(50) NOT NULL,
 CreatedAt datetime2 NOT NULL, CreatedBy nvarchar(100) NULL, UpdatedAt datetime2 NULL, UpdatedBy nvarchar(100) NULL,
 IsDeleted bit NOT NULL DEFAULT 0, RowVersion rowversion NOT NULL,
 CONSTRAINT FK_ShortPickRecords_PickingTasks FOREIGN KEY(PickingTaskId) REFERENCES dbo.PickingTasks(Id),
 CONSTRAINT FK_ShortPickRecords_PickingLines FOREIGN KEY(PickingLineId) REFERENCES dbo.PickingLines(Id));
CREATE TABLE dbo.PackageTypes (
 Id uniqueidentifier NOT NULL PRIMARY KEY, Code nvarchar(50) NOT NULL, Name nvarchar(100) NOT NULL,
 MaxWeight decimal(18,4) NOT NULL, LengthCm decimal(10,2) NULL, WidthCm decimal(10,2) NULL, HeightCm decimal(10,2) NULL,
 IsFragileSafe bit NOT NULL DEFAULT 0, IsActive bit NOT NULL DEFAULT 1,
 CreatedAt datetime2 NOT NULL, CreatedBy nvarchar(100) NULL, UpdatedAt datetime2 NULL, UpdatedBy nvarchar(100) NULL,
 IsDeleted bit NOT NULL DEFAULT 0, RowVersion rowversion NOT NULL);
CREATE UNIQUE INDEX IX_PackageTypes_Code ON dbo.PackageTypes(Code);
CREATE TABLE dbo.PackageValidationRules (
 Id uniqueidentifier NOT NULL PRIMARY KEY, PackageTypeId uniqueidentifier NOT NULL, RuleCode nvarchar(50) NOT NULL,
 MaxWeightTolerancePercent decimal(8,4) NOT NULL DEFAULT 5, RequiresFragileHandling bit NOT NULL DEFAULT 0,
 IsActive bit NOT NULL DEFAULT 1, CreatedAt datetime2 NOT NULL, CreatedBy nvarchar(100) NULL,
 UpdatedAt datetime2 NULL, UpdatedBy nvarchar(100) NULL, IsDeleted bit NOT NULL DEFAULT 0, RowVersion rowversion NOT NULL,
 CONSTRAINT FK_PackageValidationRules_PackageTypes FOREIGN KEY(PackageTypeId) REFERENCES dbo.PackageTypes(Id));
CREATE TABLE dbo.PackingOrders (
 Id uniqueidentifier NOT NULL PRIMARY KEY, PackingOrderNumber nvarchar(50) NOT NULL, SalesOrderId uniqueidentifier NOT NULL,
 Status nvarchar(50) NOT NULL, CreatedAt datetime2 NOT NULL, CreatedBy nvarchar(100) NULL,
 UpdatedAt datetime2 NULL, UpdatedBy nvarchar(100) NULL, IsDeleted bit NOT NULL DEFAULT 0, RowVersion rowversion NOT NULL,
 CONSTRAINT FK_PackingOrders_SalesOrders FOREIGN KEY(SalesOrderId) REFERENCES dbo.SalesOrders(Id));
CREATE UNIQUE INDEX IX_PackingOrders_PackingOrderNumber ON dbo.PackingOrders(PackingOrderNumber);
CREATE TABLE dbo.Packages (
 Id uniqueidentifier NOT NULL PRIMARY KEY, PackingOrderId uniqueidentifier NOT NULL, PackageTypeId uniqueidentifier NULL,
 PackageBarcode nvarchar(100) NOT NULL, Status nvarchar(50) NOT NULL, ExpectedWeight decimal(18,4) NULL,
 ActualWeight decimal(18,4) NULL, GrossWeight decimal(18,4) NULL, CreatedAt datetime2 NOT NULL, CreatedBy nvarchar(100) NULL,
 UpdatedAt datetime2 NULL, UpdatedBy nvarchar(100) NULL, IsDeleted bit NOT NULL DEFAULT 0, RowVersion rowversion NOT NULL,
 CONSTRAINT FK_Packages_PackingOrders FOREIGN KEY(PackingOrderId) REFERENCES dbo.PackingOrders(Id),
 CONSTRAINT FK_Packages_PackageTypes FOREIGN KEY(PackageTypeId) REFERENCES dbo.PackageTypes(Id));
CREATE UNIQUE INDEX IX_Packages_PackageBarcode ON dbo.Packages(PackageBarcode);
CREATE TABLE dbo.PackageContents (
 Id uniqueidentifier NOT NULL PRIMARY KEY, PackageId uniqueidentifier NOT NULL, ItemId uniqueidentifier NOT NULL,
 BatchId uniqueidentifier NULL, SerialId uniqueidentifier NULL, Quantity decimal(18,4) NOT NULL,
 CreatedAt datetime2 NOT NULL, CreatedBy nvarchar(100) NULL, UpdatedAt datetime2 NULL, UpdatedBy nvarchar(100) NULL,
 IsDeleted bit NOT NULL DEFAULT 0, RowVersion rowversion NOT NULL,
 CONSTRAINT FK_PackageContents_Packages FOREIGN KEY(PackageId) REFERENCES dbo.Packages(Id) ON DELETE CASCADE);
CREATE TABLE dbo.KittingTemplates (
 Id uniqueidentifier NOT NULL PRIMARY KEY, TemplateCode nvarchar(50) NOT NULL, Name nvarchar(200) NOT NULL,
 OutputItemId uniqueidentifier NOT NULL, AssemblyInstructions nvarchar(1000) NULL, IsActive bit NOT NULL DEFAULT 1,
 CreatedAt datetime2 NOT NULL, CreatedBy nvarchar(100) NULL, UpdatedAt datetime2 NULL, UpdatedBy nvarchar(100) NULL,
 IsDeleted bit NOT NULL DEFAULT 0, RowVersion rowversion NOT NULL);
CREATE UNIQUE INDEX IX_KittingTemplates_TemplateCode ON dbo.KittingTemplates(TemplateCode);
CREATE TABLE dbo.KittingComponents (
 Id uniqueidentifier NOT NULL PRIMARY KEY, KittingTemplateId uniqueidentifier NOT NULL, ComponentItemId uniqueidentifier NOT NULL,
 Quantity decimal(18,4) NOT NULL, CreatedAt datetime2 NOT NULL, CreatedBy nvarchar(100) NULL,
 UpdatedAt datetime2 NULL, UpdatedBy nvarchar(100) NULL, IsDeleted bit NOT NULL DEFAULT 0, RowVersion rowversion NOT NULL,
 CONSTRAINT FK_KittingComponents_Templates FOREIGN KEY(KittingTemplateId) REFERENCES dbo.KittingTemplates(Id) ON DELETE CASCADE);
CREATE TABLE dbo.KittingSessions (
 Id uniqueidentifier NOT NULL PRIMARY KEY, KittingTemplateId uniqueidentifier NOT NULL, WarehouseId uniqueidentifier NOT NULL,
 SourceLocationId uniqueidentifier NOT NULL, TargetLocationId uniqueidentifier NOT NULL, QuantityToProduce decimal(18,4) NOT NULL,
 Status nvarchar(50) NOT NULL, KitBarcode nvarchar(100) NULL, CreatedAt datetime2 NOT NULL, CreatedBy nvarchar(100) NULL,
 UpdatedAt datetime2 NULL, UpdatedBy nvarchar(100) NULL, IsDeleted bit NOT NULL DEFAULT 0, RowVersion rowversion NOT NULL,
 CONSTRAINT FK_KittingSessions_Templates FOREIGN KEY(KittingTemplateId) REFERENCES dbo.KittingTemplates(Id));
CREATE TABLE dbo.Shipments (
 Id uniqueidentifier NOT NULL PRIMARY KEY, ShipmentNumber nvarchar(50) NOT NULL, SalesOrderId uniqueidentifier NOT NULL,
 WarehouseId uniqueidentifier NOT NULL, Status nvarchar(50) NOT NULL, Carrier nvarchar(100) NULL,
 TrackingNumber nvarchar(100) NULL, TotalPackages int NOT NULL DEFAULT 0, TotalWeight decimal(18,4) NOT NULL DEFAULT 0,
 ShippedAt datetime2 NULL, CreatedAt datetime2 NOT NULL, CreatedBy nvarchar(100) NULL,
 UpdatedAt datetime2 NULL, UpdatedBy nvarchar(100) NULL, IsDeleted bit NOT NULL DEFAULT 0, RowVersion rowversion NOT NULL,
 CONSTRAINT FK_Shipments_SalesOrders FOREIGN KEY(SalesOrderId) REFERENCES dbo.SalesOrders(Id));
CREATE UNIQUE INDEX IX_Shipments_ShipmentNumber ON dbo.Shipments(ShipmentNumber);
CREATE INDEX IX_Shipments_SalesOrderId_Status ON dbo.Shipments(SalesOrderId, Status);
CREATE TABLE dbo.ShipmentConsolidations (
 Id uniqueidentifier NOT NULL PRIMARY KEY, ShipmentId uniqueidentifier NOT NULL, CustomerId uniqueidentifier NOT NULL,
 Destination nvarchar(500) NOT NULL, Carrier nvarchar(100) NULL, CreatedAt datetime2 NOT NULL, CreatedBy nvarchar(100) NULL,
 UpdatedAt datetime2 NULL, UpdatedBy nvarchar(100) NULL, IsDeleted bit NOT NULL DEFAULT 0, RowVersion rowversion NOT NULL,
 CONSTRAINT FK_ShipmentConsolidations_Shipments FOREIGN KEY(ShipmentId) REFERENCES dbo.Shipments(Id));
CREATE TABLE dbo.PartialShipmentRecords (
 Id uniqueidentifier NOT NULL PRIMARY KEY, ShipmentId uniqueidentifier NOT NULL, SalesOrderLineId uniqueidentifier NOT NULL,
 OrderedQuantity decimal(18,4) NOT NULL, ShippedQuantity decimal(18,4) NOT NULL, RemainingQuantity decimal(18,4) NOT NULL,
 BackorderReference nvarchar(100) NOT NULL, CreatedAt datetime2 NOT NULL, CreatedBy nvarchar(100) NULL,
 UpdatedAt datetime2 NULL, UpdatedBy nvarchar(100) NULL, IsDeleted bit NOT NULL DEFAULT 0, RowVersion rowversion NOT NULL,
 CONSTRAINT FK_PartialShipmentRecords_Shipments FOREIGN KEY(ShipmentId) REFERENCES dbo.Shipments(Id));
CREATE TABLE dbo.Dispatches (
 Id uniqueidentifier NOT NULL PRIMARY KEY, ShipmentId uniqueidentifier NOT NULL, VehicleNumber nvarchar(50) NOT NULL,
 DriverName nvarchar(100) NOT NULL, SealNumber nvarchar(100) NULL, Status nvarchar(50) NOT NULL, DispatchedAt datetime2 NULL,
 CreatedAt datetime2 NOT NULL, CreatedBy nvarchar(100) NULL, UpdatedAt datetime2 NULL, UpdatedBy nvarchar(100) NULL,
 IsDeleted bit NOT NULL DEFAULT 0, RowVersion rowversion NOT NULL,
 CONSTRAINT FK_Dispatches_Shipments FOREIGN KEY(ShipmentId) REFERENCES dbo.Shipments(Id));
CREATE UNIQUE INDEX IX_Dispatches_ShipmentId ON dbo.Dispatches(ShipmentId);
CREATE TABLE dbo.LoadingSessions (
 Id uniqueidentifier NOT NULL PRIMARY KEY, ShipmentId uniqueidentifier NOT NULL, SessionNumber nvarchar(50) NOT NULL,
 Status nvarchar(50) NOT NULL, ExpectedPackages int NOT NULL DEFAULT 0, LoadedPackages int NOT NULL DEFAULT 0,
 ClosedAt datetime2 NULL, CreatedAt datetime2 NOT NULL, CreatedBy nvarchar(100) NULL,
 UpdatedAt datetime2 NULL, UpdatedBy nvarchar(100) NULL, IsDeleted bit NOT NULL DEFAULT 0, RowVersion rowversion NOT NULL,
 CONSTRAINT FK_LoadingSessions_Shipments FOREIGN KEY(ShipmentId) REFERENCES dbo.Shipments(Id));
CREATE TABLE dbo.LoadingSessionPackages (
 Id uniqueidentifier NOT NULL PRIMARY KEY, LoadingSessionId uniqueidentifier NOT NULL, PackageId uniqueidentifier NOT NULL,
 ScannedAt datetime2 NOT NULL, CreatedAt datetime2 NOT NULL, CreatedBy nvarchar(100) NULL,
 UpdatedAt datetime2 NULL, UpdatedBy nvarchar(100) NULL, IsDeleted bit NOT NULL DEFAULT 0, RowVersion rowversion NOT NULL,
 CONSTRAINT FK_LoadingSessionPackages_Sessions FOREIGN KEY(LoadingSessionId) REFERENCES dbo.LoadingSessions(Id),
 CONSTRAINT FK_LoadingSessionPackages_Packages FOREIGN KEY(PackageId) REFERENCES dbo.Packages(Id));
CREATE UNIQUE INDEX IX_LoadingSessionPackages_Session_Package ON dbo.LoadingSessionPackages(LoadingSessionId, PackageId);
CREATE TABLE dbo.DeliveryConfirmations (
 Id uniqueidentifier NOT NULL PRIMARY KEY, ShipmentId uniqueidentifier NOT NULL, Status nvarchar(50) NOT NULL,
 ReceivedBy nvarchar(100) NULL, ProofOfDeliveryNotes nvarchar(1000) NULL, ConfirmedAt datetime2 NOT NULL,
 CreatedAt datetime2 NOT NULL, CreatedBy nvarchar(100) NULL, UpdatedAt datetime2 NULL, UpdatedBy nvarchar(100) NULL,
 IsDeleted bit NOT NULL DEFAULT 0, RowVersion rowversion NOT NULL,
 CONSTRAINT FK_DeliveryConfirmations_Shipments FOREIGN KEY(ShipmentId) REFERENCES dbo.Shipments(Id));
CREATE INDEX IX_DeliveryConfirmations_ShipmentId_ConfirmedAt ON dbo.DeliveryConfirmations(ShipmentId, ConfirmedAt);
");
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql(@"
DROP TABLE dbo.DeliveryConfirmations;
DROP TABLE dbo.LoadingSessionPackages;
DROP TABLE dbo.LoadingSessions;
DROP TABLE dbo.Dispatches;
DROP TABLE dbo.PartialShipmentRecords;
DROP TABLE dbo.ShipmentConsolidations;
DROP TABLE dbo.Shipments;
DROP TABLE dbo.KittingSessions;
DROP TABLE dbo.KittingComponents;
DROP TABLE dbo.KittingTemplates;
DROP TABLE dbo.PackageContents;
DROP TABLE dbo.Packages;
DROP TABLE dbo.PackingOrders;
DROP TABLE dbo.PackageValidationRules;
DROP TABLE dbo.PackageTypes;
DROP TABLE dbo.ShortPickRecords;
DROP TABLE dbo.PickPathRules;
DROP TABLE dbo.PickingLines;
DROP TABLE dbo.PickingTasks;
DROP TABLE dbo.WaveOrders;
DROP TABLE dbo.Waves;
DROP TABLE dbo.Reservations;
DROP TABLE dbo.Allocations;
DROP TABLE dbo.AllocationRules;
DROP TABLE dbo.ReservationPolicies;
");
    }
}
