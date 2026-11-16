using FluentValidation;
using Microsoft.Extensions.DependencyInjection;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Localization;
using PerfumexWms.Application.Tests.Support;
using PerfumexWms.Application.Validation;
using Xunit;

namespace PerfumexWms.Application.Tests.Validation;

public class RequestValidatorTests
{
    private sealed class TestItemValidator : AbstractValidator<TestItem>
    {
        public TestItemValidator()
        {
            RuleFor(x => x.Name)
                .NotEmpty()
                .WithErrorCode(MessageKeys.Required)
                .WithMessage(MessageKeys.Required);
        }
    }

    private static RequestValidator CreateValidator()
    {
        var services = new ServiceCollection();
        services.AddScoped<IValidator<TestItem>, TestItemValidator>();
        return new RequestValidator(services.BuildServiceProvider());
    }

    [Fact]
    public async Task Valid_request_passes()
    {
        await CreateValidator().EnsureValidAsync(new TestItem { Name = "Oud" });
    }

    [Fact]
    public async Task Invalid_request_throws_with_field_path_code_and_message_key()
    {
        var exception = await Assert.ThrowsAsync<ValidationAppException>(() =>
            CreateValidator().EnsureValidAsync(new TestItem { Name = "" }));

        var error = Assert.Single(exception.Errors);
        Assert.Equal("name", error.Field);
        Assert.Equal(MessageKeys.Required, error.Code);
        Assert.Equal(MessageKeys.Required, error.MessageKey);
        Assert.Equal(400, exception.StatusCode);
    }

    [Fact]
    public async Task Request_without_a_validator_passes()
    {
        await new RequestValidator(new ServiceCollection().BuildServiceProvider())
            .EnsureValidAsync(new TestItem());
    }

    [Theory]
    [InlineData("Name", "name")]
    [InlineData("Items[0].Code", "items[0].code")]
    [InlineData("", "")]
    public void Field_paths_are_converted_to_client_style(string input, string expected)
    {
        Assert.Equal(expected, RequestValidator.ToFieldPath(input));
    }
}
