using PerfumexWms.Domain.Common;
using PerfumexWms.Domain.Warehouses;

namespace PerfumexWms.Domain.Outbound;

public enum ShipmentStatus
{
    Ready = 1,
    Loading = 2,
    Shipped = 3,
    Delivered = 4,
    Cancelled = 5
}

public sealed class Shipment : BaseEntity
{
    private Shipment() { }

    public Shipment(
        string shipmentNumber,
        Guid salesOrderId,
        Guid warehouseId,
        string? carrier = null,
        string? trackingNumber = null,
        string? shippingMethod = null,
        string? destinationAddress = null)
    {
        if (string.IsNullOrWhiteSpace(shipmentNumber)) throw new ArgumentException("Shipment number is required.", nameof(shipmentNumber));
        if (salesOrderId == Guid.Empty) throw new ArgumentException("Sales Order ID is required.", nameof(salesOrderId));
        if (warehouseId == Guid.Empty) throw new ArgumentException("Warehouse ID is required.", nameof(warehouseId));

        ShipmentNumber = shipmentNumber.Trim().ToUpperInvariant();
        SalesOrderId = salesOrderId;
        WarehouseId = warehouseId;
        Carrier = carrier;
        TrackingNumber = trackingNumber;
        ShippingMethod = shippingMethod;
        DestinationAddress = destinationAddress;
        Status = ShipmentStatus.Ready;
    }

    public string ShipmentNumber { get; private set; } = string.Empty;
    public Guid SalesOrderId { get; private set; }
    public SalesOrder? SalesOrder { get; private set; }
    public Guid WarehouseId { get; private set; }
    public Warehouse? Warehouse { get; private set; }
    public string? Carrier { get; private set; }
    public string? TrackingNumber { get; private set; }
    public string? ShippingMethod { get; private set; }
    public string? DestinationAddress { get; private set; }
    public ShipmentStatus Status { get; private set; }
    public int TotalPackages { get; private set; }
    public decimal TotalWeight { get; private set; }
    public Guid? ConsolidationId { get; private set; }
    public DateTimeOffset? ShippedAt { get; private set; }
    public DateTimeOffset? DeliveredAt { get; private set; }

    public void AssignConsolidation(Guid consolidationId)
    {
        ConsolidationId = consolidationId;
    }

    public void UpdatePackageCount(int packages, decimal weight)
    {
        TotalPackages = packages;
        TotalWeight = weight;
    }

    public void StartLoading() => Status = ShipmentStatus.Loading;

    public void MarkShipped()
    {
        Status = ShipmentStatus.Shipped;
        ShippedAt = DateTimeOffset.UtcNow;
    }

    public void MarkDelivered()
    {
        Status = ShipmentStatus.Delivered;
        DeliveredAt = DateTimeOffset.UtcNow;
    }
}

public sealed class ShipmentConsolidation : BaseEntity
{
    private ShipmentConsolidation() { }

    public ShipmentConsolidation(string consolidationNumber, string carrier, string? destinationHub = null)
    {
        ConsolidationNumber = consolidationNumber.Trim().ToUpperInvariant();
        Carrier = carrier;
        DestinationHub = destinationHub;
        Status = "Open";
    }

    public string ConsolidationNumber { get; private set; } = string.Empty;
    public string Carrier { get; private set; } = string.Empty;
    public string? DestinationHub { get; private set; }
    public string Status { get; private set; }

    public void Close() => Status = "Closed";
    public void Dispatch() => Status = "Dispatched";
}

public sealed class PartialShipmentRecord : BaseEntity
{
    private PartialShipmentRecord() { }

    public PartialShipmentRecord(
        Guid salesOrderId,
        Guid shipmentId,
        decimal shippedQuantity,
        decimal remainingQuantity,
        string? backorderReference = null)
    {
        SalesOrderId = salesOrderId;
        ShipmentId = shipmentId;
        ShippedQuantity = shippedQuantity;
        RemainingQuantity = remainingQuantity;
        BackorderReference = backorderReference;
    }

    public Guid SalesOrderId { get; private set; }
    public Guid ShipmentId { get; private set; }
    public decimal ShippedQuantity { get; private set; }
    public decimal RemainingQuantity { get; private set; }
    public string? BackorderReference { get; private set; }
}

public sealed class Dispatch : BaseEntity
{
    private Dispatch() { }

    public Dispatch(
        string dispatchNumber,
        Guid shipmentId,
        string vehicleNumber,
        string driverName,
        string? driverPhone = null,
        string? sealNumber = null,
        string? dispatchedBy = null)
    {
        DispatchNumber = dispatchNumber.Trim().ToUpperInvariant();
        ShipmentId = shipmentId;
        VehicleNumber = vehicleNumber.Trim();
        DriverName = driverName.Trim();
        DriverPhone = driverPhone;
        SealNumber = sealNumber;
        DispatchedBy = dispatchedBy;
        DispatchedAt = DateTimeOffset.UtcNow;
    }

    public string DispatchNumber { get; private set; } = string.Empty;
    public Guid ShipmentId { get; private set; }
    public Shipment? Shipment { get; private set; }
    public string VehicleNumber { get; private set; } = string.Empty;
    public string DriverName { get; private set; } = string.Empty;
    public string? DriverPhone { get; private set; }
    public string? SealNumber { get; private set; }
    public DateTimeOffset DispatchedAt { get; private set; }
    public string? DispatchedBy { get; private set; }
}

public sealed class LoadingSession : BaseEntity
{
    private LoadingSession() { }

    public LoadingSession(
        string sessionNumber,
        Guid shipmentId,
        string vehicleNumber,
        int totalExpectedPackages)
    {
        SessionNumber = sessionNumber.Trim().ToUpperInvariant();
        ShipmentId = shipmentId;
        VehicleNumber = vehicleNumber.Trim();
        TotalExpectedPackages = totalExpectedPackages;
        Status = "Open";
    }

    public string SessionNumber { get; private set; } = string.Empty;
    public Guid ShipmentId { get; private set; }
    public Shipment? Shipment { get; private set; }
    public string VehicleNumber { get; private set; } = string.Empty;
    public int TotalExpectedPackages { get; private set; }
    public int TotalLoadedPackages { get; private set; }
    public string Status { get; private set; }
    public string? Notes { get; private set; }

    /// <summary>The package barcodes scanned onto the truck, one per line (tasks20 T142): a package counts once.</summary>
    public string LoadedBarcodes { get; private set; } = string.Empty;

    public void IncrementLoaded()
    {
        TotalLoadedPackages++;
    }

    /// <summary>Records one package on the truck; false when it was already scanned.</summary>
    public bool Load(string barcode)
    {
        var code = barcode.Trim().ToUpperInvariant();
        var loaded = LoadedBarcodes.Split('\n', StringSplitOptions.RemoveEmptyEntries);
        if (loaded.Contains(code)) return false;
        LoadedBarcodes = string.Join('\n', loaded.Append(code));
        TotalLoadedPackages = loaded.Length + 1;
        return true;
    }

    /// <summary>True only when the session is closed and every expected package, and nothing else, was scanned.</summary>
    public bool FullyMatched => Status == "Completed" && TotalExpectedPackages > 0 && TotalLoadedPackages == TotalExpectedPackages;

    public void Close()
    {
        Status = TotalLoadedPackages == TotalExpectedPackages ? "Completed" : "Discrepancy";
    }
}

public sealed class DeliveryConfirmation : BaseEntity
{
    private DeliveryConfirmation() { }

    public DeliveryConfirmation(
        Guid shipmentId,
        string status,
        string? receivedBy = null,
        DateTimeOffset? deliveryDate = null,
        string? proofOfDeliveryNotes = null,
        string? carrierStatusUpdate = null)
    {
        ShipmentId = shipmentId;
        Status = status;
        ReceivedBy = receivedBy;
        DeliveryDate = deliveryDate ?? DateTimeOffset.UtcNow;
        ProofOfDeliveryNotes = proofOfDeliveryNotes;
        CarrierStatusUpdate = carrierStatusUpdate;
    }

    /// <summary>The proof of delivery (a photo or a signature image) as an uploaded document (tasks20 T145, F51).</summary>
    public Guid? ProofDocumentId { get; private set; }
    public void AttachProof(Guid documentId) => ProofDocumentId = documentId;
    public Guid ShipmentId { get; private set; }
    public Shipment? Shipment { get; private set; }
    public string Status { get; private set; } = "Delivered";
    public string? ReceivedBy { get; private set; }
    public DateTimeOffset DeliveryDate { get; private set; }
    public string? ProofOfDeliveryNotes { get; private set; }
    public string? CarrierStatusUpdate { get; private set; }
}
