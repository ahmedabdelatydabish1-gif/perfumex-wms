using Microsoft.AspNetCore.Mvc;

namespace PerfumexWms.Api.Idempotency;

/// <summary>Marks a sensitive POST action (orders, stock moves, payments) that must not run twice when a request is retried.</summary>
public sealed class IdempotentAttribute() : TypeFilterAttribute(typeof(IdempotencyFilter));
