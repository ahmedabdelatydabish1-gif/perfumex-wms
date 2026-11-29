namespace PerfumexWms.Application.Ai;

/// <summary>The nine AI permission codes (docs/AI_HOOKUP.md). Module is everything before the last dot.</summary>
public static class AiPermissions
{
    public const string AssistantUse = "Ai.Assistant.Use";
    public const string CardsView = "Ai.Cards.View";
    /// <summary>Service account only.</summary>
    public const string CardsCreate = "Ai.Cards.Create";
    public const string CardsDecide = "Ai.Cards.Decide";
    public const string PolicyManage = "Ai.Policy.Manage";
    public const string ExtractRun = "Ai.Extract.Run";
    public const string PlansRun = "Ai.Plans.Run";
    /// <summary>Service account only.</summary>
    public const string VisionEventsWrite = "Vision.Events.Write";
    public const string VisionEventsView = "Vision.Events.View";

    public static readonly IReadOnlyList<(string Code, string Name)> All =
    [
        (AssistantUse, "Use the AI assistant"),
        (CardsView, "View AI cards"),
        (CardsCreate, "Create AI cards (service account)"),
        (CardsDecide, "Decide AI cards"),
        (PolicyManage, "Manage the AI authority policy"),
        (ExtractRun, "Run AI document extraction"),
        (PlansRun, "Run AI plans"),
        (VisionEventsWrite, "Write vision events (service account)"),
        (VisionEventsView, "View vision events"),
    ];

    public static string ModuleOf(string code) => code[..code.LastIndexOf('.')];
    public static string OperationOf(string code) => code[(code.LastIndexOf('.') + 1)..];
}

/// <summary>The places in the screens where AI components appear (CP-7), and the permission each needs.</summary>
public static class AiSlots
{
    public static readonly IReadOnlyDictionary<string, string> PermissionBySlot = new Dictionary<string, string>(StringComparer.Ordinal)
    {
        ["app.assistant"] = AiPermissions.AssistantUse,
        ["inbound.asn.create"] = AiPermissions.ExtractRun,
        ["sales.order.create"] = AiPermissions.ExtractRun,
        ["receiving.scan"] = AiPermissions.ExtractRun,
        ["outbound.pack"] = AiPermissions.VisionEventsView,
        ["shipping.load"] = AiPermissions.VisionEventsView,
        ["warehouse.map"] = AiPermissions.CardsView,
        ["entity.ai-panel"] = AiPermissions.CardsView,
    };

    public static readonly IReadOnlyDictionary<string, string> PermissionByPage = new Dictionary<string, string>(StringComparer.Ordinal)
    {
        ["/ai/control-tower"] = AiPermissions.CardsView,
        ["/ai/vision"] = AiPermissions.VisionEventsView,
        ["/ai/policy"] = AiPermissions.CardsView,
    };
}
