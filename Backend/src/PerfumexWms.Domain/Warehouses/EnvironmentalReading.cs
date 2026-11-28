using PerfumexWms.Domain.Common;
namespace PerfumexWms.Domain.Warehouses;

public sealed class EnvironmentalReading : BaseEntity
{
    private EnvironmentalReading()
    {
    }
    public EnvironmentalReading(Guid locationId, string readingType, decimal value, string source = "Manual", decimal? minThreshold = null, decimal? maxThreshold = null)
    {
        LocationId = locationId;
        ReadingType = readingType.Trim();
        Value = value;
        Source = source.Trim();
        MinThreshold = minThreshold;
        MaxThreshold = maxThreshold;
        RecordedAt = DateTime.UtcNow;
        IsAlert = (minThreshold.HasValue && value < minThreshold) || (maxThreshold.HasValue && value > maxThreshold);
    }
    public Guid LocationId
    {
        get; private set;
    }
    public string ReadingType { get; private set; } = string.Empty; public decimal Value
    {
        get; private set;
    }
    public string Source { get; private set; } = string.Empty; public decimal? MinThreshold
    {
        get; private set;
    }
    public decimal? MaxThreshold
    {
        get; private set;
    }
    public DateTime RecordedAt
    {
        get; private set;
    }
    public bool IsAlert
    {
        get; private set;
    }
    public string? CorrectiveAction
    {
        get; private set;
    }
    public void SetCorrectiveAction(string action) => CorrectiveAction = action.Trim();
}
