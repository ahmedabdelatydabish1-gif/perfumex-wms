using FluentValidation;
using PerfumexWms.Application.Localization;

namespace PerfumexWms.Application.Paging;

public sealed class PagedRequestValidator : AbstractValidator<PagedRequest>
{
    public PagedRequestValidator()
    {
        RuleFor(x => x.Page)
            .GreaterThanOrEqualTo(1)
            .WithErrorCode(MessageKeys.PageNumber)
            .WithMessage(MessageKeys.PageNumber);

        RuleFor(x => x.PageSize)
            .InclusiveBetween(1, PagedRequest.MaxPageSize)
            .WithErrorCode(MessageKeys.PageSize)
            .WithMessage(MessageKeys.PageSize);

        RuleFor(x => x.Search)
            .MaximumLength(PagedRequest.MaxSearchLength)
            .WithErrorCode(MessageKeys.MaxLength)
            .WithMessage(MessageKeys.MaxLength);
    }
}
