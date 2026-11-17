using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.MasterData;

/// <summary>
/// Component of a GiftSet bundle (pointing to an Item or ProductVariant with required quantity).
/// </summary>
public sealed class GiftSetComponent : BaseEntity
{
    private GiftSetComponent() { }

    public GiftSetComponent(
        Guid giftSetDefinitionId,
        Guid itemId,
        Guid? variantId = null,
        decimal quantity = 1,
        string? notes = null)
    {
        if (quantity <= 0) throw new ArgumentOutOfRangeException(nameof(quantity), "Quantity must be greater than zero.");

        GiftSetDefinitionId = giftSetDefinitionId;
        ItemId = itemId;
        VariantId = variantId;
        Quantity = quantity;
        Notes = notes?.Trim();
    }

    public Guid GiftSetDefinitionId { get; private set; }
    public GiftSetDefinition? GiftSetDefinition { get; private set; }

    public Guid ItemId { get; private set; }
    public Item? Item { get; private set; }

    public Guid? VariantId { get; private set; }
    public ProductVariant? Variant { get; private set; }

    public decimal Quantity { get; private set; }
    public string? Notes { get; private set; }

    public void Update(decimal quantity, string? notes)
    {
        if (quantity <= 0) throw new ArgumentOutOfRangeException(nameof(quantity), "Quantity must be greater than zero.");
        Quantity = quantity;
        Notes = notes?.Trim();
    }
}
