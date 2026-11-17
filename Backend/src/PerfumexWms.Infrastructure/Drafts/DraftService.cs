using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Drafts;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Validation;
using PerfumexWms.Domain.Drafts;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Drafts;

public sealed class DraftService(AppDbContext db, ICurrentUser currentUser) : IDraftService
{
    public async Task<IReadOnlyList<DraftDto>> ListAsync(CancellationToken cancellationToken = default)
    {
        var userId = CurrentUserId();
        return await db.EntityDrafts.AsNoTracking()
            .Where(d => d.UserId == userId)
            .OrderByDescending(d => d.UpdatedAt ?? d.CreatedAt)
            .Select(d => new DraftDto(d.FormType, d.PayloadJson, d.UpdatedAt ?? d.CreatedAt))
            .ToListAsync(cancellationToken);
    }

    public async Task<DraftDto?> GetAsync(string formType, CancellationToken cancellationToken = default)
    {
        var normalized = PayloadRules.ValidateFormType(formType);
        var userId = CurrentUserId();
        return await db.EntityDrafts.AsNoTracking()
            .Where(d => d.UserId == userId && d.FormType == normalized)
            .Select(d => new DraftDto(d.FormType, d.PayloadJson, d.UpdatedAt ?? d.CreatedAt))
            .FirstOrDefaultAsync(cancellationToken);
    }

    public async Task<DraftDto> SaveAsync(string formType, string payloadJson, CancellationToken cancellationToken = default)
    {
        var normalized = PayloadRules.ValidateFormType(formType);
        var payload = PayloadRules.ValidatePayload(payloadJson);
        var userId = CurrentUserId();

        var draft = await db.EntityDrafts.FirstOrDefaultAsync(d => d.UserId == userId && d.FormType == normalized, cancellationToken);
        if (draft is null)
        {
            draft = new EntityDraft(userId, normalized, payload);
            db.EntityDrafts.Add(draft);
        }
        else
        {
            draft.UpdatePayload(payload);
        }

        await db.SaveChangesAsync(cancellationToken);
        return new DraftDto(normalized, payload, draft.UpdatedAt ?? draft.CreatedAt);
    }

    public async Task<bool> DeleteAsync(string formType, CancellationToken cancellationToken = default)
    {
        var normalized = PayloadRules.ValidateFormType(formType);
        var userId = CurrentUserId();

        var draft = await db.EntityDrafts.FirstOrDefaultAsync(d => d.UserId == userId && d.FormType == normalized, cancellationToken);
        if (draft is null)
        {
            return false;
        }

        db.EntityDrafts.Remove(draft);
        await db.SaveChangesAsync(cancellationToken);
        return true;
    }

    private Guid CurrentUserId()
    {
        if (!Guid.TryParse(currentUser.UserId, out var userId))
        {
            throw new ScopeForbiddenException();
        }

        return userId;
    }
}
