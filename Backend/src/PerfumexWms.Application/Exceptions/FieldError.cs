namespace PerfumexWms.Application.Exceptions;

/// <summary>A problem with one field. Field is the path the client sent, such as "name" or "items[0].code".</summary>
public sealed record FieldError(string Field, string Code, string MessageKey);
