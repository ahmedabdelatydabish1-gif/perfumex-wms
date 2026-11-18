using FluentValidation;
using PerfumexWms.Application.Localization;

namespace PerfumexWms.Application.MasterData;

public sealed class CreateItemCategoryRequestValidator : AbstractValidator<CreateItemCategoryRequest>
{
    public CreateItemCategoryRequestValidator()
    {
        RuleFor(x => x.Code)
            .NotEmpty().WithErrorCode(MessageKeys.Required).WithMessage(MessageKeys.Required)
            .MaximumLength(50).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);

        RuleFor(x => x.Name)
            .NotEmpty().WithErrorCode(MessageKeys.Required).WithMessage(MessageKeys.Required)
            .MaximumLength(200).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);

        RuleFor(x => x.NameAr)
            .MaximumLength(200).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);

        RuleFor(x => x.DefaultStorageType)
            .MaximumLength(50).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);

        RuleFor(x => x.Description)
            .MaximumLength(500).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);

        RuleFor(x => x.Code)
            .MaximumLength(50).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength)
            .When(x => !string.IsNullOrEmpty(x.Code));
    }
}

public sealed class UpdateItemCategoryRequestValidator : AbstractValidator<UpdateItemCategoryRequest>
{
    public UpdateItemCategoryRequestValidator()
    {
        RuleFor(x => x.Name)
            .NotEmpty().WithErrorCode(MessageKeys.Required).WithMessage(MessageKeys.Required)
            .MaximumLength(200).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);

        RuleFor(x => x.NameAr)
            .MaximumLength(200).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);

        RuleFor(x => x.DefaultStorageType)
            .MaximumLength(50).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);

        RuleFor(x => x.Description)
            .MaximumLength(500).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);
    }
}

public sealed class QuickCreateCategoryRequestValidator : AbstractValidator<QuickCreateCategoryRequest>
{
    public QuickCreateCategoryRequestValidator()
    {
        RuleFor(x => x.Code)
            .NotEmpty().WithErrorCode(MessageKeys.Required).WithMessage(MessageKeys.Required)
            .MaximumLength(50).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);

        RuleFor(x => x.Name)
            .NotEmpty().WithErrorCode(MessageKeys.Required).WithMessage(MessageKeys.Required)
            .MaximumLength(200).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);
    }
}
