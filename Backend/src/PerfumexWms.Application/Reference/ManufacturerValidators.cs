using FluentValidation;
using PerfumexWms.Application.Localization;

namespace PerfumexWms.Application.Reference;

public sealed class CreateManufacturerRequestValidator : AbstractValidator<CreateManufacturerRequest>
{
    public CreateManufacturerRequestValidator()
    {
        RuleFor(x => x.Code)
            .NotEmpty().WithErrorCode(MessageKeys.Required).WithMessage(MessageKeys.Required)
            .MaximumLength(50).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);

        RuleFor(x => x.Name)
            .NotEmpty().WithErrorCode(MessageKeys.Required).WithMessage(MessageKeys.Required)
            .MaximumLength(200).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);

        RuleFor(x => x.NameAr)
            .MaximumLength(200).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);

        RuleFor(x => x.CountryCode)
            .MaximumLength(2).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);

        RuleFor(x => x.Website)
            .MaximumLength(255).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);

        RuleFor(x => x.ContactEmail)
            .MaximumLength(100).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);

        RuleFor(x => x.ContactPhone)
            .MaximumLength(50).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);

        RuleFor(x => x.Description)
            .MaximumLength(1000).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);
    }
}

public sealed class UpdateManufacturerRequestValidator : AbstractValidator<UpdateManufacturerRequest>
{
    public UpdateManufacturerRequestValidator()
    {
        RuleFor(x => x.Name)
            .NotEmpty().WithErrorCode(MessageKeys.Required).WithMessage(MessageKeys.Required)
            .MaximumLength(200).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);

        RuleFor(x => x.NameAr)
            .MaximumLength(200).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);

        RuleFor(x => x.CountryCode)
            .MaximumLength(2).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);

        RuleFor(x => x.Website)
            .MaximumLength(255).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);

        RuleFor(x => x.ContactEmail)
            .MaximumLength(100).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);

        RuleFor(x => x.ContactPhone)
            .MaximumLength(50).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);

        RuleFor(x => x.Description)
            .MaximumLength(1000).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);
    }
}

public sealed class QuickCreateManufacturerRequestValidator : AbstractValidator<QuickCreateManufacturerRequest>
{
    public QuickCreateManufacturerRequestValidator()
    {
        RuleFor(x => x.Code)
            .NotEmpty().WithErrorCode(MessageKeys.Required).WithMessage(MessageKeys.Required)
            .MaximumLength(50).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);

        RuleFor(x => x.Name)
            .NotEmpty().WithErrorCode(MessageKeys.Required).WithMessage(MessageKeys.Required)
            .MaximumLength(200).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);

        RuleFor(x => x.CountryCode)
            .MaximumLength(2).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);
    }
}
