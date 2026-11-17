using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Localization;
using PerfumexWms.Application.Templates;
using PerfumexWms.Application.Validation;
using PerfumexWms.Domain.Templates;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Templates;

public sealed class InputTemplateService(AppDbContext db, ICurrentUser currentUser, IActiveCompanyResolver companies) : IInputTemplateService
{
    public async Task<IReadOnlyList<InputTemplateDto>> ListAsync(string? formType, CancellationToken cancellationToken = default)
    {
        var userId = CurrentUserId();
        var companyIds = currentUser.CompanyIds.ToArray();
        if (companyIds.Length == 0)
        {
            throw new ScopeForbiddenException();
        }

        var query = db.InputTemplates.AsNoTracking()
            .Where(t => companyIds.Contains(t.CompanyId))
            .Where(t => t.OwnerUserId == userId || t.Visibility == TemplateVisibility.Shared);

        if (!string.IsNullOrWhiteSpace(formType))
        {
            var normalized = PayloadRules.ValidateFormType(formType);
            query = query.Where(t => t.FormType == normalized);
        }

        var rows = await query.OrderBy(t => t.Name).ToListAsync(cancellationToken);
        return rows.Select(t => ToDto(t, userId)).ToList();
    }

    public async Task<InputTemplateDto> CreateAsync(CreateInputTemplateRequest request, CancellationToken cancellationToken = default)
    {
        var userId = CurrentUserId();
        var formType = PayloadRules.ValidateFormType(request.FormType);
        var name = ValidateName(request.Name);
        var payload = PayloadRules.ValidatePayload(request.PayloadJson);
        var visibility = ParseVisibility(request.Visibility);
        var companyId = await companies.ResolveAsync(cancellationToken);

        var template = new InputTemplate(companyId, userId, formType, name, payload, visibility);
        db.InputTemplates.Add(template);
        await db.SaveChangesAsync(cancellationToken);
        return ToDto(template, userId);
    }

    public async Task<InputTemplateDto> UpdateAsync(Guid id, UpdateInputTemplateRequest request, CancellationToken cancellationToken = default)
    {
        var userId = CurrentUserId();
        var template = await FindVisibleAsync(id, userId, cancellationToken);

        if (template.OwnerUserId != userId)
        {
            throw new AppException("template_owner_only", MessageKeys.TemplateOwnerOnly, 403);
        }

        var name = request.Name is null ? template.Name : ValidateName(request.Name);
        var payload = request.PayloadJson is null ? template.PayloadJson : PayloadRules.ValidatePayload(request.PayloadJson);
        var visibility = request.Visibility is null ? template.Visibility : ParseVisibility(request.Visibility);

        template.Update(name, payload, visibility);
        await db.SaveChangesAsync(cancellationToken);
        return ToDto(template, userId);
    }

    public async Task DeleteAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var userId = CurrentUserId();
        var template = await FindVisibleAsync(id, userId, cancellationToken);

        if (template.OwnerUserId != userId)
        {
            throw new AppException("template_owner_only", MessageKeys.TemplateOwnerOnly, 403);
        }

        db.InputTemplates.Remove(template);
        await db.SaveChangesAsync(cancellationToken);
    }

    private async Task<InputTemplate> FindVisibleAsync(Guid id, Guid userId, CancellationToken cancellationToken)
    {
        var companyIds = currentUser.CompanyIds.ToArray();
        return await db.InputTemplates
            .Where(t => t.Id == id)
            .Where(t => companyIds.Contains(t.CompanyId))
            .Where(t => t.OwnerUserId == userId || t.Visibility == TemplateVisibility.Shared)
            .FirstOrDefaultAsync(cancellationToken)
            ?? throw new AppException("template_not_found", MessageKeys.TemplateNotFound, 404);
    }

    private static InputTemplateDto ToDto(InputTemplate template, Guid userId) => new(
        template.Id,
        template.FormType,
        template.Name,
        template.PayloadJson,
        template.Visibility.ToString(),
        template.OwnerUserId,
        template.OwnerUserId == userId,
        template.UpdatedAt ?? template.CreatedAt);

    private static string ValidateName(string? name)
    {
        var trimmed = name?.Trim();
        if (string.IsNullOrEmpty(trimmed))
        {
            throw new ValidationAppException([new FieldError("name", MessageKeys.Required, MessageKeys.Required)]);
        }

        if (trimmed.Length > 200)
        {
            throw new ValidationAppException([new FieldError("name", MessageKeys.MaxLength, MessageKeys.MaxLength)]);
        }

        return trimmed;
    }

    private static TemplateVisibility ParseVisibility(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw))
        {
            return TemplateVisibility.Private;
        }

        if (Enum.TryParse<TemplateVisibility>(raw.Trim(), ignoreCase: true, out var visibility) && Enum.IsDefined(visibility))
        {
            return visibility;
        }

        throw new ValidationAppException([new FieldError("visibility", MessageKeys.InvalidValue, MessageKeys.InvalidValue)]);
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
