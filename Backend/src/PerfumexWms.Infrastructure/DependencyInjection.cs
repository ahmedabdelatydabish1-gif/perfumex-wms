using PerfumexWms.Application.Tasks;
using PerfumexWms.Application.Outbound;
using PerfumexWms.Application.Inbound;
using PerfumexWms.Application.Quality;
using PerfumexWms.Application.Inventory;
using PerfumexWms.Application.MasterData;
using PerfumexWms.Infrastructure.Services;
using PerfumexWms.Application.Reference;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.AspNetCore.Authorization;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Defaults;
using PerfumexWms.Application.Drafts;
using PerfumexWms.Application.Idempotency;
using PerfumexWms.Application.Lookups;
using PerfumexWms.Application.QuickCreate;
using PerfumexWms.Application.Templates;
using PerfumexWms.Infrastructure.Defaults;
using PerfumexWms.Infrastructure.Drafts;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Lookups;
using PerfumexWms.Infrastructure.Persistence;
using PerfumexWms.Infrastructure.Persistence.Idempotency;
using PerfumexWms.Infrastructure.Persistence.Repositories;
using PerfumexWms.Infrastructure.Seeding;
using PerfumexWms.Infrastructure.Templates;

namespace PerfumexWms.Infrastructure;

public static class DependencyInjection
{
    public const string ConnectionStringName = "Default";

    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        var connectionString = configuration.GetConnectionString(ConnectionStringName);
        if (string.IsNullOrWhiteSpace(connectionString))
        {
            throw new InvalidOperationException(
                "ConnectionStrings:Default is not configured. Set it in appsettings for this environment " +
                "or through the ConnectionStrings__Default environment variable.");
        }

        services.AddScoped<AuditTrailInterceptor>();
        services.AddDbContext<AppDbContext>((serviceProvider, options) => options.UseSqlServer(connectionString, sql => sql.UseQuerySplittingBehavior(QuerySplittingBehavior.SplitQuery))
            .ConfigureWarnings(warnings => warnings.Ignore(SqlServerEventId.SavepointsDisabledBecauseOfMARS))
            .AddInterceptors(serviceProvider.GetRequiredService<AuditTrailInterceptor>()));
        services.Configure<PasswordSecurityOptions>(configuration.GetSection(PasswordSecurityOptions.SectionName));
        services.AddSingleton<PasswordSecurityService>();
        services.AddScoped<PasswordResetService>();
        services.AddScoped<PasswordLoginService>();
        services.AddScoped<PasswordChangeService>();
        services.AddHttpContextAccessor();
        services.AddScoped<ICurrentUser, HttpCurrentUser>();
        services.Configure<JwtOptions>(configuration.GetSection(JwtOptions.SectionName));
        services.Configure<PerfumexWms.Application.Outbound.SalesOptions>(configuration.GetSection(PerfumexWms.Application.Outbound.SalesOptions.SectionName));
        services.Configure<MfaOptions>(configuration.GetSection(MfaOptions.SectionName));
        services.Configure<MyDefaultsOptions>(configuration.GetSection(MyDefaultsOptions.SectionName));
        services.AddSingleton<MfaCryptography>();
        services.AddScoped<MfaService>();
        services.AddMemoryCache();
        services.AddScoped<IPermissionAuthorizer, CachedPermissionAuthorizer>();
        services.AddScoped<TokenService>();
        services.AddScoped<RefreshTokenService>();
        services.AddScoped<UserSessionService>();
        services.AddSingleton<IUnusualActivityAlertHook, LoggingUnusualActivityAlertHook>();
        services.AddScoped(typeof(IRepository<>), typeof(Repository<>));
        services.AddScoped<IUnitOfWork, UnitOfWork>();
        services.AddScoped<IIdempotencyStore, EfIdempotencyStore>();

        // Lookups (permission and scope are enforced by EntityLookupProvider), company resolution and per-user data.
        services.AddScoped<IActiveCompanyResolver, ActiveCompanyResolver>();
        services.AddLookupProvider<WarehouseLookupProvider>();
        services.AddLookupProvider<CompanyLookupProvider>();
        services.AddLookupProvider<BranchLookupProvider>();
        services.AddLookupProvider<UserLookupProvider>();
        services.AddLookupProvider<CountryLookupProvider>();
        services.AddLookupProvider<CurrencyLookupProvider>();
        services.AddLookupProvider<ManufacturerLookupProvider>();
        services.AddLookupProvider<UomLookupProvider>();
        services.AddLookupProvider<ProductTypeLookupProvider>();
        services.AddLookupProvider<TrackingMethodLookupProvider>();
        services.AddLookupProvider<CategoryLookupProvider>();
        services.AddLookupProvider<BrandLookupProvider>();
        services.AddLookupProvider<ItemLookupProvider>();
        services.AddLookupProvider<VariantLookupProvider>();

        services.AddLookupProvider<ProductConditionLookupProvider>();
        services.AddLookupProvider<GiftSetLookupProvider>();
        services.AddLookupProvider<CustomerLookupProvider>();
        services.AddLookupProvider<SupplierLookupProvider>();
        services.AddLookupProvider<StockStatusLookupProvider>();
        services.AddScoped<PerfumexWms.Application.Barcodes.IBarcodeService, PerfumexWms.Infrastructure.Barcodes.BarcodeService>();
        services.AddScoped<PerfumexWms.Infrastructure.Warehouses.ICapacityService, PerfumexWms.Infrastructure.Warehouses.CapacityService>();
        services.AddScoped<PerfumexWms.Infrastructure.Warehouses.IStorageCompatibilityEngine, PerfumexWms.Infrastructure.Warehouses.StorageCompatibilityEngine>();
        services.AddScoped<PerfumexWms.Infrastructure.Warehouses.IRestrictedLocationService, PerfumexWms.Infrastructure.Warehouses.RestrictedLocationService>();
        services.AddScoped<IQuickCreator<QuickCreateCategoryRequest>, CategoryQuickCreator>();
        services.AddScoped<IQuickCreator<QuickCreateBrandRequest>, BrandQuickCreator>();
        services.AddScoped<IUomConversionService, UomConversionService>();
        services.AddScoped<IStockMovementCheckService, StockMovementCheckService>();

        // Inventory Core Services (Phase 7)
        services.AddScoped<IStockPostingService, StockPostingService>();
        services.AddScoped<IBatchService, BatchService>();
        services.AddScoped<IBatchCodeParser, BatchCodeParser>();
        services.AddScoped<ISerialService, SerialService>();
        services.AddScoped<IExpiryAndAgingService, ExpiryAndAgingService>();
        services.AddScoped<IPackagingUnitService, PackagingUnitService>();
        services.AddScoped<IReplenishmentEngine, ReplenishmentEngine>();
        services.AddScoped<IStockStatusService, StockStatusService>();

        // Inbound Services (Phase 8)
        services.AddScoped<IAsnService, AsnService>();
        services.AddScoped<IAppointmentService, AppointmentService>();
        services.AddScoped<IReceivingService, ReceivingService>();
        services.AddScoped<ICrossDockService, CrossDockService>();
        services.AddScoped<ISupplierReturnService, SupplierReturnService>();

        // Quality Control & Authenticity Services (Phase 9)
        services.AddScoped<IQcTemplateService, QcTemplateService>();
        services.AddScoped<IQcInspectionService, QcInspectionService>();
        services.AddScoped<INcrService, NcrService>();
        services.AddScoped<IAuthenticityService, AuthenticityService>();

        // Tasks, Putaway, Relocation & Transfers (Phase 10)
        services.AddScoped<ITaskEngine, TaskEngine>();
        services.AddScoped<IPutawayService, PutawayService>();
        services.AddScoped<ITransferService, TransferService>();
        services.AddScoped<IExceptionService, WarehouseExceptionService>();

        // Outbound & Sales Orders (Phase 11)
        services.AddScoped<ISalesOrderService, SalesOrderService>();
        services.AddScoped<IAllocationService, AllocationService>();
        services.AddScoped<IWavePickingService, WavePickingService>();
        services.AddScoped<IPackingKittingService, PackingKittingService>();
        services.AddScoped<IShipmentDispatchService, ShipmentDispatchService>();
        services.AddScoped<PerfumexWms.Application.PerfumeOps.IDecantingService, PerfumexWms.Infrastructure.Services.DecantingService>();
        services.AddScoped<PerfumexWms.Application.PerfumeOps.IBulkOilService, PerfumexWms.Infrastructure.Services.BulkOilService>();
        services.AddScoped<PerfumexWms.Application.Production.IProductionWarehouseService, PerfumexWms.Infrastructure.Services.ProductionWarehouseService>();
        services.AddScoped<PerfumexWms.Application.Inventory.IBatchGenealogyService, PerfumexWms.Infrastructure.Services.BatchGenealogyService>();
        services.AddScoped<PerfumexWms.Application.Inventory.IBatchQualityService, PerfumexWms.Infrastructure.Services.BatchQualityService>();
        services.AddScoped<PerfumexWms.Application.Inventory.IHazardLimitService, PerfumexWms.Infrastructure.Services.HazardLimitService>();
        services.AddScoped<PerfumexWms.Application.Returns.IReturnsService, PerfumexWms.Infrastructure.Services.CustomerReturnsService>();
        services.AddScoped<PerfumexWms.Application.Returns.IRecallService, PerfumexWms.Infrastructure.Services.RecallService>();
        services.AddScoped<PerfumexWms.Application.Counting.ICountingService, PerfumexWms.Infrastructure.Services.CountingService>();
        services.AddScoped<PerfumexWms.Application.Workflows.IApprovalService, PerfumexWms.Infrastructure.Services.ApprovalService>();
        services.AddScoped<PerfumexWms.Application.Workflows.IWorkflowEngineService, PerfumexWms.Infrastructure.Services.WorkflowEngineService>();
        services.AddScoped<PerfumexWms.Application.Documents.IDocumentService, PerfumexWms.Infrastructure.Services.DocumentService>();
        services.AddScoped<PerfumexWms.Application.Notifications.INotificationService, PerfumexWms.Infrastructure.Services.NotificationService>();
        services.AddScoped<PerfumexWms.Application.Labor.ILaborManagementService, PerfumexWms.Infrastructure.Services.LaborManagementService>();
        services.AddScoped<PerfumexWms.Application.Safety.ISafetyHseService, PerfumexWms.Infrastructure.Services.SafetyHseService>();
        services.AddScoped<PerfumexWms.Application.Integration.IIntegrationService, PerfumexWms.Infrastructure.Services.IntegrationService>();

        // Phases 20-22 Services
        services.AddScoped<PerfumexWms.Application.Reports.IReportScheduleService, PerfumexWms.Infrastructure.Services.ReportScheduleService>();
        services.AddScoped<PerfumexWms.Application.Reports.IBrdKpiService, PerfumexWms.Infrastructure.Services.BrdKpiService>();
        services.AddScoped<PerfumexWms.Application.Ai.IAiAuditService, PerfumexWms.Infrastructure.Ai.AiAuditService>();
        services.AddScoped<PerfumexWms.Application.Integration.IErpAdapter, PerfumexWms.Infrastructure.Services.SimulatedErpAdapter>();
        services.AddScoped<PerfumexWms.Application.Integration.IWebhookService, PerfumexWms.Infrastructure.Services.WebhookService>();
        services.AddHttpClient(PerfumexWms.Infrastructure.Services.WebhookService.HttpClientName, c => c.Timeout = TimeSpan.FromSeconds(10));
        services.AddScoped<PerfumexWms.Application.Safety.IComplianceRecordService, PerfumexWms.Infrastructure.Services.ComplianceRecordService>();
        services.AddScoped<PerfumexWms.Application.Vision.IVisionService, PerfumexWms.Infrastructure.Services.VisionService>();
        services.AddScoped<PerfumexWms.Application.Plans.IPlanService, PerfumexWms.Infrastructure.Services.PlanService>();
        services.AddScoped<PerfumexWms.Application.Outbound.IShippingDocumentService, PerfumexWms.Infrastructure.Services.ShippingDocumentService>();
        services.AddScoped<PerfumexWms.Application.Insights.IInsightsService, PerfumexWms.Infrastructure.Services.InsightsService>();
        services.AddScoped<PerfumexWms.Application.Quality.IQualityInsightsService, PerfumexWms.Infrastructure.Services.QualityInsightsService>();
        services.AddScoped<PerfumexWms.Application.Notifications.IMessageChannelService, PerfumexWms.Infrastructure.Services.MessageChannelService>();
        services.AddScoped<PerfumexWms.Infrastructure.Services.PackPhotoCheckService>();
        services.AddScoped<PerfumexWms.Application.Reports.IReportingService, PerfumexWms.Infrastructure.Services.ReportingService>();
        services.AddScoped<PerfumexWms.Application.Reports.IKpiEngineService, PerfumexWms.Infrastructure.Services.KpiEngineService>();
        services.AddScoped<PerfumexWms.Application.Reports.IReportExportService, PerfumexWms.Infrastructure.Services.ReportExportService>();
        services.AddScoped<PerfumexWms.Application.Platform.IConfigurationManagementService, PerfumexWms.Infrastructure.Services.ConfigurationManagementService>();
        services.AddScoped<PerfumexWms.Application.Platform.INumberingSequenceService, PerfumexWms.Infrastructure.Services.NumberingSequenceService>();
        services.AddScoped<PerfumexWms.Application.Platform.IGlobalSearchService, PerfumexWms.Infrastructure.Services.GlobalSearchService>();
        services.AddScoped<PerfumexWms.Application.Platform.ISystemHealthService, PerfumexWms.Infrastructure.Services.SystemHealthService>();
        services.AddScoped<PerfumexWms.Application.ImportExport.ITemplateGeneratorService, PerfumexWms.Infrastructure.Services.TemplateGeneratorService>();
        services.AddScoped<PerfumexWms.Application.ImportExport.IImportService, PerfumexWms.Infrastructure.Services.ImportService>();
        services.AddScoped<PerfumexWms.Application.ImportExport.IExportService, PerfumexWms.Infrastructure.Services.ExportService>();



        services.AddScoped<IQuickCreator<QuickCreateWarehouseRequest>, WarehouseQuickCreator>();
        services.AddScoped<IQuickCreator<QuickCreateManufacturerRequest>, ManufacturerQuickCreator>();
        services.AddScoped<IMyDefaultsService, MyDefaultsService>();
        services.AddScoped<IDraftService, DraftService>();
        services.AddScoped<IInputTemplateService, InputTemplateService>();

        // AI plumbing (docs/AI_HOOKUP.md, tasks20 Phase 1): flags, the ai-service client (mock or real), tools, cards, policy.
        services.Configure<Ai.AiFeaturesOptions>(configuration.GetSection(Ai.AiFeaturesOptions.SectionName));
        services.AddHttpClient<Ai.HttpAiServiceClient>((sp, client) =>
            client.Timeout = TimeSpan.FromSeconds(Math.Clamp(sp.GetRequiredService<Microsoft.Extensions.Options.IOptions<Ai.AiFeaturesOptions>>().Value.TimeoutSeconds, 1, 300)));
        services.AddScoped<PerfumexWms.Application.Ai.IAiServiceClient>(sp =>
            sp.GetRequiredService<Microsoft.Extensions.Options.IOptions<Ai.AiFeaturesOptions>>().Value.IsReal
                ? sp.GetRequiredService<Ai.HttpAiServiceClient>()
                : new Ai.MockAiServiceClient());
        services.AddScoped<PerfumexWms.Application.Warehouses.IWarehouseMapService, WarehouseMapService>();
        services.AddScoped<PerfumexWms.Application.Ai.IAiTool, Ai.Tools.StockAvailableTool>();
        services.AddScoped<PerfumexWms.Application.Ai.IAiTool, Ai.Tools.ExpirySummaryTool>();
        services.AddScoped<PerfumexWms.Application.Ai.IAiTool, Ai.Tools.ExpiryFefoListTool>();
        services.AddScoped<PerfumexWms.Application.Ai.IAiTool, Ai.Tools.BatchTraceTool>();
        services.AddScoped<PerfumexWms.Application.Ai.IAiTool, Ai.Tools.OrderSearchTool>();
        services.AddScoped<PerfumexWms.Application.Ai.IAiTool, Ai.Tools.AllocationPreviewTool>();
        services.AddScoped<PerfumexWms.Application.Ai.IAiTool, Ai.Tools.ReplenishmentEvaluateTool>();
        services.AddScoped<PerfumexWms.Application.Ai.IAiTool, Ai.Tools.WarehouseHeatmapTool>();
        services.AddScoped<PerfumexWms.Application.Ai.IAiTool, Ai.Tools.ExceptionsListTool>();
        services.AddScoped<PerfumexWms.Application.Ai.IAiTool, Ai.Tools.KpiSummaryTool>();
        services.AddScoped<PerfumexWms.Application.Ai.IAiTool, Ai.Tools.SupplierRiskTool>();
        services.AddScoped<PerfumexWms.Application.Ai.IAiTool, Ai.Tools.ItemSearchTool>();
        services.AddScoped<PerfumexWms.Application.Ai.IAiTool, Ai.Tools.CustomerSearchTool>();
        services.AddScoped<Ai.AiToolRunner>();
        services.AddScoped<PerfumexWms.Application.Ai.IAiActionHandler, Ai.Handlers.NotifySendHandler>();
        services.AddScoped<PerfumexWms.Application.Ai.IAiActionHandler, Ai.Handlers.ReplenishMoveHandler>();
        services.AddScoped<PerfumexWms.Application.Ai.IAiJobService, Ai.AiJobService>();
        services.AddScoped<PerfumexWms.Application.Ai.IAiAssistantService, Ai.AiAssistantService>();
        services.AddScoped<PerfumexWms.Application.Ai.IAiExtractService, Ai.AiExtractService>();
        services.AddScoped<PerfumexWms.Application.Ai.IDocumentFileStore, Documents.DocumentFileStore>();
        services.AddScoped<Ai.AiActionHandlerRegistry>();
        services.AddScoped<PerfumexWms.Application.Ai.IAiPolicyService, Ai.AiPolicyService>();
        services.AddScoped<PerfumexWms.Application.Ai.IAiCardService, Ai.AiCardService>();
        services.AddScoped<Ai.AiConfigService>();

        services.AddDatabaseSeeding();
        services.AddSeeder<PermissionCatalogSeeder>();
        services.AddSeeder<DefaultRoleSeeder>();
        services.AddSeeder<AdminUserSeeder>();
        services.AddSeeder<CategorySeeder>();
        services.AddSeeder<ProductConditionSeeder>();
        services.AddSeeder<StockStatusSeeder>();
        services.AddSeeder<ReferenceDataSeeder>();
        services.AddSeeder<NumberingSequenceSeeder>();
        services.AddSeeder<DemoDataSeeder>();
        services.AddSeeder<DemoOperationsSeeder>();
        services.AddSeeder<DemoWorkflowSeeder>();
        services.AddSeeder<AiSeeder>();

        return services;
    }
}
