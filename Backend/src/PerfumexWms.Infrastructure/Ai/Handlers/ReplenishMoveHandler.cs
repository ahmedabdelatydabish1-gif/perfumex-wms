using System.Globalization;
using System.Text.Json;
using PerfumexWms.Application.Ai;
using PerfumexWms.Application.Inventory;

namespace PerfumexWms.Infrastructure.Ai.Handlers;

/// <summary>
/// replenish.move (tasks20 T098): refill a pick face from reserve. Params:
/// { warehouseId, itemId, fromLocationId, toLocationId, quantity, batchId?, ruleId? }; quantity is the editable one.
/// Approving creates a replenishment task, the same as the Replenishment screen does: the stock moves through the stock
/// posting service and the ledger when the operator scans source, item and destination, so the system never books stock into
/// a pick face before it is there. The person needs Replenishment.Execute, the permission of that screen. Default level Approve.
/// </summary>
public sealed class ReplenishMoveHandler(IReplenishmentEngine engine) : IAiActionHandler
{
    public string ActionType => "replenish.move";
    public string Permission => "Replenishment.Execute";

    public async Task<IReadOnlyList<string>> ValidateAsync(JsonElement parameters, CancellationToken ct)
    {
        var (request, problems) = Read(parameters);
        if (request is null) return problems;
        return await engine.ValidateTaskAsync(request, ct);
    }

    public async Task<string> ExecuteAsync(JsonElement parameters, CancellationToken ct)
    {
        var (request, problems) = Read(parameters);
        if (request is null) throw AiProblems.InvalidContract(string.Join(" ", problems));
        var task = await engine.CreateTaskAsync(request, ct);
        var quantity = request.Quantity.ToString("0.###", CultureInfo.InvariantCulture);
        return $"Replenishment task {task.TaskNumber} created: {quantity} from {task.SourceLocationBarcode} to {task.DestinationLocationBarcode}. " +
               "The stock moves when the operator scans it.";
    }

    private static (CreateReplenishmentTaskRequest? Request, List<string> Problems) Read(JsonElement p)
    {
        var problems = new List<string>();
        if (p.ValueKind != JsonValueKind.Object) return (null, ["'params' must be an object."]);
        var warehouseId = ReadGuid(p, "warehouseId", required: true, problems);
        var itemId = ReadGuid(p, "itemId", required: true, problems);
        var fromId = ReadGuid(p, "fromLocationId", required: true, problems);
        var toId = ReadGuid(p, "toLocationId", required: true, problems);
        var batchId = ReadGuid(p, "batchId", required: false, problems);
        var ruleId = ReadGuid(p, "ruleId", required: false, problems);
        decimal quantity = 0;
        if (!p.TryGetProperty("quantity", out var q) || q.ValueKind != JsonValueKind.Number || !q.TryGetDecimal(out quantity))
            problems.Add("'quantity' must be a number.");
        if (problems.Count > 0) return (null, problems);
        return (new CreateReplenishmentTaskRequest(warehouseId!.Value, itemId!.Value, fromId!.Value, toId!.Value, quantity, batchId, ruleId, "AiCard",
            "Created from an approved AI card (replenish.move)."), problems);
    }

    private static Guid? ReadGuid(JsonElement p, string name, bool required, List<string> problems)
    {
        if (!p.TryGetProperty(name, out var value) || value.ValueKind is JsonValueKind.Null or JsonValueKind.Undefined)
        {
            if (required) problems.Add($"'{name}' is required.");
            return null;
        }
        if (value.ValueKind == JsonValueKind.String && Guid.TryParse(value.GetString(), out var id)) return id;
        problems.Add($"'{name}' must be a GUID.");
        return null;
    }
}
