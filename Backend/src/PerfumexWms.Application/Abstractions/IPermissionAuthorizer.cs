namespace PerfumexWms.Application.Abstractions;
public interface IPermissionAuthorizer
{
    Task<bool> HasPermissionAsync(Guid userId,string permissionCode,CancellationToken cancellationToken=default);
    void Invalidate(Guid userId);
    void InvalidateAll();
}
