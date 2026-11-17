using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.MasterData;

/// <summary>
/// Olfactory fragrance attributes for perfume items (Family, Top/Middle/Base Notes, Season, Occasion).
/// </summary>
public sealed class FragranceAttribute : BaseEntity
{
    private FragranceAttribute() { }

    public FragranceAttribute(
        Guid itemId,
        string family,
        string? topNotes,
        string? middleNotes,
        string? baseNotes,
        string? season,
        string? occasion,
        string? description = null)
    {
        ItemId = itemId;
        Family = family.Trim();
        TopNotes = string.IsNullOrWhiteSpace(topNotes) ? null : topNotes.Trim();
        MiddleNotes = string.IsNullOrWhiteSpace(middleNotes) ? null : middleNotes.Trim();
        BaseNotes = string.IsNullOrWhiteSpace(baseNotes) ? null : baseNotes.Trim();
        Season = string.IsNullOrWhiteSpace(season) ? null : season.Trim();
        Occasion = string.IsNullOrWhiteSpace(occasion) ? null : occasion.Trim();
        Description = string.IsNullOrWhiteSpace(description) ? null : description.Trim();
    }

    public Guid ItemId { get; private set; }
    public Item? Item { get; private set; }

    public string Family { get; private set; } = string.Empty;
    public string? TopNotes { get; private set; }
    public string? MiddleNotes { get; private set; }
    public string? BaseNotes { get; private set; }
    public string? Season { get; private set; }
    public string? Occasion { get; private set; }
    public string? Description { get; private set; }

    public void Update(
        string family,
        string? topNotes,
        string? middleNotes,
        string? baseNotes,
        string? season,
        string? occasion,
        string? description)
    {
        Family = family.Trim();
        TopNotes = string.IsNullOrWhiteSpace(topNotes) ? null : topNotes.Trim();
        MiddleNotes = string.IsNullOrWhiteSpace(middleNotes) ? null : middleNotes.Trim();
        BaseNotes = string.IsNullOrWhiteSpace(baseNotes) ? null : baseNotes.Trim();
        Season = string.IsNullOrWhiteSpace(season) ? null : season.Trim();
        Occasion = string.IsNullOrWhiteSpace(occasion) ? null : occasion.Trim();
        Description = string.IsNullOrWhiteSpace(description) ? null : description.Trim();
    }
}
