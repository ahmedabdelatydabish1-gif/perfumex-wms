using Microsoft.EntityFrameworkCore;
using PerfumexWms.Domain.Platform;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Seeding;

/// <summary>Creates empty numbering configurations for document types that exist in the WMS.</summary>
public sealed class NumberingSequenceSeeder : IdempotentSeeder
{
    private static readonly (string EntityName, string Prefix)[] Defaults =
    [
        ("Asn", "ASN-"),
        ("Grn", "GRN-"),
        ("SalesOrder", "SO-"),
        ("Shipment", "SHP-"),
        ("InterWarehouseTransfer", "TRF-"),
        ("StockAdjustment", "ADJ-"),
        ("SupplierReturn", "SR-"),
        ("CustomerReturn", "CR-")
    ];

    public override int Order => 30;

    public override async Task SeedAsync(AppDbContext context, CancellationToken cancellationToken)
    {
        foreach (var (entityName, prefix) in Defaults)
        {
            if (await context.NumberingSequences.AnyAsync(sequence => sequence.EntityName == entityName, cancellationToken))
                continue;

            context.NumberingSequences.Add(new NumberingSequence
            {
                EntityName = entityName,
                Prefix = prefix,
                Suffix = string.Empty,
                CurrentValue = 0,
                PaddingLength = 6,
                YearPattern = "YYYY",
                ResetFrequency = "Never",
                LastResetDate = null
            });
        }

        await context.SaveChangesAsync(cancellationToken);
    }
}
