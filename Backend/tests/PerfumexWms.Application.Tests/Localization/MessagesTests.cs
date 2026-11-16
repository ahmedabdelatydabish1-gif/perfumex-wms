using PerfumexWms.Application.Localization;
using Xunit;

namespace PerfumexWms.Application.Tests.Localization;

public class MessagesTests
{
    [Fact]
    public void Returns_english_text_by_default()
    {
        Assert.Equal("The requested record was not found.", Messages.Get(MessageKeys.NotFound, "en"));
    }

    [Fact]
    public void Returns_arabic_text_for_arabic_culture()
    {
        Assert.Equal("لم يتم العثور على السجل المطلوب.", Messages.Get(MessageKeys.NotFound, "ar"));
    }

    [Fact]
    public void Every_message_key_has_an_arabic_and_english_text_and_a_hint()
    {
        var keys = typeof(MessageKeys).GetFields()
            .Where(f => f.IsLiteral)
            .Select(f => (string)f.GetRawConstantValue()!)
            .ToList();

        foreach (var key in keys)
        {
            Assert.NotEqual(key, Messages.Get(key, "en"));
            Assert.NotEqual(key, Messages.Get(key, "ar"));
            Assert.NotNull(Messages.GetHint(key, "en"));
            Assert.NotNull(Messages.GetHint(key, "ar"));
        }
    }

    [Fact]
    public void Unknown_key_returns_the_key_itself()
    {
        Assert.Equal("no.such.key", Messages.Get("no.such.key", "en"));
        Assert.Null(Messages.GetHint("no.such.key", "en"));
    }
}
