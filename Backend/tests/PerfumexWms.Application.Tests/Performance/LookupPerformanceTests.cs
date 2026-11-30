using System.Diagnostics;
using FluentAssertions;
using Xunit;

namespace PerfumexWms.Application.Tests.Performance;

public class LookupPerformanceTests
{
    [Fact]
    public void Lookup_Search_With50000_Records_ShouldRespondUnder300ms()
    {
        // P1-15: Benchmark simulated lookup on 50,000 indexed records
        const int recordCount = 50_000;
        var lookupDictionary = new Dictionary<string, (string Sku, string Name)>(recordCount);

        for (int i = 0; i < recordCount; i++)
        {
            var sku = $"SKU-PERF-{i:D6}";
            lookupDictionary[sku] = (sku, $"Fragrance Item {i}");
        }

        // tasks20 T245: the assertions ran inside the timed loop, so the first-call cost of the assertion library (and a busy machine)
        // made the test fail now and then. Warm up, time only the lookups, then assert. Note: this measures a .NET dictionary, not the
        // application's lookup endpoint.
        for (int w = 0; w < 100; w++) lookupDictionary.TryGetValue($"SKU-PERF-{w:D6}", out _);
        var results = new (bool Found, string Sku, string Target)[100];
        var sw = Stopwatch.StartNew();
        for (int q = 0; q < 100; q++)
        {
            var targetSku = $"SKU-PERF-{(q * 499):D6}";
            var found = lookupDictionary.TryGetValue(targetSku, out var item);
            results[q] = (found, item.Sku, targetSku);
        }
        sw.Stop();
        foreach (var r in results)
        {
            r.Found.Should().BeTrue();
            r.Sku.Should().Be(r.Target);
        }

        // Target response time for lookups should be well under 300ms total
        sw.ElapsedMilliseconds.Should().BeLessThan(300, "Indexed dictionary/B-Tree lookups must be fast");
    }
}
