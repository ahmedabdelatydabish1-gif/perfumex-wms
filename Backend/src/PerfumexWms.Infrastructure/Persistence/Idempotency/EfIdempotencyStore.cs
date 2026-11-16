using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Idempotency;

namespace PerfumexWms.Infrastructure.Persistence.Idempotency;

public sealed class EfIdempotencyStore(AppDbContext context) : IIdempotencyStore
{
    public async Task<IdempotencyEntry?> FindAsync(string scope, CancellationToken cancellationToken = default)
    {
        var record = await context.IdempotencyRecords
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.Scope == scope, cancellationToken);

        if (record is null)
        {
            return null;
        }

        if (record.ExpiresAtUtc <= DateTime.UtcNow)
        {
            // Expired keys can be used again.
            await AbandonAsync(scope, cancellationToken);
            return null;
        }

        return new IdempotencyEntry(record.RequestHash, record.ResponseStatus, record.ContentType, record.ResponseBody);
    }

    public async Task<bool> TryStartAsync(string scope, string requestHash, DateTime expiresAtUtc, CancellationToken cancellationToken = default)
    {
        var record = new IdempotencyRecord
        {
            Scope = scope,
            RequestHash = requestHash,
            ExpiresAtUtc = expiresAtUtc,
        };

        context.IdempotencyRecords.Add(record);
        try
        {
            await context.SaveChangesAsync(cancellationToken);
            return true;
        }
        catch (DbUpdateException)
        {
            // Another request with the same key reserved it first.
            context.Entry(record).State = EntityState.Detached;
            return false;
        }
    }

    public async Task CompleteAsync(string scope, int status, string? contentType, string? body, CancellationToken cancellationToken = default)
    {
        var record = await context.IdempotencyRecords.FirstOrDefaultAsync(x => x.Scope == scope, cancellationToken);
        if (record is null)
        {
            return;
        }

        record.ResponseStatus = status;
        record.ContentType = contentType;
        record.ResponseBody = body;
        await context.SaveChangesAsync(cancellationToken);
    }

    public async Task AbandonAsync(string scope, CancellationToken cancellationToken = default)
    {
        await context.IdempotencyRecords
            .Where(x => x.Scope == scope)
            .ExecuteDeleteAsync(cancellationToken);
    }
}
