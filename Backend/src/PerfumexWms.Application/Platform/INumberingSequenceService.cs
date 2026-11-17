namespace PerfumexWms.Application.Platform;

public interface INumberingSequenceService
{
    Task<IReadOnlyList<NumberingSequenceDto>> GetAllSequencesAsync(CancellationToken ct = default);
    Task<string> GetNextNumberAsync(string entityName, CancellationToken ct = default);
}
