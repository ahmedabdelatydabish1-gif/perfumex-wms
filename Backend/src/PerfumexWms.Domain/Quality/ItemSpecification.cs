using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Quality;

/// <summary>
/// One limit of a raw material's specification (tasks20 T191, F06), entered by quality: e.g. specific gravity 0.985-0.995, refractive
/// index, alcohol %. A certificate of analysis is compared with these limits; a person decides on the batch.
/// </summary>
public sealed class ItemSpecification : BaseEntity
{
    private ItemSpecification() { }

    public ItemSpecification(Guid itemId, string parameter, decimal? min, decimal? max, string? unit, string? textValue)
    {
        if (string.IsNullOrWhiteSpace(parameter)) throw new ArgumentException("A parameter is required.", nameof(parameter));
        if (min == null && max == null && string.IsNullOrWhiteSpace(textValue)) throw new ArgumentException("Give a range or an expected text.");
        if (min != null && max != null && min > max) throw new ArgumentException("The minimum is above the maximum.");
        ItemId = itemId;
        Parameter = parameter.Trim();
        Min = min;
        Max = max;
        Unit = unit?.Trim();
        TextValue = textValue?.Trim();
    }

    public Guid ItemId { get; private set; }
    public string Parameter { get; private set; } = string.Empty;
    public decimal? Min { get; private set; }
    public decimal? Max { get; private set; }
    public string? Unit { get; private set; }
    /// <summary>For a non-numeric parameter (appearance, odour): the expected wording.</summary>
    public string? TextValue { get; private set; }
}
