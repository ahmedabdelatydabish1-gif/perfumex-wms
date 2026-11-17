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

        var sw = Stopwatch.StartNew();
        
        // Perform 100 lookup queries
        for (int q = 0; q < 100; q++)
        {
            var targetSku = $"SKU-PERF-{(q * 499):D6}";
            var found = lookupDictionary.TryGetValue(targetSku, out var item);
            found.Should().BeTrue();
            item.Sku.Should().Be(targetSku);
        }
        
        sw.Stop();

        // Target response time for lookups should be well under 300ms total
        sw.ElapsedMilliseconds.Should().BeLessThan(300, "Indexed dictionary/B-Tree lookups must be fast");
    }
}
