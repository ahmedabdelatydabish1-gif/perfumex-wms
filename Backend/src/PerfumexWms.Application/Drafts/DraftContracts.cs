namespace PerfumexWms.Application.Drafts;

public sealed record DraftDto(string FormType, string PayloadJson, DateTime UpdatedAt);

/// <summary>The caller's own unsaved form data. Every call only ever touches the caller's drafts.</summary>
public interface IDraftService
{
    Task<IReadOnlyList<DraftDto>> ListAsync(CancellationToken cancellationToken = default);

    Task<DraftDto?> GetAsync(string formType, CancellationToken cancellationToken = default);

    Task<DraftDto> SaveAsync(string formType, string payloadJson, CancellationToken cancellationToken = default);

    Task<bool> DeleteAsync(string formType, CancellationToken cancellationToken = default);
}
