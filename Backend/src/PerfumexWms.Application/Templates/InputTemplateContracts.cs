namespace PerfumexWms.Application.Templates;

public sealed record InputTemplateDto(
    Guid Id,
    string FormType,
    string Name,
    string PayloadJson,
    string Visibility,
    Guid OwnerUserId,
    bool IsOwner,
    DateTime UpdatedAt);

public sealed record CreateInputTemplateRequest(string? FormType, string? Name, string? PayloadJson, string? Visibility);

public sealed record UpdateInputTemplateRequest(string? Name, string? PayloadJson, string? Visibility);

/// <summary>Saved input presets. Private templates are seen by their owner; shared ones by everyone in the company.</summary>
public interface IInputTemplateService
{
    Task<IReadOnlyList<InputTemplateDto>> ListAsync(string? formType, CancellationToken cancellationToken = default);

    Task<InputTemplateDto> CreateAsync(CreateInputTemplateRequest request, CancellationToken cancellationToken = default);

    Task<InputTemplateDto> UpdateAsync(Guid id, UpdateInputTemplateRequest request, CancellationToken cancellationToken = default);

    Task DeleteAsync(Guid id, CancellationToken cancellationToken = default);
}
