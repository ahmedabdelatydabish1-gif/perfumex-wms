namespace PerfumexWms.Application.Quality;

public interface IAuthenticityService
{
    Task<AuthenticityCheckDto> CheckAsync(AuthenticityCheckRequest request, CancellationToken cancellationToken = default);
    Task<AuthenticityReviewDto> CreateReviewAsync(CreateAuthenticityReviewRequest request, CancellationToken cancellationToken = default);
    Task<AuthenticityReviewDto> AddDocumentAsync(AddAuthenticityDocRequest request, CancellationToken cancellationToken = default);
    Task<AuthenticityReviewDto> AddEvidenceAsync(AddAuthenticityEvidenceRequest request, CancellationToken cancellationToken = default);
    Task<AuthenticityReviewDto> UpdateStatusAsync(UpdateAuthenticityStatusRequest request, CancellationToken cancellationToken = default);
    Task<AuthenticityReviewDto> GetReviewByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<AuthenticityReviewDto>> GetReviewsAsync(string? status = null, CancellationToken cancellationToken = default);
}
