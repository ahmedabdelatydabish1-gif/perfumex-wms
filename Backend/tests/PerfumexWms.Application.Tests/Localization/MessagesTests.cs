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
    public void Every_english_text_has_an_arabic_translation()
    {
        var english = Messages.EnglishResources()!.Cast<System.Collections.DictionaryEntry>().Select(e => (string)e.Key).ToList();
        var arabic = Messages.ArabicResources()!.Cast<System.Collections.DictionaryEntry>().Select(e => (string)e.Key).ToHashSet();

        Assert.NotEmpty(english);
        Assert.All(english, key => Assert.Contains(key, arabic));
    }

    [Fact]
    public void Every_message_key_has_an_english_text_and_a_hint()
    {
        var keys = typeof(MessageKeys).GetFields()
            .Where(f => f.IsLiteral)
            .Select(f => (string)f.GetRawConstantValue()!)
            .ToList();

        foreach (var key in keys)
        {
            Assert.NotEqual(key, Messages.Get(key, "en"));
            Assert.NotNull(Messages.GetHint(key, "en"));
            Assert.NotNull(Messages.GetHint(key, "ar"));
            Assert.NotEqual(key, Messages.Get(key, "ar"));
        }
    }

    [Fact]
    public void Unknown_key_returns_the_key_itself()
    {
        Assert.Equal("no.such.key", Messages.Get("no.such.key", "en"));
        Assert.Null(Messages.GetHint("no.such.key", "en"));
    }
}
