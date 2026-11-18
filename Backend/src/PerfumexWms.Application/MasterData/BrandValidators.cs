using FluentValidation;
using PerfumexWms.Application.Localization;

namespace PerfumexWms.Application.MasterData;

public sealed class CreateBrandRequestValidator : AbstractValidator<CreateBrandRequest>
{
    public CreateBrandRequestValidator()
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

        RuleFor(x => x.Classification)
            .MaximumLength(50).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);

        RuleFor(x => x.Description)
            .MaximumLength(1000).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);
    }
}

public sealed class UpdateBrandRequestValidator : AbstractValidator<UpdateBrandRequest>
{
    public UpdateBrandRequestValidator()
    {
        RuleFor(x => x.Code)
            .MaximumLength(50).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength)
            .When(x => !string.IsNullOrEmpty(x.Code));

        RuleFor(x => x.Name)
            .NotEmpty().WithErrorCode(MessageKeys.Required).WithMessage(MessageKeys.Required)
            .MaximumLength(200).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);

        RuleFor(x => x.NameAr)
            .MaximumLength(200).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);

        RuleFor(x => x.CountryCode)
            .MaximumLength(2).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);

        RuleFor(x => x.Website)
            .MaximumLength(255).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);

        RuleFor(x => x.Classification)
            .MaximumLength(50).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);

        RuleFor(x => x.Description)
            .MaximumLength(1000).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);
    }
}

public sealed class QuickCreateBrandRequestValidator : AbstractValidator<QuickCreateBrandRequest>
{
    public QuickCreateBrandRequestValidator()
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

public sealed class AddBrandSupplierRequestValidator : AbstractValidator<AddBrandSupplierRequest>
{
    public AddBrandSupplierRequestValidator()
    {
        RuleFor(x => x.SupplierId)
            .NotEmpty().WithErrorCode(MessageKeys.Required).WithMessage(MessageKeys.Required);

        RuleFor(x => x.SupplierName)
            .NotEmpty().WithErrorCode(MessageKeys.Required).WithMessage(MessageKeys.Required)
            .MaximumLength(200).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);

        RuleFor(x => x.RelationshipType)
            .NotEmpty().WithErrorCode(MessageKeys.Required).WithMessage(MessageKeys.Required)
            .MaximumLength(50).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);

        RuleFor(x => x.ContractNumber)
            .MaximumLength(100).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);

        RuleFor(x => x.Notes)
            .MaximumLength(500).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);
    }
}

public sealed class AddBrandDocumentRequestValidator : AbstractValidator<AddBrandDocumentRequest>
{
    public AddBrandDocumentRequestValidator()
    {
        RuleFor(x => x.DocumentType)
            .NotEmpty().WithErrorCode(MessageKeys.Required).WithMessage(MessageKeys.Required)
            .MaximumLength(50).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);

        RuleFor(x => x.Title)
            .NotEmpty().WithErrorCode(MessageKeys.Required).WithMessage(MessageKeys.Required)
            .MaximumLength(200).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);

        RuleFor(x => x.FileUrl)
            .NotEmpty().WithErrorCode(MessageKeys.Required).WithMessage(MessageKeys.Required)
            .MaximumLength(500).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);

        RuleFor(x => x.FileName)
            .NotEmpty().WithErrorCode(MessageKeys.Required).WithMessage(MessageKeys.Required)
            .MaximumLength(255).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);

        RuleFor(x => x.DocumentNumber)
            .MaximumLength(100).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);

        RuleFor(x => x.Notes)
            .MaximumLength(500).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);
    }
}
