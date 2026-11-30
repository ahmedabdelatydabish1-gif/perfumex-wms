using PerfumexWms.Domain.Tasks;
using PerfumexWms.Domain.Inbound;
using PerfumexWms.Domain.Outbound;
using PerfumexWms.Domain.Quality;
using PerfumexWms.Domain.Inventory;
using PerfumexWms.Domain.MasterData;
using System.Linq.Expressions;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Domain.Common;
using PerfumexWms.Domain.Companies;
using PerfumexWms.Domain.Identity;
using PerfumexWms.Domain.Drafts;
using PerfumexWms.Domain.Reference;
using PerfumexWms.Domain.Templates;
using PerfumexWms.Domain.Warehouses;
using PerfumexWms.Infrastructure.Persistence.Idempotency;

namespace PerfumexWms.Infrastructure.Persistence;

public class AppDbContext(DbContextOptions<AppDbContext> options, ICurrentUser currentUser) : DbContext(options)
{
    public DbSet<IdempotencyRecord> IdempotencyRecords => Set<IdempotencyRecord>();

    public DbSet<Company> Companies => Set<Company>();

    public DbSet<Branch> Branches => Set<Branch>();

    public DbSet<Country> Countries => Set<Country>();

    public DbSet<Currency> Currencies => Set<Currency>();
    public DbSet<Manufacturer> Manufacturers => Set<Manufacturer>();
    public DbSet<Uom> Uoms => Set<Uom>();
    public DbSet<ProductType> ProductTypes => Set<ProductType>();
    public DbSet<TrackingMethod> TrackingMethods => Set<TrackingMethod>();
    public DbSet<ItemCategory> ItemCategories => Set<ItemCategory>();
    public DbSet<Brand> Brands => Set<Brand>();
    public DbSet<BrandSupplier> BrandSuppliers => Set<BrandSupplier>();
    public DbSet<BrandDocument> BrandDocuments => Set<BrandDocument>();
    public DbSet<ItemUomConversion> ItemUomConversions => Set<ItemUomConversion>();
    public DbSet<PackagingDefinition> PackagingDefinitions => Set<PackagingDefinition>();
    public DbSet<Item> Items => Set<Item>();
    public DbSet<ItemStatusHistory> ItemStatusHistories => Set<ItemStatusHistory>();
    public DbSet<ProductVariant> ProductVariants => Set<ProductVariant>();
    public DbSet<FragranceAttribute> FragranceAttributes => Set<FragranceAttribute>();
    public DbSet<CosmeticsAttribute> CosmeticsAttributes => Set<CosmeticsAttribute>();
    public DbSet<ProductCondition> ProductConditions => Set<ProductCondition>();
    public DbSet<ProductConditionHistory> ProductConditionHistories => Set<ProductConditionHistory>();
    public DbSet<GiftSetDefinition> GiftSetDefinitions => Set<GiftSetDefinition>();
    public DbSet<GiftSetComponent> GiftSetComponents => Set<GiftSetComponent>();
    public DbSet<Customer> Customers => Set<Customer>();
    public DbSet<Supplier> Suppliers => Set<Supplier>();
    public DbSet<SupplierContact> SupplierContacts => Set<SupplierContact>();
    public DbSet<SupplierDocument> SupplierDocuments => Set<SupplierDocument>();
    public DbSet<SupplierBrand> SupplierBrands => Set<SupplierBrand>();
    public DbSet<SupplierItem> SupplierItems => Set<SupplierItem>();
    public DbSet<SupplierPriceList> SupplierPriceLists => Set<SupplierPriceList>();
    public DbSet<SupplierPerformanceRecord> SupplierPerformanceRecords => Set<SupplierPerformanceRecord>();
    public DbSet<Barcode> Barcodes => Set<Barcode>();
    public DbSet<BarcodeTemplate> BarcodeTemplates => Set<BarcodeTemplate>();
    public DbSet<BarcodePrintJob> BarcodePrintJobs => Set<BarcodePrintJob>();
    public DbSet<BarcodePrintHistory> BarcodePrintHistories => Set<BarcodePrintHistory>();


    /// <summary>
    /// Set only while CompaniesController saves a new company. A new company's id is not in the caller's
    /// scope yet, so the general scope check would refuse it. Creation still needs Company.Create.
    /// </summary>
    public bool AllowCompanyCreation { get; set; }

    /// <summary>
    /// Trusted system bypass for migrations, seeding, and controlled background operations.
    /// </summary>
    public bool AllowSystemScopeBypass { get; set; }

    public DbSet<User> Users => Set<User>();
    public DbSet<PerfumexWms.Domain.Quality.ItemSpecification> ItemSpecifications => Set<PerfumexWms.Domain.Quality.ItemSpecification>();
    public DbSet<PerfumexWms.Domain.Plans.AiPlan> AiPlans => Set<PerfumexWms.Domain.Plans.AiPlan>();
    public DbSet<PerfumexWms.Domain.Plans.PalletType> PalletTypes => Set<PerfumexWms.Domain.Plans.PalletType>();
    public DbSet<PerfumexWms.Domain.Plans.VehicleType> VehicleTypes => Set<PerfumexWms.Domain.Plans.VehicleType>();
    public DbSet<PerfumexWms.Domain.Outbound.ShippingDocumentDraft> ShippingDocumentDrafts => Set<PerfumexWms.Domain.Outbound.ShippingDocumentDraft>();
    public DbSet<PerfumexWms.Domain.Vision.Camera> Cameras => Set<PerfumexWms.Domain.Vision.Camera>();
    public DbSet<PerfumexWms.Domain.Vision.VisionEvent> VisionEvents => Set<PerfumexWms.Domain.Vision.VisionEvent>();
    public DbSet<PerfumexWms.Domain.Safety.ComplianceRecord> ComplianceRecords => Set<PerfumexWms.Domain.Safety.ComplianceRecord>();
    public DbSet<PerfumexWms.Domain.Reports.ReportSchedule> ReportSchedules => Set<PerfumexWms.Domain.Reports.ReportSchedule>();

    public DbSet<Role> Roles => Set<Role>();

    public DbSet<Permission> Permissions => Set<Permission>();

    public DbSet<RolePermission> RolePermissions => Set<RolePermission>();

    public DbSet<UserRole> UserRoles => Set<UserRole>();

    public DbSet<Warehouse> Warehouses => Set<Warehouse>();

    public DbSet<StockStatus> StockStatuses => Set<StockStatus>();
    public DbSet<Batch> Batches => Set<Batch>();
    public DbSet<Serial> Serials => Set<Serial>();
    public DbSet<StockBalance> StockBalances => Set<StockBalance>();
    public DbSet<StockTransaction> StockTransactions => Set<StockTransaction>();
    public DbSet<StockMovement> StockMovements => Set<StockMovement>();
    public DbSet<StockLedger> StockLedgers => Set<StockLedger>();
    public DbSet<BrandBatchCodeRule> BrandBatchCodeRules => Set<BrandBatchCodeRule>();
    public DbSet<PackagingUnit> PackagingUnits => Set<PackagingUnit>();
    public DbSet<PackagingPolicySetting> PackagingPolicySettings => Set<PackagingPolicySetting>();
    public DbSet<ReplenishmentRule> ReplenishmentRules => Set<ReplenishmentRule>();
    public DbSet<ReplenishmentTask> ReplenishmentTasks => Set<ReplenishmentTask>();
    public DbSet<StockStatusChangeRequest> StockStatusChangeRequests => Set<StockStatusChangeRequest>();
    public DbSet<StockPolicySetting> StockPolicySettings => Set<StockPolicySetting>();

    
    // Inbound (Phase 8)
    public DbSet<Asn> Asns => Set<Asn>();
    public DbSet<AsnLine> AsnLines => Set<AsnLine>();
    public DbSet<InboundAppointment> InboundAppointments => Set<InboundAppointment>();
    public DbSet<ReceivingSession> ReceivingSessions => Set<ReceivingSession>();
    public DbSet<Grn> Grns => Set<Grn>();
    public DbSet<GrnLine> GrnLines => Set<GrnLine>();
    public DbSet<ReceivingVariance> ReceivingVariances => Set<ReceivingVariance>();
    public DbSet<CrossDockOrder> CrossDockOrders => Set<CrossDockOrder>();
    public DbSet<SupplierReturn> SupplierReturns => Set<SupplierReturn>();
    public DbSet<SupplierReturnLine> SupplierReturnLines => Set<SupplierReturnLine>();
    public DbSet<InboundPolicySetting> InboundPolicySettings => Set<InboundPolicySetting>();

    // Quality Control & Authenticity (Phase 9)
    public DbSet<QcInspectionTemplate> QcInspectionTemplates => Set<QcInspectionTemplate>();
    public DbSet<QcChecklist> QcChecklists => Set<QcChecklist>();
    public DbSet<QcChecklistItem> QcChecklistItems => Set<QcChecklistItem>();
    public DbSet<QcSamplingRule> QcSamplingRules => Set<QcSamplingRule>();
    public DbSet<QcInspection> QcInspections => Set<QcInspection>();
    public DbSet<QcInspectionLine> QcInspectionLines => Set<QcInspectionLine>();
    public DbSet<QuarantineRecord> QuarantineRecords => Set<QuarantineRecord>();
    public DbSet<NonConformanceReport> NonConformanceReports => Set<NonConformanceReport>();
    public DbSet<CorrectiveAction> CorrectiveActions => Set<CorrectiveAction>();
    public DbSet<AuthenticityReview> AuthenticityReviews => Set<AuthenticityReview>();
    public DbSet<AuthenticityDocument> AuthenticityDocuments => Set<AuthenticityDocument>();
    public DbSet<AuthenticityEvidence> AuthenticityEvidences => Set<AuthenticityEvidence>();
    public DbSet<AuthenticityInvestigationAction> AuthenticityInvestigationActions => Set<AuthenticityInvestigationAction>();

    
    // Phase 10 — Tasks, Putaway, Relocation & Transfers
    public DbSet<WarehouseTask> WarehouseTasks => Set<WarehouseTask>();
    public DbSet<TaskAssignment> TaskAssignments => Set<TaskAssignment>();
    public DbSet<TaskQueue> TaskQueues => Set<TaskQueue>();
    public DbSet<TaskDependency> TaskDependencies => Set<TaskDependency>();
    public DbSet<PutawayTask> PutawayTasks => Set<PutawayTask>();
    public DbSet<InternalTransfer> InternalTransfers => Set<InternalTransfer>();
    public DbSet<InterWarehouseTransfer> InterWarehouseTransfers => Set<InterWarehouseTransfer>();
    public DbSet<TransferLine> TransferLines => Set<TransferLine>();
    public DbSet<TransferVariance> TransferVariances => Set<TransferVariance>();
    public DbSet<WarehouseException> WarehouseExceptions => Set<WarehouseException>();

    // Phase 11 — Outbound & Sales Orders
    public DbSet<SalesOrder> SalesOrders => Set<SalesOrder>();
    public DbSet<SalesOrderLine> SalesOrderLines => Set<SalesOrderLine>();
    public DbSet<Allocation> Allocations => Set<Allocation>();
    public DbSet<Reservation> Reservations => Set<Reservation>();
    public DbSet<ReservationPolicy> ReservationPolicies => Set<ReservationPolicy>();
    public DbSet<AllocationRule> AllocationRules => Set<AllocationRule>();
    public DbSet<Wave> Waves => Set<Wave>();
    public DbSet<WaveOrder> WaveOrders => Set<WaveOrder>();
    public DbSet<PickingTask> PickingTasks => Set<PickingTask>();
    public DbSet<PickingLine> PickingLines => Set<PickingLine>();
    public DbSet<PickPathRule> PickPathRules => Set<PickPathRule>();
    public DbSet<ShortPickRecord> ShortPickRecords => Set<ShortPickRecord>();
    public DbSet<PackingOrder> PackingOrders => Set<PackingOrder>();
    public DbSet<Package> Packages => Set<Package>();
    public DbSet<PerfumexWms.Domain.Ai.AiCard> AiCards => Set<PerfumexWms.Domain.Ai.AiCard>();
    public DbSet<PerfumexWms.Domain.Ai.AiPolicy> AiPolicies => Set<PerfumexWms.Domain.Ai.AiPolicy>();
    public DbSet<PerfumexWms.Domain.Ai.AiToolCall> AiToolCalls => Set<PerfumexWms.Domain.Ai.AiToolCall>();
    public DbSet<PackageContent> PackageContents => Set<PackageContent>();
    public DbSet<PackageType> PackageTypes => Set<PackageType>();
    public DbSet<PackageValidationRule> PackageValidationRules => Set<PackageValidationRule>();
    public DbSet<KittingTemplate> KittingTemplates => Set<KittingTemplate>();
    public DbSet<KittingComponent> KittingComponents => Set<KittingComponent>();
    public DbSet<KittingSession> KittingSessions => Set<KittingSession>();
    public DbSet<Shipment> Shipments => Set<Shipment>();
    public DbSet<ShipmentConsolidation> ShipmentConsolidations => Set<ShipmentConsolidation>();
    public DbSet<PartialShipmentRecord> PartialShipmentRecords => Set<PartialShipmentRecord>();
    public DbSet<Dispatch> Dispatches => Set<Dispatch>();
    public DbSet<LoadingSession> LoadingSessions => Set<LoadingSession>();
    public DbSet<DeliveryConfirmation> DeliveryConfirmations => Set<DeliveryConfirmation>();
    public DbSet<Zone> Zones => Set<Zone>();
    public DbSet<Aisle> Aisles => Set<Aisle>();
    public DbSet<Rack> Racks => Set<Rack>();
    // Phase 12, 13, 14 - Perfume Ops, Production, Returns & Recall
    public DbSet<PerfumexWms.Domain.PerfumeOps.DecantingOrder> DecantingOrders => Set<PerfumexWms.Domain.PerfumeOps.DecantingOrder>();
    public DbSet<PerfumexWms.Domain.PerfumeOps.DecantingLine> DecantingLines => Set<PerfumexWms.Domain.PerfumeOps.DecantingLine>();
    public DbSet<PerfumexWms.Domain.PerfumeOps.DecantingOutput> DecantingOutputs => Set<PerfumexWms.Domain.PerfumeOps.DecantingOutput>();
    public DbSet<PerfumexWms.Domain.PerfumeOps.DecantingLoss> DecantingLosses => Set<PerfumexWms.Domain.PerfumeOps.DecantingLoss>();
    public DbSet<PerfumexWms.Domain.PerfumeOps.BulkContainer> BulkContainers => Set<PerfumexWms.Domain.PerfumeOps.BulkContainer>();
    public DbSet<PerfumexWms.Domain.PerfumeOps.BulkStockMovement> BulkStockMovements => Set<PerfumexWms.Domain.PerfumeOps.BulkStockMovement>();
    public DbSet<PerfumexWms.Domain.PerfumeOps.SellabilityPolicy> SellabilityPolicies => Set<PerfumexWms.Domain.PerfumeOps.SellabilityPolicy>();
    public DbSet<PerfumexWms.Domain.Production.ProductionIssue> ProductionIssues => Set<PerfumexWms.Domain.Production.ProductionIssue>();
    public DbSet<PerfumexWms.Domain.Production.ProductionReturn> ProductionReturns => Set<PerfumexWms.Domain.Production.ProductionReturn>();
    public DbSet<PerfumexWms.Domain.Production.ProductionReceipt> ProductionReceipts => Set<PerfumexWms.Domain.Production.ProductionReceipt>();
    public DbSet<PerfumexWms.Domain.Returns.CustomerReturn> CustomerReturns => Set<PerfumexWms.Domain.Returns.CustomerReturn>();
    public DbSet<PerfumexWms.Domain.Returns.ReturnInspection> ReturnInspections => Set<PerfumexWms.Domain.Returns.ReturnInspection>();
    public DbSet<PerfumexWms.Domain.Returns.DamageReport> DamageReports => Set<PerfumexWms.Domain.Returns.DamageReport>();
    public DbSet<PerfumexWms.Domain.Returns.LossReport> LossReports => Set<PerfumexWms.Domain.Returns.LossReport>();
    public DbSet<PerfumexWms.Domain.Returns.WriteOff> WriteOffs => Set<PerfumexWms.Domain.Returns.WriteOff>();
    public DbSet<PerfumexWms.Domain.Returns.BatchRecall> BatchRecalls => Set<PerfumexWms.Domain.Returns.BatchRecall>();
    public DbSet<PerfumexWms.Domain.Returns.RecallAffectedLot> RecallAffectedLots => Set<PerfumexWms.Domain.Returns.RecallAffectedLot>();

    public DbSet<PerfumexWms.Domain.Counting.CycleCount> CycleCounts => Set<PerfumexWms.Domain.Counting.CycleCount>();
    public DbSet<PerfumexWms.Domain.Counting.CycleCountLine> CycleCountLines => Set<PerfumexWms.Domain.Counting.CycleCountLine>();
    public DbSet<PerfumexWms.Domain.Counting.PhysicalInventorySession> PhysicalInventorySessions => Set<PerfumexWms.Domain.Counting.PhysicalInventorySession>();
    public DbSet<PerfumexWms.Domain.Counting.CountPolicy> CountPolicies => Set<PerfumexWms.Domain.Counting.CountPolicy>();
    public DbSet<PerfumexWms.Domain.Counting.RecountRecord> RecountRecords => Set<PerfumexWms.Domain.Counting.RecountRecord>();
    public DbSet<PerfumexWms.Domain.Counting.VarianceInvestigation> VarianceInvestigations => Set<PerfumexWms.Domain.Counting.VarianceInvestigation>();
    public DbSet<PerfumexWms.Domain.Counting.StockAdjustment> StockAdjustments => Set<PerfumexWms.Domain.Counting.StockAdjustment>();
    public DbSet<PerfumexWms.Domain.Counting.StockAdjustmentLine> StockAdjustmentLines => Set<PerfumexWms.Domain.Counting.StockAdjustmentLine>();

    public DbSet<PerfumexWms.Domain.Workflows.ApprovalRequest> ApprovalRequests => Set<PerfumexWms.Domain.Workflows.ApprovalRequest>();
    public DbSet<PerfumexWms.Domain.Workflows.ApprovalAction> ApprovalActions => Set<PerfumexWms.Domain.Workflows.ApprovalAction>();
    public DbSet<PerfumexWms.Domain.Workflows.ApprovalRule> ApprovalRules => Set<PerfumexWms.Domain.Workflows.ApprovalRule>();
    public DbSet<PerfumexWms.Domain.Workflows.WorkflowDefinition> WorkflowDefinitions => Set<PerfumexWms.Domain.Workflows.WorkflowDefinition>();
    public DbSet<PerfumexWms.Domain.Workflows.WorkflowVersion> WorkflowVersions => Set<PerfumexWms.Domain.Workflows.WorkflowVersion>();
    public DbSet<PerfumexWms.Domain.Workflows.WorkflowState> WorkflowStates => Set<PerfumexWms.Domain.Workflows.WorkflowState>();
    public DbSet<PerfumexWms.Domain.Workflows.WorkflowTransition> WorkflowTransitions => Set<PerfumexWms.Domain.Workflows.WorkflowTransition>();
    public DbSet<PerfumexWms.Domain.Workflows.WorkflowInstance> WorkflowInstances => Set<PerfumexWms.Domain.Workflows.WorkflowInstance>();
    public DbSet<PerfumexWms.Domain.Workflows.WorkflowApproval> WorkflowApprovals => Set<PerfumexWms.Domain.Workflows.WorkflowApproval>();
    public DbSet<PerfumexWms.Domain.Documents.Document> Documents => Set<PerfumexWms.Domain.Documents.Document>();
    public DbSet<PerfumexWms.Domain.Documents.DocumentVersion> DocumentVersions => Set<PerfumexWms.Domain.Documents.DocumentVersion>();
    public DbSet<PerfumexWms.Domain.Notifications.Notification> Notifications => Set<PerfumexWms.Domain.Notifications.Notification>();
    public DbSet<PerfumexWms.Domain.Notifications.AlertRule> AlertRules => Set<PerfumexWms.Domain.Notifications.AlertRule>();
    public DbSet<PerfumexWms.Domain.Notifications.NotificationPreference> NotificationPreferences => Set<PerfumexWms.Domain.Notifications.NotificationPreference>();
    public DbSet<PerfumexWms.Domain.Labor.EmployeeWarehouseAssignment> EmployeeWarehouseAssignments => Set<PerfumexWms.Domain.Labor.EmployeeWarehouseAssignment>();
    public DbSet<PerfumexWms.Domain.Labor.Shift> Shifts => Set<PerfumexWms.Domain.Labor.Shift>();
    public DbSet<PerfumexWms.Domain.Labor.ShiftAssignment> ShiftAssignments => Set<PerfumexWms.Domain.Labor.ShiftAssignment>();
    public DbSet<PerfumexWms.Domain.Labor.LaborTaskAssignment> LaborTaskAssignments => Set<PerfumexWms.Domain.Labor.LaborTaskAssignment>();
    public DbSet<PerfumexWms.Domain.Labor.LaborActivityEvent> LaborActivityEvents => Set<PerfumexWms.Domain.Labor.LaborActivityEvent>();
    public DbSet<PerfumexWms.Domain.Labor.TaskTimeLog> TaskTimeLogs => Set<PerfumexWms.Domain.Labor.TaskTimeLog>();
    public DbSet<PerfumexWms.Domain.Labor.EmployeeProductivitySnapshot> EmployeeProductivitySnapshots => Set<PerfumexWms.Domain.Labor.EmployeeProductivitySnapshot>();
    public DbSet<PerfumexWms.Domain.Labor.EmployeePerformanceMetric> EmployeePerformanceMetrics => Set<PerfumexWms.Domain.Labor.EmployeePerformanceMetric>();
    public DbSet<PerfumexWms.Domain.Labor.WorkloadDistributionRecord> WorkloadDistributionRecords => Set<PerfumexWms.Domain.Labor.WorkloadDistributionRecord>();
    public DbSet<PerfumexWms.Domain.Safety.HseRule> HseRules => Set<PerfumexWms.Domain.Safety.HseRule>();
    public DbSet<PerfumexWms.Domain.Safety.HazardClassification> HazardClassifications => Set<PerfumexWms.Domain.Safety.HazardClassification>();
    public DbSet<PerfumexWms.Domain.Safety.SdsDocumentLink> SdsDocumentLinks => Set<PerfumexWms.Domain.Safety.SdsDocumentLink>();
    public DbSet<PerfumexWms.Domain.Safety.SafetyIncident> SafetyIncidents => Set<PerfumexWms.Domain.Safety.SafetyIncident>();
    public DbSet<PerfumexWms.Domain.Integration.IntegrationMessage> IntegrationMessages => Set<PerfumexWms.Domain.Integration.IntegrationMessage>();
    public DbSet<PerfumexWms.Domain.Integration.IntegrationApiKey> IntegrationApiKeys => Set<PerfumexWms.Domain.Integration.IntegrationApiKey>();
    public DbSet<PerfumexWms.Domain.Integration.SensorReading> SensorReadings => Set<PerfumexWms.Domain.Integration.SensorReading>();
    public DbSet<PerfumexWms.Domain.Integration.IntegrationWebhook> IntegrationWebhooks => Set<PerfumexWms.Domain.Integration.IntegrationWebhook>();

    public DbSet<Shelf> Shelves => Set<Shelf>();
    public DbSet<Bin> Bins => Set<Bin>();
    public DbSet<Location> Locations => Set<Location>();
    public DbSet<LocationBarcode> LocationBarcodes => Set<LocationBarcode>();
    public DbSet<LocationCapacityRule> LocationCapacityRules => Set<LocationCapacityRule>();
    public DbSet<StorageRule> StorageRules => Set<StorageRule>();
    public DbSet<StorageCompatibilityRule> StorageCompatibilityRules => Set<StorageCompatibilityRule>();
    public DbSet<StorageCompatibilityException> StorageCompatibilityExceptions => Set<StorageCompatibilityException>();
    public DbSet<RestrictedLocation> RestrictedLocations => Set<RestrictedLocation>();
    public DbSet<LocationAccessLog> LocationAccessLogs => Set<LocationAccessLog>();
    public DbSet<EnvironmentalReading> EnvironmentalReadings => Set<EnvironmentalReading>();
    public DbSet<WarehouseMapLayout> WarehouseMapLayouts => Set<WarehouseMapLayout>();
    public DbSet<LocationOccupancySnapshot> LocationOccupancySnapshots => Set<LocationOccupancySnapshot>();
    public DbSet<WarehouseEquipment> WarehouseEquipment => Set<WarehouseEquipment>();
    public DbSet<EquipmentMaintenanceRecord> EquipmentMaintenanceRecords => Set<EquipmentMaintenanceRecord>();

    public DbSet<UserCompany> UserCompanies => Set<UserCompany>();
    public DbSet<UserBranch> UserBranches => Set<UserBranch>();
    public DbSet<UserWarehouse> UserWarehouses => Set<UserWarehouse>();
    public DbSet<UserDefaults> UserDefaults => Set<UserDefaults>();
    public DbSet<PasswordResetToken> PasswordResetTokens => Set<PasswordResetToken>();
    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();
    public DbSet<UserMfa> UserMfas => Set<UserMfa>();
    public DbSet<EntityDraft> EntityDrafts => Set<EntityDraft>();
    public DbSet<InputTemplate> InputTemplates => Set<InputTemplate>();
    public DbSet<UserSession> UserSessions => Set<UserSession>();
    public DbSet<UserDevice> UserDevices => Set<UserDevice>();
    public DbSet<LoginAuditEvent> LoginAuditEvents => Set<LoginAuditEvent>();
    public DbSet<AuditTrailEntry> AuditTrailEntries => Set<AuditTrailEntry>();

    // Phase 21 & 22 DbSets
    public DbSet<PerfumexWms.Domain.Platform.ConfigSetting> ConfigSettings => Set<PerfumexWms.Domain.Platform.ConfigSetting>();
    public DbSet<PerfumexWms.Domain.Platform.NumberingSequence> NumberingSequences => Set<PerfumexWms.Domain.Platform.NumberingSequence>();
    public DbSet<PerfumexWms.Domain.Platform.SavedFilter> SavedFilters => Set<PerfumexWms.Domain.Platform.SavedFilter>();
    public DbSet<PerfumexWms.Domain.Platform.OperationalCalendar> OperationalCalendars => Set<PerfumexWms.Domain.Platform.OperationalCalendar>();
    public DbSet<PerfumexWms.Domain.Platform.CalendarHoliday> CalendarHolidays => Set<PerfumexWms.Domain.Platform.CalendarHoliday>();
    public DbSet<PerfumexWms.Domain.Platform.CalendarShift> CalendarShifts => Set<PerfumexWms.Domain.Platform.CalendarShift>();
    public DbSet<PerfumexWms.Domain.Platform.LocalizationProfile> LocalizationProfiles => Set<PerfumexWms.Domain.Platform.LocalizationProfile>();
    public DbSet<PerfumexWms.Domain.Platform.CurrencyExchangeRate> CurrencyExchangeRates => Set<PerfumexWms.Domain.Platform.CurrencyExchangeRate>();
    public DbSet<PerfumexWms.Domain.Platform.DataMigrationBatch> DataMigrationBatches => Set<PerfumexWms.Domain.Platform.DataMigrationBatch>();
    public DbSet<PerfumexWms.Domain.Platform.SystemHealthRecord> SystemHealthRecords => Set<PerfumexWms.Domain.Platform.SystemHealthRecord>();
    public DbSet<PerfumexWms.Domain.Platform.BackupPolicy> BackupPolicies => Set<PerfumexWms.Domain.Platform.BackupPolicy>();
    public DbSet<PerfumexWms.Domain.Platform.BackupExecutionLog> BackupExecutionLogs => Set<PerfumexWms.Domain.Platform.BackupExecutionLog>();
    public DbSet<PerfumexWms.Domain.Platform.DisasterRecoveryRecord> DisasterRecoveryRecords => Set<PerfumexWms.Domain.Platform.DisasterRecoveryRecord>();
    public DbSet<PerfumexWms.Domain.Platform.ReleaseRecord> ReleaseRecords => Set<PerfumexWms.Domain.Platform.ReleaseRecord>();

    public DbSet<PerfumexWms.Domain.ImportExport.ImportBatch> ImportBatches => Set<PerfumexWms.Domain.ImportExport.ImportBatch>();
    public DbSet<PerfumexWms.Domain.ImportExport.ImportRowError> ImportRowErrors => Set<PerfumexWms.Domain.ImportExport.ImportRowError>();

    protected override void ConfigureConventions(ModelConfigurationBuilder configurationBuilder)
    {
        base.ConfigureConventions(configurationBuilder);
        configurationBuilder.Properties<decimal>().HavePrecision(18, 4);
        configurationBuilder.Properties<decimal?>().HavePrecision(18, 4);
    }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(AppDbContext).Assembly);

        var entityTypes = modelBuilder.Model.GetEntityTypes()
            .Where(e => typeof(BaseEntity).IsAssignableFrom(e.ClrType))
            .ToList();

        foreach (var entityType in entityTypes)
        {
            var entity = modelBuilder.Entity(entityType.ClrType);
            // BaseEntity creates its Guid key in code. Telling EF the key is never generated by the database makes it
            // insert a new child added to a loaded aggregate's collection, instead of updating a row that does not exist
            // (which surfaced as a 409 concurrency conflict). No schema change: Guid keys have no database default.
            entity.Property(nameof(BaseEntity.Id)).ValueGeneratedNever();
            entity.Property(nameof(BaseEntity.RowVersion)).IsRowVersion();
            entity.Property(nameof(BaseEntity.CreatedBy)).HasMaxLength(100);
            entity.Property(nameof(BaseEntity.UpdatedBy)).HasMaxLength(100);
            entity.HasQueryFilter(BuildEntityFilter(entityType.ClrType));
        }

        // SQL Server rejects schemas with multiple cascade paths. The app soft-deletes rows (IsDeleted),
        // so foreign keys restrict hard deletes instead of cascading them.
        foreach (var foreignKey in modelBuilder.Model.GetEntityTypes().SelectMany(e => e.GetForeignKeys()))
        {
            if (foreignKey.DeleteBehavior == DeleteBehavior.Cascade)
            {
                foreignKey.DeleteBehavior = DeleteBehavior.Restrict;
            }
        }
    }

    public IReadOnlyCollection<Guid> CurrentCompanyIds => currentUser.CompanyIds;
    public IReadOnlyCollection<Guid> CurrentBranchIds => currentUser.BranchIds;
    public IReadOnlyCollection<Guid> CurrentWarehouseIds => currentUser.WarehouseIds;
    public bool IsSystemContext => currentUser.IsSystemContext || AllowSystemScopeBypass;

    public override int SaveChanges(bool acceptAllChangesOnSuccess)
    {
        EnforceScopeBoundaries();
        ApplyAuditInformation();
        try
        {
            return base.SaveChanges(acceptAllChangesOnSuccess);
        }
        catch (DbUpdateConcurrencyException ex)
        {
            throw new ConcurrencyConflictException
            {
                ConflictingEntities = ex.Entries.Select(e => $"{e.Metadata.ClrType.Name}({e.State})").Distinct().ToList(),
            };
        }
    }

    public override async Task<int> SaveChangesAsync(bool acceptAllChangesOnSuccess, CancellationToken cancellationToken = default)
    {
        await EnforceScopeBoundariesAsync(cancellationToken);
        ApplyAuditInformation();
        try
        {
            return await base.SaveChangesAsync(acceptAllChangesOnSuccess, cancellationToken);
        }
        catch (DbUpdateConcurrencyException ex)
        {
            // The row was changed or deleted by someone else since it was loaded. The user must reload and retry.
            throw new ConcurrencyConflictException
            {
                ConflictingEntities = ex.Entries.Select(e => $"{e.Metadata.ClrType.Name}({e.State})").Distinct().ToList(),
            };
        }
    }

    private void ApplyAuditInformation()
    {
        var now = DateTime.UtcNow;
        var userId = currentUser.UserId;

        foreach (var entry in ChangeTracker.Entries<BaseEntity>())
        {
            switch (entry.State)
            {
                case EntityState.Added:
                    entry.Entity.CreatedAt = now;
                    entry.Entity.CreatedBy = userId;
                    break;

                case EntityState.Modified:
                    entry.Entity.UpdatedAt = now;
                    entry.Entity.UpdatedBy = userId;
                    break;

                case EntityState.Deleted:
                    // Hard deletes are turned into soft deletes.
                    entry.State = EntityState.Modified;
                    entry.Entity.MarkDeleted();
                    entry.Entity.UpdatedAt = now;
                    entry.Entity.UpdatedBy = userId;
                    break;
            }
        }
    }

    private LambdaExpression BuildEntityFilter(Type entityType)
    {
        var parameter = Expression.Parameter(entityType, "e");
        Expression body = Expression.Equal(Expression.Property(parameter, nameof(BaseEntity.IsDeleted)), Expression.Constant(false));
        if (entityType == typeof(Company))
            body = Expression.AndAlso(body, BuildScopePredicate(parameter, nameof(CurrentCompanyIds), nameof(Company.Id)));
        else if (entityType == typeof(Branch))
        {
            body = Expression.AndAlso(body, BuildScopePredicate(parameter, nameof(CurrentCompanyIds), nameof(Branch.CompanyId)));
            body = Expression.AndAlso(body, BuildScopePredicate(parameter, nameof(CurrentBranchIds), nameof(Branch.Id)));
        }
        else if (entityType == typeof(Warehouse))
        {
            body = Expression.AndAlso(body, BuildScopePredicate(parameter, nameof(CurrentCompanyIds), nameof(Warehouse.CompanyId)));
            body = Expression.AndAlso(body, BuildScopePredicate(parameter, nameof(CurrentBranchIds), nameof(Warehouse.BranchId)));
            body = Expression.AndAlso(body, BuildScopePredicate(parameter, nameof(CurrentWarehouseIds), nameof(Warehouse.Id)));
        }
        else if (typeof(IBranchScoped).IsAssignableFrom(entityType))
        {
            body = Expression.AndAlso(body, BuildScopePredicate(parameter, nameof(CurrentCompanyIds), nameof(IBranchScoped.CompanyId)));
            body = Expression.AndAlso(body, BuildScopePredicate(parameter, nameof(CurrentBranchIds), nameof(IBranchScoped.BranchId)));
            if (entityType == typeof(UserBranch))
            {
                body = Expression.AndAlso(body, BuildScopePredicate(Expression.Property(parameter, nameof(UserBranch.Branch)), nameof(CurrentCompanyIds), nameof(Branch.CompanyId)));
                body = Expression.AndAlso(body, BuildScopePredicate(Expression.Property(parameter, nameof(UserBranch.Branch)), nameof(CurrentBranchIds), nameof(Branch.Id)));
            }
        }
        else if (typeof(IWarehouseScoped).IsAssignableFrom(entityType))
        {
            body = Expression.AndAlso(body, BuildScopePredicate(parameter, nameof(CurrentCompanyIds), nameof(IWarehouseScoped.CompanyId)));
            body = Expression.AndAlso(body, BuildScopePredicate(parameter, nameof(CurrentWarehouseIds), nameof(IWarehouseScoped.WarehouseId)));
            if (entityType == typeof(UserWarehouse))
            {
                body = Expression.AndAlso(body, BuildScopePredicate(Expression.Property(parameter, nameof(UserWarehouse.Warehouse)), nameof(CurrentCompanyIds), nameof(Warehouse.CompanyId)));
                body = Expression.AndAlso(body, BuildScopePredicate(Expression.Property(parameter, nameof(UserWarehouse.Warehouse)), nameof(CurrentBranchIds), nameof(Warehouse.BranchId)));
                body = Expression.AndAlso(body, BuildScopePredicate(Expression.Property(parameter, nameof(UserWarehouse.Warehouse)), nameof(CurrentWarehouseIds), nameof(Warehouse.Id)));
            }
        }
        else if (typeof(ICompanyScoped).IsAssignableFrom(entityType))
            body = Expression.AndAlso(body, BuildScopePredicate(parameter, nameof(CurrentCompanyIds), nameof(ICompanyScoped.CompanyId)));
        if (entityType == typeof(User))
            body = Expression.AndAlso(body, BuildUserCompanyPredicate(parameter));
        if (entityType == typeof(UserCompany))
            body = Expression.AndAlso(body, BuildScopePredicate(parameter, nameof(CurrentCompanyIds), nameof(UserCompany.CompanyId)));
        return Expression.Lambda(body, parameter);
    }

    private Expression BuildScopePredicate(Expression entity, string idsProperty, string entityIdProperty)
    {
        var context = Expression.Constant(this, typeof(AppDbContext));
        var ids = Expression.Property(context, idsProperty);
        var id = Expression.Property(entity, entityIdProperty);
        var contains = Expression.Call(typeof(Enumerable), nameof(Enumerable.Contains), [typeof(Guid)], ids, id);
        return Expression.OrElse(Expression.Property(context, nameof(IsSystemContext)), contains);
    }

    private Expression BuildUserCompanyPredicate(ParameterExpression user)
    {
        var context = Expression.Constant(this, typeof(AppDbContext));
        var companyMembership = Expression.Parameter(typeof(UserCompany), "companyMembership");
        var directCompanyId = Expression.Property(companyMembership, nameof(UserCompany.CompanyId));
        var directCompanyIds = Expression.Property(context, nameof(CurrentCompanyIds));
        var directInScope = Expression.Call(typeof(Enumerable), nameof(Enumerable.Contains), [typeof(Guid)], directCompanyIds, directCompanyId);
        var companyAny = Expression.Call(typeof(Enumerable), nameof(Enumerable.Any), [typeof(UserCompany)],
            Expression.Property(user, nameof(User.Companies)), Expression.Lambda(directInScope, companyMembership));

        var branchMembership = Expression.Parameter(typeof(UserBranch), "branchMembership");
        var branchCompanyId = Expression.Property(branchMembership, nameof(UserBranch.CompanyId));
        var branchId = Expression.Property(branchMembership, nameof(UserBranch.BranchId));
        var branchPair = Expression.AndAlso(
            Expression.Call(typeof(Enumerable), nameof(Enumerable.Contains), [typeof(Guid)], Expression.Property(context, nameof(CurrentCompanyIds)), branchCompanyId),
            Expression.Call(typeof(Enumerable), nameof(Enumerable.Contains), [typeof(Guid)], Expression.Property(context, nameof(CurrentBranchIds)), branchId));
        var branchAny = Expression.Call(typeof(Enumerable), nameof(Enumerable.Any), [typeof(UserBranch)],
            Expression.Property(user, nameof(User.Branches)), Expression.Lambda(branchPair, branchMembership));

        var warehouseMembership = Expression.Parameter(typeof(UserWarehouse), "warehouseMembership");
        var warehouseCompanyId = Expression.Property(warehouseMembership, nameof(UserWarehouse.CompanyId));
        var warehouseId = Expression.Property(warehouseMembership, nameof(UserWarehouse.WarehouseId));
        var warehousePair = Expression.AndAlso(
            Expression.Call(typeof(Enumerable), nameof(Enumerable.Contains), [typeof(Guid)], Expression.Property(context, nameof(CurrentCompanyIds)), warehouseCompanyId),
            Expression.Call(typeof(Enumerable), nameof(Enumerable.Contains), [typeof(Guid)], Expression.Property(context, nameof(CurrentWarehouseIds)), warehouseId));
        var warehouseAny = Expression.Call(typeof(Enumerable), nameof(Enumerable.Any), [typeof(UserWarehouse)],
            Expression.Property(user, nameof(User.Warehouses)), Expression.Lambda(warehousePair, warehouseMembership));

        var anyAuthorizedAssignment = Expression.OrElse(companyAny, Expression.OrElse(branchAny, warehouseAny));
        return Expression.OrElse(Expression.Property(context, nameof(IsSystemContext)), anyAuthorizedAssignment);
    }

    private void EnforceScopeBoundaries()
    {
        if (IsSystemContext) return;
        foreach (var entry in ChangeTracker.Entries<BaseEntity>().Where(x => x.State is EntityState.Added or EntityState.Modified or EntityState.Deleted))
        {
            var databaseValues = entry.State == EntityState.Added ? null : entry.GetDatabaseValues();
            ValidateScopeEntry(entry, databaseValues);
        }
    }

    private async Task EnforceScopeBoundariesAsync(CancellationToken cancellationToken)
    {
        if (IsSystemContext) return;
        cancellationToken.ThrowIfCancellationRequested();
        foreach (var entry in ChangeTracker.Entries<BaseEntity>().Where(x => x.State is EntityState.Added or EntityState.Modified or EntityState.Deleted))
        {
            var databaseValues = entry.State == EntityState.Added ? null : await entry.GetDatabaseValuesAsync(cancellationToken);
            if (entry.Entity is UserBranch branchAssignment
                && !ChangeTracker.Entries<User>().Any(x => x.Entity.Id == branchAssignment.UserId && x.State != EntityState.Deleted)
                && !await UserCompanies.IgnoreQueryFilters().AnyAsync(link => link.UserId == branchAssignment.UserId && link.CompanyId == branchAssignment.CompanyId && !link.IsDeleted, cancellationToken))
                throw new ScopeForbiddenException();
            if (entry.Entity is UserWarehouse warehouseAssignment
                && !ChangeTracker.Entries<User>().Any(x => x.Entity.Id == warehouseAssignment.UserId && x.State != EntityState.Deleted)
                && !await UserCompanies.IgnoreQueryFilters().AnyAsync(link => link.UserId == warehouseAssignment.UserId && link.CompanyId == warehouseAssignment.CompanyId && !link.IsDeleted, cancellationToken))
                throw new ScopeForbiddenException();
            if (entry.Entity is User user)
            {
                if (entry.State == EntityState.Added)
                {
                    var hasAuthorizedMembership = ChangeTracker.Entries<UserCompany>()
                        .Any(link => link.State == EntityState.Added && link.Entity.UserId == user.Id && currentUser.CompanyIds.Contains(link.Entity.CompanyId));
                    if (!hasAuthorizedMembership) throw new ScopeForbiddenException();
                }
                else if (!IsAuthenticationCounterOnly(entry) && !IsOwnPasswordChange(entry, user)
                    && !await UserCompanies.IgnoreQueryFilters().AnyAsync(link => link.UserId == user.Id && currentUser.CompanyIds.Contains(link.CompanyId), cancellationToken))
                    throw new ScopeForbiddenException();
                continue;
            }
            ValidateScopeEntry(entry, databaseValues);
        }
    }

    private static bool IsAuthenticationCounterOnly(Microsoft.EntityFrameworkCore.ChangeTracking.EntityEntry entry)
    {
        if (entry.State != EntityState.Modified) return false;
        var allowed = new HashSet<string>(StringComparer.Ordinal)
        {
            nameof(User.FailedLoginCount), nameof(User.LockoutEndUtc), nameof(BaseEntity.UpdatedAt), nameof(BaseEntity.UpdatedBy)
        };
        var changed = entry.Properties.Where(property => property.IsModified).Select(property => property.Metadata.Name);
        return changed.Any() && changed.All(allowed.Contains);
    }

    /// <summary>
    /// A user setting their own password (tasks20 T012). The password-change token carries no company scope, so this is the
    /// one user update allowed without a shared company: only the caller's own row, and only the password fields.
    /// </summary>
    private bool IsOwnPasswordChange(Microsoft.EntityFrameworkCore.ChangeTracking.EntityEntry entry, User user)
    {
        if (entry.State != EntityState.Modified || !Guid.TryParse(currentUser.UserId, out var callerId) || callerId != user.Id) return false;
        var allowed = new HashSet<string>(StringComparer.Ordinal)
        {
            nameof(User.PasswordHash), nameof(User.PasswordChangedAtUtc), nameof(User.MustChangePassword),
            nameof(User.FailedLoginCount), nameof(User.LockoutEndUtc), nameof(BaseEntity.UpdatedAt), nameof(BaseEntity.UpdatedBy)
        };
        var changed = entry.Properties.Where(property => property.IsModified).Select(property => property.Metadata.Name);
        return changed.Any() && changed.All(allowed.Contains);
    }

    private void ValidateScopeEntry(Microsoft.EntityFrameworkCore.ChangeTracking.EntityEntry entry, Microsoft.EntityFrameworkCore.ChangeTracking.PropertyValues? databaseValues)
    {
        var isNew = entry.State == EntityState.Added;
        if (!isNew && databaseValues is null) throw new ScopeForbiddenException();

        if (entry.Entity is User user)
        {
            if (isNew)
            {
                var hasAuthorizedMembership = ChangeTracker.Entries<UserCompany>()
                    .Any(link => link.State == EntityState.Added && link.Entity.UserId == user.Id && currentUser.CompanyIds.Contains(link.Entity.CompanyId));
                if (!hasAuthorizedMembership) throw new ScopeForbiddenException();
            }
            else if (!IsAuthenticationCounterOnly(entry) && !IsOwnPasswordChange(entry, user)
                && !UserCompanies.IgnoreQueryFilters().Any(link => link.UserId == user.Id && currentUser.CompanyIds.Contains(link.CompanyId)))
                throw new ScopeForbiddenException();
            return;
        }

        if (entry.Entity is Company)
        {
            if (isNew && AllowCompanyCreation) return;
            ValidateScopeProperty(entry, databaseValues, nameof(Company.Id), currentUser.CompanyIds, isNew, compareOriginal: !isNew);
            return;
        }
        if (entry.Entity is Branch branch)
        {
            if (isNew)
                ValidateScopeProperty(entry, databaseValues, nameof(Branch.CompanyId), currentUser.CompanyIds, true);
            else
            {
                if (!currentUser.CompanyBranchScopes.Contains((branch.CompanyId, branch.Id))) throw new ScopeForbiddenException();
                ValidateStoredProperty(entry, databaseValues, nameof(Branch.CompanyId));
                ValidateStoredProperty(entry, databaseValues, nameof(Branch.Id));
            }
            return;
        }

        if (entry.Entity is ICompanyScoped companyScoped && entry.Entity is not IBranchScoped && entry.Entity is not IWarehouseScoped)
            ValidateScopeProperty(entry, databaseValues, nameof(ICompanyScoped.CompanyId), currentUser.CompanyIds, isNew);
        if (entry.Entity is UserCompany userCompany && !currentUser.CompanyIds.Contains(userCompany.CompanyId))
            throw new ScopeForbiddenException();
        if (entry.Entity is UserBranch branchAssignment
            && !IsTrackedOrPersistedUserInCompany(branchAssignment.UserId, branchAssignment.CompanyId))
            throw new ScopeForbiddenException();
        if (entry.Entity is UserWarehouse warehouseAssignment
            && !IsTrackedOrPersistedUserInCompany(warehouseAssignment.UserId, warehouseAssignment.CompanyId))
            throw new ScopeForbiddenException();
        if (entry.Entity is IBranchScoped branchScoped)
        {
            if (!currentUser.CompanyBranchScopes.Contains((branchScoped.CompanyId, branchScoped.BranchId))) throw new ScopeForbiddenException();
            if (!isNew)
            {
                ValidateStoredProperty(entry, databaseValues, nameof(IBranchScoped.BranchId));
                ValidateStoredProperty(entry, databaseValues, nameof(IBranchScoped.CompanyId));
            }
        }
        if (entry.Entity is IWarehouseScoped warehouseScoped && entry.Entity is not Warehouse)
        {
            if (!currentUser.CompanyWarehouseScopes.Contains((warehouseScoped.CompanyId, warehouseScoped.WarehouseId))) throw new ScopeForbiddenException();
            if (!isNew)
            {
                ValidateStoredProperty(entry, databaseValues, nameof(IWarehouseScoped.WarehouseId));
                ValidateStoredProperty(entry, databaseValues, nameof(IWarehouseScoped.CompanyId));
            }
        }

        if (entry.Entity is Warehouse warehouse)
        {
            if (isNew && !currentUser.CompanyBranchScopes.Contains((warehouse.CompanyId, warehouse.BranchId)))
                throw new ScopeForbiddenException();
            if (!isNew && (!currentUser.WarehouseIds.Contains(warehouse.Id)
                || !currentUser.CompanyWarehouseScopes.Contains((warehouse.CompanyId, warehouse.Id)))) throw new ScopeForbiddenException();
            if (!isNew && (!Equals(databaseValues![nameof(Warehouse.CompanyId)], warehouse.CompanyId)
                || !Equals(databaseValues[nameof(Warehouse.BranchId)], warehouse.BranchId)
                || !Equals(databaseValues[nameof(Warehouse.Id)], warehouse.Id))) throw new ScopeForbiddenException();
        }
    }

    private bool IsTrackedOrPersistedUserInCompany(Guid userId, Guid companyId)
    {
        return ChangeTracker.Entries<UserCompany>().Any(entry => entry.Entity.UserId == userId
                && entry.Entity.CompanyId == companyId && entry.State != EntityState.Deleted && !entry.Entity.IsDeleted)
            || UserCompanies.IgnoreQueryFilters().Any(link => link.UserId == userId && link.CompanyId == companyId && !link.IsDeleted);
    }

    private static void ValidateStoredProperty(
        Microsoft.EntityFrameworkCore.ChangeTracking.EntityEntry entry,
        Microsoft.EntityFrameworkCore.ChangeTracking.PropertyValues? databaseValues,
        string propertyName)
    {
        var current = entry.Property(propertyName).CurrentValue;
        var original = entry.Property(propertyName).OriginalValue;
        var stored = databaseValues?[propertyName];
        if (stored is not Guid storedId || storedId == Guid.Empty || !Equals(current, stored) || !Equals(original, stored))
            throw new ScopeForbiddenException();
    }

    private static void ValidateScopeProperty(
        Microsoft.EntityFrameworkCore.ChangeTracking.EntityEntry entry,
        Microsoft.EntityFrameworkCore.ChangeTracking.PropertyValues? databaseValues,
        string propertyName,
        IReadOnlyCollection<Guid> allowed,
        bool isNew,
        bool compareOriginal = false)
    {
        var current = entry.Property(propertyName).CurrentValue;
        var original = entry.Property(propertyName).OriginalValue;
        if (current is not Guid currentId || currentId == Guid.Empty || !allowed.Contains(currentId))
            throw new ScopeForbiddenException();
        if (isNew) return;
        var stored = databaseValues?[propertyName];
        if (stored is not Guid storedId || !allowed.Contains(storedId) || !Equals(current, stored))
            throw new ScopeForbiddenException();
        if (compareOriginal && !Equals(original, stored)) throw new ScopeForbiddenException();
    }
}
