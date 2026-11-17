namespace PerfumexWms.Application.Inventory;

// 7.1 Stock Posting Contracts (P7-06..P7-11)
public sealed record PostStockItemRequest(
    Guid ItemId,
    decimal Quantity,
    Guid UomId,
    Guid? ProductVariantId = null,
    Guid? BatchId = null,
    Guid? SerialId = null,
    string? SerialNumber = null,
    Guid? FromWarehouseId = null,
    Guid? ToWarehouseId = null,
    Guid? FromLocationId = null,
    Guid? ToLocationId = null,
    Guid? FromStockStatusId = null,
    Guid? ToStockStatusId = null,
    Guid? FromProductConditionId = null,
    Guid? ToProductConditionId = null,
    string? PackagingUnit = null,
    string? Reason = null,
    string? Notes = null,
    string? TransactionType = null)
{
    // ReceivingService constructor
    public PostStockItemRequest(
        Guid itemId,
        Guid destinationLocationId,
        decimal quantity,
        Guid uomId,
        Guid? productVariantId,
        Guid? batchId,
        Guid? serialId,
        Guid? stockStatusId = null,
        string? notes = null)
        : this(
            ItemId: itemId,
            Quantity: quantity,
            UomId: uomId,
            ProductVariantId: productVariantId,
            BatchId: batchId,
            SerialId: serialId,
            ToLocationId: destinationLocationId != Guid.Empty ? destinationLocationId : null,
            ToStockStatusId: stockStatusId,
            Notes: notes)
    {
    }

    // SupplierReturnService constructor
    public PostStockItemRequest(
        Guid itemId,
        Guid sourceLocationId,
        decimal quantity,
        Guid uomId,
        Guid? productVariantId,
        Guid? batchId,
        Guid? serialId,
        string? notes = null)
        : this(
            ItemId: itemId,
            Quantity: quantity,
            UomId: uomId,
            ProductVariantId: productVariantId,
            BatchId: batchId,
            SerialId: serialId,
            FromLocationId: sourceLocationId != Guid.Empty ? sourceLocationId : null,
            Notes: notes)
    {
    }

    // TransferService constructor
    public PostStockItemRequest(
        Guid itemId,
        Guid? productVariantId,
        Guid? batchId,
        Guid? serialId,
        Guid? fromStockStatusId,
        Guid? fromProductConditionId,
        Guid uomId,
        decimal quantity,
        Guid? fromLocationId,
        Guid? toLocationId,
        string? Notes = null)
        : this(
            ItemId: itemId,
            Quantity: quantity,
            UomId: uomId,
            ProductVariantId: productVariantId,
            BatchId: batchId,
            SerialId: serialId,
            FromStockStatusId: fromStockStatusId,
            FromProductConditionId: fromProductConditionId,
            FromLocationId: fromLocationId,
            ToLocationId: toLocationId,
            Notes: Notes)
    {
    }
}

public sealed record PostStockRequest(
    string TransactionNumber,
    string TransactionType, // Receipt, Issue, Transfer, Relocation, Adjustment, StatusChange
    string? DocumentType = null,
    string? DocumentRef = null,
    string? Reason = null,
    string? ApprovalRef = null,
    string? Notes = null,
    bool AllowNegativeStockOverride = false,
    List<PostStockItemRequest>? Items = null)
{
    // TransferService constructor
    public PostStockRequest(
        Guid warehouseId,
        string transactionType,
        string transactionNumber,
        List<PostStockItemRequest>? items,
        string? Reason = null,
        string? Notes = null)
        : this(
            TransactionNumber: transactionNumber,
            TransactionType: transactionType,
            DocumentType: transactionType,
            DocumentRef: transactionNumber,
            Reason: Reason,
            Notes: Notes,
            Items: items)
    {
    }
}

public sealed record PostStockTransactionRequest(
    Guid WarehouseId,
    string TransactionType,
    string DocumentRef,
    List<PostStockItemRequest> Items,
    string? reason = null,
    string? notes = null,
    object? approvalRef = null)
{
    public static implicit operator PostStockRequest(PostStockTransactionRequest r) =>
        new(
            TransactionNumber: $"TXN-{Guid.NewGuid():N}"[..12].ToUpperInvariant(),
            TransactionType: r.TransactionType,
            DocumentType: r.TransactionType,
            DocumentRef: r.DocumentRef,
            Reason: r.reason,
            Notes: r.notes,
            ApprovalRef: r.approvalRef?.ToString(),
            Items: r.Items);
}

public sealed record StockPostingResultDto(
    Guid TransactionId,
    string TransactionNumber,
    string Status,
    int MovementsCount,
    int LedgerEntriesCount,
    DateTime Timestamp,
    string? Message = null);

public sealed record ReverseTransactionRequest(
    string Reason,
    string? ApprovalRef = null,
    string? Notes = null);

// 7.2 Stock Views & Status Contracts (P7-13..P7-18)
public sealed record StockOverviewFilter(
    Guid? WarehouseId = null,
    Guid? LocationId = null,
    Guid? BrandId = null,
    Guid? ItemId = null,
    Guid? ProductVariantId = null,
    Guid? BatchId = null,
    string? SerialNumber = null,
    Guid? StockStatusId = null,
    string? Search = null,
    int Page = 1,
    int PageSize = 20);

public sealed record StockOverviewDto(
    Guid BalanceId,
    Guid ItemId,
    string ItemSku,
    string ItemNameEn,
    string? ItemNameAr,
    Guid? BrandId,
    string? BrandName,
    Guid? ProductVariantId,
    string? VariantSku,
    Guid WarehouseId,
    string WarehouseName,
    Guid LocationId,
    string LocationBarcode,
    Guid? BatchId,
    string? BatchNumber,
    DateTime? ExpiryDate,
    Guid? SerialId,
    string? SerialNumber,
    Guid UomId,
    string UomCode,
    Guid StockStatusId,
    string StockStatusCode,
    string StockStatusName,
    bool IsAvailableStatus,
    Guid? ProductConditionId,
    string? ConditionName,
    decimal OnHandQuantity,
    decimal ReservedQuantity,
    decimal AvailableQuantity,
    decimal QuarantinedQuantity,
    decimal DamagedQuantity,
    decimal InTransitQuantity);

public sealed record StockLedgerFilter(
    Guid? WarehouseId = null,
    Guid? LocationId = null,
    Guid? ItemId = null,
    string? Sku = null,
    DateTime? FromDate = null,
    DateTime? ToDate = null,
    string? TransactionType = null,
    string? DocumentRef = null,
    int Page = 1,
    int PageSize = 20);

public sealed record StockLedgerDto(
    Guid Id,
    Guid TransactionId,
    string TransactionNumber,
    string TransactionType,
    string? DocumentRef,
    Guid ItemId,
    string ItemSku,
    string ItemName,
    Guid? BrandId,
    string? BrandName,
    Guid? ProductVariantId,
    string? VariantSku,
    Guid WarehouseId,
    string WarehouseName,
    Guid LocationId,
    string LocationBarcode,
    Guid? BatchId,
    string? BatchNumber,
    Guid? SerialId,
    string? SerialNumber,
    Guid StockStatusId,
    string StockStatusCode,
    Guid UomId,
    string UomCode,
    decimal QuantityDelta,
    decimal BalanceBefore,
    decimal BalanceAfter,
    DateTime Timestamp,
    string? UserId,
    string? Reason,
    string? ApprovalRef,
    bool IsReversal,
    Guid? ReversedLedgerId,
    string? Notes);

public sealed record CreateStockStatusChangeRequest(
    Guid StockBalanceId,
    Guid ToStockStatusId,
    decimal Quantity,
    string Reason,
    string? Notes = null);

public sealed record StockStatusChangeRequestDto(
    Guid Id,
    Guid StockBalanceId,
    Guid ItemId,
    string ItemSku,
    string ItemName,
    Guid WarehouseId,
    string WarehouseName,
    Guid LocationId,
    string LocationBarcode,
    Guid? BatchId,
    string? BatchNumber,
    Guid? SerialId,
    string? SerialNumber,
    Guid FromStockStatusId,
    string FromStatusName,
    Guid ToStockStatusId,
    string ToStatusName,
    decimal Quantity,
    string Reason,
    bool RequiresApproval,
    string ApprovalStatus,
    string? RequestedBy,
    DateTime RequestedAt,
    string? ApprovedBy,
    DateTime? ApprovedAt,
    string? RejectionReason,
    string? Notes);

public sealed record ApproveStockStatusRequest(
    bool Approve,
    string? RejectionReason = null,
    string? Notes = null);

public sealed record QuarantineStockDto(
    Guid BalanceId,
    Guid ItemId,
    string ItemSku,
    string ItemName,
    Guid WarehouseId,
    string WarehouseName,
    Guid LocationId,
    string LocationBarcode,
    Guid? BatchId,
    string? BatchNumber,
    DateTime? ExpiryDate,
    decimal Quantity,
    Guid UomId,
    string UomCode,
    string Reason,
    DateTime QuarantinedAt);

// 7.3 Batch, Serial, Brand Rules Contracts (P7-19..P7-25)
public sealed record BatchDto(
    Guid Id,
    string Number,
    Guid ItemId,
    string ItemSku,
    string ItemName,
    Guid? BrandId,
    string? BrandName,
    Guid? SupplierId,
    string? SupplierName,
    Guid? ManufacturerId,
    string? ManufacturerName,
    string? SupplierBatchCode,
    string? InternalBatchCode,
    DateTime? ManufacturingDate,
    DateTime? ExpiryDate,
    DateTime? ReceivingDate,
    string QcStatus,
    string Status,
    bool IsExpired,
    string? Notes);

public sealed record CreateBatchRequest(
    string Number,
    Guid ItemId,
    Guid? BrandId = null,
    Guid? SupplierId = null,
    Guid? ManufacturerId = null,
    string? SupplierBatchCode = null,
    string? InternalBatchCode = null,
    DateTime? ManufacturingDate = null,
    DateTime? ExpiryDate = null,
    DateTime? ReceivingDate = null,
    string QcStatus = "Pending",
    string Status = "Active",
    string? Notes = null);

public sealed record UpdateBatchRequest(
    string? SupplierBatchCode,
    string? InternalBatchCode,
    DateTime? ManufacturingDate,
    DateTime? ExpiryDate,
    string QcStatus,
    string Status,
    string? Notes);

public sealed record BrandBatchCodeRuleDto(
    Guid Id,
    Guid BrandId,
    string BrandName,
    string Pattern,
    string Format,
    string? Description,
    string? MfgExtractionRule,
    string? ExpiryExtractionRule,
    string Version,
    DateTime EffectiveDate,
    string ReviewStatus,
    string? ReviewedBy,
    DateTime? ReviewedAt,
    string? Notes);

public sealed record CreateBrandBatchCodeRuleRequest(
    Guid BrandId,
    string Pattern,
    string Format,
    string? Description = null,
    string? MfgExtractionRule = null,
    string? ExpiryExtractionRule = null,
    string Version = "1.0",
    DateTime? EffectiveDate = null,
    string? Notes = null);

public sealed record ParseBatchCodeRequest(
    Guid BrandId,
    string BatchCode);

public sealed record BatchParseResultDto(
    bool Success,
    string BatchCode,
    string RuleVersion,
    DateTime? ExtractedMfgDate,
    DateTime? ExtractedExpiryDate,
    string? MatchedPattern,
    string? Message,
    bool RequiresUserConfirmation = true);

public sealed record SerialDto(
    Guid Id,
    string Number,
    Guid ItemId,
    string ItemSku,
    string ItemName,
    Guid? ProductVariantId,
    string? VariantSku,
    Guid? BatchId,
    string? BatchNumber,
    string? ReceiptRef,
    Guid? WarehouseId,
    string? WarehouseName,
    Guid? LocationId,
    string? LocationBarcode,
    string Status,
    string? Notes);

public sealed record CreateSerialRequest(
    string Number,
    Guid ItemId,
    Guid? ProductVariantId = null,
    Guid? BatchId = null,
    string? ReceiptRef = null,
    Guid? WarehouseId = null,
    Guid? LocationId = null,
    string Status = "Available",
    string? Notes = null);

public sealed record SerialMovementEventDto(
    Guid MovementId,
    string Type,
    DateTime Timestamp,
    string? DocumentRef,
    string? FromLocation,
    string? ToLocation,
    string? FromStatus,
    string? ToStatus,
    string? UserId,
    string? Reason);

public sealed record SerialTrackingTimelineDto(
    SerialDto Serial,
    List<SerialMovementEventDto> History);

public sealed record BatchTraceabilityNodeDto(
    string Stage, // Receipt, Movement, Packaging, OrderDispatch, Customer
    DateTime Timestamp,
    string? DocumentRef,
    string? Location,
    decimal Quantity,
    string? Details,
    string? UserId);

public sealed record BatchTraceabilityDto(
    BatchDto Batch,
    decimal TotalReceived,
    decimal TotalOnHand,
    decimal TotalDispatched,
    List<BatchTraceabilityNodeDto> TraceabilityTimeline);

// 7.4 Expiry & Aging Contracts (P7-26..P7-29)
public sealed record AgingBucketDto(
    string BucketName, // Expired, 0-30 Days, 31-60 Days, 61-90 Days, >90 Days
    int BatchCount,
    decimal TotalQuantity,
    decimal TotalEstimatedValue);

public sealed record ExpiryDashboardDto(
    int TotalActiveBatches,
    int ExpiredBatchesCount,
    int CriticalBatchesCount, // < 30 days
    decimal TotalExpiredQuantity,
    decimal TotalCriticalQuantity,
    List<AgingBucketDto> Buckets,
    List<BatchDto> ExpiringSoonBatches);

public sealed record FefoRecommendationDto(
    Guid BatchId,
    string BatchNumber,
    DateTime? ExpiryDate,
    int DaysToExpiry,
    decimal AvailableQuantity,
    Guid LocationId,
    string LocationBarcode,
    int AllocationPriority);

// 7.5 Packaging Units Contracts (P7-30..P7-33)
public sealed record PackagingUnitDto(
    Guid Id,
    string Type,
    string Barcode,
    Guid? ParentId,
    string? ParentBarcode,
    int ChildUnitsCount,
    Guid? ItemId,
    string? ItemSku,
    string? ItemName,
    Guid? ProductVariantId,
    string? VariantSku,
    Guid? BatchId,
    string? BatchNumber,
    decimal Quantity,
    Guid UomId,
    string UomCode,
    Guid WarehouseId,
    string WarehouseName,
    Guid LocationId,
    string LocationBarcode,
    string Status,
    bool IsOpened,
    DateTime? OpenedAt,
    string? OpenedByUserId,
    string? Notes);

public sealed record CreatePalletRequest(
    string Barcode,
    Guid WarehouseId,
    Guid LocationId,
    Guid UomId,
    Guid? ItemId = null,
    Guid? BatchId = null,
    decimal Quantity = 0,
    string? Notes = null);

public sealed record AddCartonToPalletRequest(
    string CartonBarcode,
    Guid ItemId,
    Guid BatchId,
    decimal Quantity,
    Guid UomId,
    Guid? ProductVariantId = null);

public sealed record OpenCartonRequest(
    string Barcode,
    decimal PartialQuantity,
    string Reason);

public sealed record MovePackagingUnitRequest(
    string Barcode,
    Guid TargetWarehouseId,
    Guid TargetLocationId,
    string? Reason = null);

public sealed record PackagingPolicyDto(
    Guid? WarehouseId,
    bool AllowMixedPallets,
    bool AllowMixedBatches,
    bool AllowPartialCartonOpening,
    bool RequireScanToOpen,
    string? Notes);

// 7.6 Replenishment Contracts (P7-34..P7-37)
public sealed record ReplenishmentRuleDto(
    Guid Id,
    Guid WarehouseId,
    string WarehouseName,
    Guid DestinationLocationId,
    string DestinationLocationBarcode,
    Guid ItemId,
    string ItemSku,
    string ItemName,
    Guid? ProductVariantId,
    string? VariantSku,
    string Strategy,
    decimal MinQuantity,
    decimal MaxQuantity,
    decimal ReplenishQuantity,
    Guid? SourceZoneId,
    string? SourceZoneName,
    Guid? SourceLocationId,
    string? SourceLocationBarcode,
    int Priority,
    bool IsActive,
    string? Notes);

public sealed record CreateReplenishmentRuleRequest(
    Guid WarehouseId,
    Guid DestinationLocationId,
    Guid ItemId,
    string Strategy,
    decimal MinQuantity,
    decimal MaxQuantity,
    decimal ReplenishQuantity,
    Guid? ProductVariantId = null,
    Guid? SourceZoneId = null,
    Guid? SourceLocationId = null,
    int Priority = 1,
    bool IsActive = true,
    string? Notes = null);

public sealed record ReplenishmentTaskDto(
    Guid Id,
    string TaskNumber,
    Guid? RuleId,
    string Strategy,
    Guid WarehouseId,
    string WarehouseName,
    Guid SourceLocationId,
    string SourceLocationBarcode,
    Guid DestinationLocationId,
    string DestinationLocationBarcode,
    Guid ItemId,
    string ItemSku,
    string ItemName,
    Guid? ProductVariantId,
    string? VariantSku,
    Guid? BatchId,
    string? BatchNumber,
    Guid? PackagingUnitId,
    string? PackagingBarcode,
    decimal RequestedQuantity,
    decimal CompletedQuantity,
    Guid UomId,
    string UomCode,
    string Status,
    int Priority,
    string? AssignedToUserId,
    DateTime CreatedAt,
    DateTime? CompletedAt,
    string? Notes);

public sealed record ExecuteReplenishmentTaskRequest(
    Guid TaskId,
    string ScannedSourceLocation,
    string ScannedItemOrBarcode,
    string ScannedDestinationLocation,
    decimal ActualQuantity,
    Guid? BatchId = null,
    string? Notes = null);

