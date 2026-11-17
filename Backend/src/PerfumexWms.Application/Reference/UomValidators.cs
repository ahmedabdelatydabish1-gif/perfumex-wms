using FluentValidation;
using PerfumexWms.Application.Localization;

namespace PerfumexWms.Application.Reference;

public sealed class CreateUomRequestValidator : AbstractValidator<CreateUomRequest>
{
    public CreateUomRequestValidator()
    {
        RuleFor(x => x.Code)
            .NotEmpty().WithErrorCode(MessageKeys.Required).WithMessage(MessageKeys.Required)
            .MaximumLength(20).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);

        RuleFor(x => x.Name)
            .NotEmpty().WithErrorCode(MessageKeys.Required).WithMessage(MessageKeys.Required)
            .MaximumLength(100).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);

        RuleFor(x => x.NameAr)
            .MaximumLength(100).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);

        RuleFor(x => x.Symbol)
            .MaximumLength(20).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);

        RuleFor(x => x.Category)
            .NotEmpty().WithErrorCode(MessageKeys.Required).WithMessage(MessageKeys.Required)
            .MaximumLength(50).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);

        RuleFor(x => x.DecimalPlaces)
            .InclusiveBetween(0, 4).WithErrorCode(MessageKeys.InvalidValue).WithMessage(MessageKeys.InvalidValue);
    }
}

public sealed class UpdateUomRequestValidator : AbstractValidator<UpdateUomRequest>
{
    public UpdateUomRequestValidator()
    {
        RuleFor(x => x.Name)
            .NotEmpty().WithErrorCode(MessageKeys.Required).WithMessage(MessageKeys.Required)
            .MaximumLength(100).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);

        RuleFor(x => x.NameAr)
            .MaximumLength(100).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);

        RuleFor(x => x.Symbol)
            .MaximumLength(20).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);

        RuleFor(x => x.Category)
            .NotEmpty().WithErrorCode(MessageKeys.Required).WithMessage(MessageKeys.Required)
            .MaximumLength(50).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);

        RuleFor(x => x.DecimalPlaces)
            .InclusiveBetween(0, 4).WithErrorCode(MessageKeys.InvalidValue).WithMessage(MessageKeys.InvalidValue);
    }
}
