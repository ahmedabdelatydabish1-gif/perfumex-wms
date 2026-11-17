using FluentValidation;
using PerfumexWms.Application.Localization;

namespace PerfumexWms.Application.MasterData;

public sealed class CreateItemUomConversionRequestValidator : AbstractValidator<CreateItemUomConversionRequest>
{
    public CreateItemUomConversionRequestValidator()
    {
        RuleFor(x => x.FromUomId)
            .NotEmpty().WithErrorCode(MessageKeys.Required).WithMessage(MessageKeys.Required);

        RuleFor(x => x.ToUomId)
            .NotEmpty().WithErrorCode(MessageKeys.Required).WithMessage(MessageKeys.Required)
            .NotEqual(x => x.FromUomId).WithErrorCode(MessageKeys.InvalidValue).WithMessage("From and To UOMs must be different.");

        RuleFor(x => x.ConversionFactor)
            .GreaterThan(0).WithErrorCode(MessageKeys.InvalidValue).WithMessage("Conversion factor must be greater than zero.");

        RuleFor(x => x.Notes)
            .MaximumLength(500).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);
    }
}

public sealed class UpdateItemUomConversionRequestValidator : AbstractValidator<UpdateItemUomConversionRequest>
{
    public UpdateItemUomConversionRequestValidator()
    {
        RuleFor(x => x.ConversionFactor)
            .GreaterThan(0).WithErrorCode(MessageKeys.InvalidValue).WithMessage("Conversion factor must be greater than zero.");

        RuleFor(x => x.Notes)
            .MaximumLength(500).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);
    }
}

public sealed class CreatePackagingDefinitionRequestValidator : AbstractValidator<CreatePackagingDefinitionRequest>
{
    public CreatePackagingDefinitionRequestValidator()
    {
        RuleFor(x => x.UomId)
            .NotEmpty().WithErrorCode(MessageKeys.Required).WithMessage(MessageKeys.Required);

        RuleFor(x => x.Level)
            .GreaterThanOrEqualTo(1).WithErrorCode(MessageKeys.InvalidValue).WithMessage("Level must be >= 1.");

        RuleFor(x => x.LevelName)
            .NotEmpty().WithErrorCode(MessageKeys.Required).WithMessage(MessageKeys.Required)
            .MaximumLength(50).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);

        RuleFor(x => x.QuantityInBaseUom)
            .GreaterThan(0).WithErrorCode(MessageKeys.InvalidValue).WithMessage("Quantity in base UOM must be > 0.");

        RuleFor(x => x.Barcode)
            .MaximumLength(100).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);

        RuleFor(x => x.BarcodeType)
            .MaximumLength(50).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);
    }
}

public sealed class UpdatePackagingDefinitionRequestValidator : AbstractValidator<UpdatePackagingDefinitionRequest>
{
    public UpdatePackagingDefinitionRequestValidator()
    {
        RuleFor(x => x.UomId)
            .NotEmpty().WithErrorCode(MessageKeys.Required).WithMessage(MessageKeys.Required);

        RuleFor(x => x.Level)
            .GreaterThanOrEqualTo(1).WithErrorCode(MessageKeys.InvalidValue).WithMessage("Level must be >= 1.");

        RuleFor(x => x.LevelName)
            .NotEmpty().WithErrorCode(MessageKeys.Required).WithMessage(MessageKeys.Required)
            .MaximumLength(50).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);

        RuleFor(x => x.QuantityInBaseUom)
            .GreaterThan(0).WithErrorCode(MessageKeys.InvalidValue).WithMessage("Quantity in base UOM must be > 0.");

        RuleFor(x => x.Barcode)
            .MaximumLength(100).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);

        RuleFor(x => x.BarcodeType)
            .MaximumLength(50).WithErrorCode(MessageKeys.MaxLength).WithMessage(MessageKeys.MaxLength);
    }
}
