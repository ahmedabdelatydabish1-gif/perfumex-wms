using System.Text.Json;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Localization;
using PerfumexWms.Application.Paging;
using PerfumexWms.Application.Tests.Support;
using PerfumexWms.Infrastructure.Persistence.Queries;
using Xunit;

namespace PerfumexWms.Application.Tests.Paging;

public class PagedQueryTests
{
    private static PagedQueryOptions<TestItem> Options() => new()
    {
        DefaultOrder = x => x.Code,
        Filterable = { ["code"] = x => x.Code },
        Sortable = { ["name"] = x => x.Name, ["code"] = x => x.Code },
        Searchable = { x => x.Name, x => x.Code },
    };

    private static async Task<TestDbContext> SeedAsync()
    {
        var context = new TestDbContext(TestDb.CreateOptions(), new FixedCurrentUser("ahmed"));
        context.TestItems.AddRange(
            new TestItem { Code = "P-01", Name = "Oud Royal" },
            new TestItem { Code = "P-02", Name = "Rose" },
            new TestItem { Code = "P-03", Name = "Oud Classic" },
            new TestItem { Code = "P-04", Name = "Amber" },
            new TestItem { Code = "X-05", Name = "Oud Travel" });
        await context.SaveChangesAsync();
        context.ChangeTracker.Clear();
        return context;
    }

    [Fact]
    public async Task Returns_the_requested_page_with_total()
    {
        using var context = await SeedAsync();

        var result = await context.TestItems.ToPagedResultAsync(
            PagedRequest.Create(page: 2, pageSize: 2), Options());

        Assert.Equal(5, result.Total);
        Assert.Equal(2, result.Page);
        Assert.Equal(2, result.PageSize);
        Assert.Equal(new[] { "P-03", "P-04" }, result.Items.Select(x => x.Code).ToArray());
    }

    [Fact]
    public async Task Search_matches_any_searchable_field_case_insensitively()
    {
        using var context = await SeedAsync();

        var result = await context.TestItems.ToPagedResultAsync(
            PagedRequest.Create(search: "oud"), Options());

        Assert.Equal(3, result.Total);
        Assert.All(result.Items, item => Assert.Contains("Oud", item.Name));
    }

    [Fact]
    public async Task Filter_is_an_exact_match_on_a_declared_field()
    {
        using var context = await SeedAsync();

        var result = await context.TestItems.ToPagedResultAsync(
            PagedRequest.Create(filter: "code:X-05"), Options());

        Assert.Equal("Oud Travel", Assert.Single(result.Items).Name);
    }

    [Fact]
    public async Task Sort_descending_by_a_declared_field()
    {
        using var context = await SeedAsync();

        var result = await context.TestItems.ToPagedResultAsync(
            PagedRequest.Create(sort: "-name", pageSize: 3), Options());

        Assert.Equal(new[] { "Rose", "Oud Travel", "Oud Royal" }, result.Items.Select(x => x.Name).ToArray());
    }

    [Fact]
    public async Task Undeclared_sort_field_is_rejected()
    {
        using var context = await SeedAsync();

        var exception = await Assert.ThrowsAsync<ValidationAppException>(() =>
            context.TestItems.ToPagedResultAsync(PagedRequest.Create(sort: "secret"), Options()));

        Assert.Equal(MessageKeys.UnknownField, Assert.Single(exception.Errors).MessageKey);
    }

    [Fact]
    public void Paged_result_serializes_to_the_standard_shape()
    {
        var result = new PagedResult<string>(new[] { "a" }, 1, 1, 20);

        var json = JsonSerializer.Serialize(result, new JsonSerializerOptions(JsonSerializerDefaults.Web));

        Assert.Equal("{\"items\":[\"a\"],\"total\":1,\"page\":1,\"pageSize\":20}", json);
    }
}
