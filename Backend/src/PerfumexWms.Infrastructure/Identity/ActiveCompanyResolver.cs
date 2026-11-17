using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Localization;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Identity;

public sealed class ActiveCompanyResolver(AppDbContext db, ICurrentUser currentUser) : IActiveCompanyResolver
{
    public async Task<Guid> ResolveAsync(CancellationToken cancellationToken = default)
    {
        var companyIds = currentUser.CompanyIds;
        if (companyIds.Count == 0)
        {
            throw new ScopeForbiddenException();
        }

        if (Guid.TryParse(currentUser.UserId, out var userId))
        {
            var defaultCompanyId = await db.UserDefaults.AsNoTracking()
                .Where(d => d.UserId == userId)
                .Select(d => d.DefaultCompanyId)
                .FirstOrDefaultAsync(cancellationToken);

            if (defaultCompanyId is { } id && companyIds.Contains(id))
            {
                return id;
            }
        }

        if (companyIds.Count == 1)
        {
            return companyIds.Single();
        }

        throw new ValidationAppException([new FieldError("companyId", MessageKeys.CompanyRequired, MessageKeys.CompanyRequired)]);
    }
}
