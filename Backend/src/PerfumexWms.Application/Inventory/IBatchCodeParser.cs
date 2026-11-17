namespace PerfumexWms.Application.Inventory;

public interface IBatchCodeParser
{
    Task<BatchParseResultDto> ParseBatchCodeAsync(Guid brandId, string batchCode, CancellationToken cancellationToken = default);
}
