using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Quality;
using PerfumexWms.Application.Tests.Support;
using PerfumexWms.Domain.Quality;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Services;

namespace PerfumexWms.Application.Tests.Quality;

/// <summary>tasks20 T191 (F06): a certificate of analysis compared with the raw material's specification, every difference highlighted.</summary>
public sealed class CertificateComparisonTests
{
    private static (TestDbContext Db, QualityInsightsService Service, Guid ItemId) Build()
    {
        var options = new DbContextOptionsBuilder<PerfumexWms.Infrastructure.Persistence.AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        var db = new TestDbContext(options, new SystemCurrentUser());
        var itemId = Guid.NewGuid();
        db.ItemSpecifications.AddRange(
            new ItemSpecification(itemId, "Specific gravity", 0.985m, 0.995m, null, null),
            new ItemSpecification(itemId, "Refractive index", 1.460m, 1.470m, null, null),
            new ItemSpecification(itemId, "Appearance", null, null, null, "Clear liquid"));
        db.SaveChanges();
        return (db, new QualityInsightsService(db), itemId);
    }

    [Fact]
    public async Task Out_of_range_different_and_missing_values_are_highlighted()
    {
        var (_, service, itemId) = Build();
        var result = await service.CompareCertificateAsync(itemId, new CompareCertificateRequest("RM-1",
        [
            new CertificateValue("specific gravity", "0.990"),
            new CertificateValue("Appearance", "Cloudy"),
            new CertificateValue("Flash point", "62 C"),
        ]));

        Assert.Equal("Within", result.Lines.Single(l => l.Parameter == "Specific gravity").Result);
        Assert.Equal("Different", result.Lines.Single(l => l.Parameter == "Appearance").Result);
        Assert.Equal("Missing", result.Lines.Single(l => l.Parameter == "Refractive index").Result);
        Assert.Equal("NotInSpecification", result.Lines.Single(l => l.Parameter == "Flash point").Result);
        Assert.Equal(2, result.Differences);
    }

    [Fact]
    public async Task A_value_outside_the_limits_is_out_of_range()
    {
        var (_, service, itemId) = Build();
        var result = await service.CompareCertificateAsync(itemId, new CompareCertificateRequest(null, [new CertificateValue("Refractive index", "1.480")]));
        Assert.Equal("OutOfRange", result.Lines.Single(l => l.Parameter == "Refractive index").Result);
    }

    [Fact]
    public async Task An_item_without_a_specification_is_refused()
    {
        var (_, service, _) = Build();
        await Assert.ThrowsAsync<AppException>(() => service.CompareCertificateAsync(Guid.NewGuid(), new CompareCertificateRequest(null, [])));
    }
}
