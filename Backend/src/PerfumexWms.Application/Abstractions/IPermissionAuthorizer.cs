namespace PerfumexWms.Application.Abstractions;
public interface IPermissionAuthorizer
{
    Task<bool> HasPermissionAsync(Guid userId,string permissionCode,CancellationToken cancellationToken=default);
}
