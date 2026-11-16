using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Localization;
using PerfumexWms.Application.Paging;
using Xunit;

namespace PerfumexWms.Application.Tests.Paging;

public class PagedRequestTests
{
    [Fact]
    public void Create_uses_defaults_when_nothing_is_given()
    {
        var request = PagedRequest.Create();

        Assert.Equal(1, request.Page);
        Assert.Equal(PagedRequest.DefaultPageSize, request.PageSize);
        Assert.Null(request.Sort);
    }

    [Fact]
    public void Page_size_above_the_maximum_is_rejected_with_a_field_error()
    {
        var exception = Assert.Throws<ValidationAppException>(() => PagedRequest.Create(pageSize: 101));

        var error = Assert.Single(exception.Errors);
        Assert.Equal("pageSize", error.Field);
        Assert.Equal(MessageKeys.PageSize, error.MessageKey);
    }

    [Fact]
    public void Page_below_one_is_rejected()
    {
        var exception = Assert.Throws<ValidationAppException>(() => PagedRequest.Create(page: 0));

        Assert.Equal("page", Assert.Single(exception.Errors).Field);
    }

    [Fact]
    public void Malformed_filter_is_rejected_with_a_format_error()
    {
        var exception = Assert.Throws<ValidationAppException>(() => PagedRequest.Create(filter: "code"));

        var error = Assert.Single(exception.Errors);
        Assert.Equal("filter", error.Field);
        Assert.Equal(MessageKeys.FilterFormat, error.MessageKey);
    }

    [Fact]
    public void Parses_filter_pairs()
    {
        var filter = PagedRequestParser.ParseFilter("code:P-1; name : Oud ");

        Assert.Equal("P-1", filter["code"]);
        Assert.Equal("Oud", filter["name"]);
    }

    [Fact]
    public void Parses_sort_with_descending_prefix()
    {
        var terms = PagedRequestParser.ParseSort("-createdAt,name");

        Assert.Equal(new SortTerm("createdAt", true), terms[0]);
        Assert.Equal(new SortTerm("name", false), terms[1]);
    }

    [Fact]
    public void Malformed_sort_is_rejected()
    {
        var exception = Assert.Throws<ValidationAppException>(() => PagedRequest.Create(sort: "--name"));

        Assert.Equal(MessageKeys.SortFormat, Assert.Single(exception.Errors).MessageKey);
    }
}
