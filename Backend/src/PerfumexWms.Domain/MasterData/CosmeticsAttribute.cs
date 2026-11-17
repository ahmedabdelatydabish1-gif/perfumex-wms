using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.MasterData;

/// <summary>
/// Specific dermatological and regulatory attributes for cosmetics products (Ingredients, Skin Type, Shade, PAO).
/// </summary>
public sealed class CosmeticsAttribute : BaseEntity
{
    private CosmeticsAttribute() { }

    public CosmeticsAttribute(
        Guid itemId,
        string? ingredients,
        string? skinType,
        string? shade,
        int? paoMonths,
        string? regulatoryDocuments = null,
        string? description = null)
    {
        ItemId = itemId;
        Ingredients = string.IsNullOrWhiteSpace(ingredients) ? null : ingredients.Trim();
        SkinType = string.IsNullOrWhiteSpace(skinType) ? null : skinType.Trim();
        Shade = string.IsNullOrWhiteSpace(shade) ? null : shade.Trim();
        PaoMonths = paoMonths;
        RegulatoryDocuments = string.IsNullOrWhiteSpace(regulatoryDocuments) ? null : regulatoryDocuments.Trim();
        Description = string.IsNullOrWhiteSpace(description) ? null : description.Trim();
    }

    public Guid ItemId { get; private set; }
    public Item? Item { get; private set; }

    public string? Ingredients { get; private set; }
    public string? SkinType { get; private set; }
    public string? Shade { get; private set; }
    public int? PaoMonths { get; private set; }
    public string? RegulatoryDocuments { get; private set; }
    public string? Description { get; private set; }

    public void Update(
        string? ingredients,
        string? skinType,
        string? shade,
        int? paoMonths,
        string? regulatoryDocuments,
        string? description)
    {
        Ingredients = string.IsNullOrWhiteSpace(ingredients) ? null : ingredients.Trim();
        SkinType = string.IsNullOrWhiteSpace(skinType) ? null : skinType.Trim();
        Shade = string.IsNullOrWhiteSpace(shade) ? null : shade.Trim();
        PaoMonths = paoMonths;
        RegulatoryDocuments = string.IsNullOrWhiteSpace(regulatoryDocuments) ? null : regulatoryDocuments.Trim();
        Description = string.IsNullOrWhiteSpace(description) ? null : description.Trim();
    }
}
