using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PerfumexWms.Domain.Reference;

namespace PerfumexWms.Infrastructure.Persistence.Configurations;

public sealed class CountryConfiguration : IEntityTypeConfiguration<Country>
{
    public void Configure(EntityTypeBuilder<Country> builder)
    {
        builder.ToTable("Countries");
        builder.HasKey(country => country.Id);
        builder.Property(country => country.Code).HasMaxLength(2).IsRequired();
        builder.Property(country => country.Name).HasMaxLength(200).IsRequired();
        builder.Property(country => country.NameAr).HasMaxLength(200);
        builder.Property(country => country.IsActive).HasDefaultValue(true);
        builder.HasIndex(country => country.Code).IsUnique();
    }
}

public sealed class CurrencyConfiguration : IEntityTypeConfiguration<Currency>
{
    public void Configure(EntityTypeBuilder<Currency> builder)
    {
        builder.ToTable("Currencies");
        builder.HasKey(currency => currency.Id);
        builder.Property(currency => currency.Code).HasMaxLength(3).IsRequired();
        builder.Property(currency => currency.Name).HasMaxLength(200).IsRequired();
        builder.Property(currency => currency.NameAr).HasMaxLength(200);
        builder.Property(currency => currency.Symbol).HasMaxLength(10);
        builder.Property(currency => currency.DecimalPlaces).HasDefaultValue(2);
        builder.Property(currency => currency.IsActive).HasDefaultValue(true);
        builder.HasIndex(currency => currency.Code).IsUnique();
    }
}
