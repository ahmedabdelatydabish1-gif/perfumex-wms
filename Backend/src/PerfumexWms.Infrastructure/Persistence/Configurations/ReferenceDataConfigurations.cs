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
        builder.HasAlternateKey(country => country.Code);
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

public sealed class ManufacturerConfiguration : IEntityTypeConfiguration<Manufacturer>
{
    public void Configure(EntityTypeBuilder<Manufacturer> builder)
    {
        builder.ToTable("Manufacturers");
        builder.HasKey(m => m.Id);
        builder.Property(m => m.Code).HasMaxLength(50).IsRequired();
        builder.Property(m => m.Name).HasMaxLength(200).IsRequired();
        builder.Property(m => m.NameAr).HasMaxLength(200);
        builder.Property(m => m.CountryCode).HasMaxLength(2);
        builder.Property(m => m.Website).HasMaxLength(255);
        builder.Property(m => m.ContactEmail).HasMaxLength(100);
        builder.Property(m => m.ContactPhone).HasMaxLength(50);
        builder.Property(m => m.Description).HasMaxLength(1000);
        builder.Property(m => m.IsActive).HasDefaultValue(true);
        builder.HasIndex(m => m.Code).IsUnique();
    }
}

public sealed class UomConfiguration : IEntityTypeConfiguration<Uom>
{
    public void Configure(EntityTypeBuilder<Uom> builder)
    {
        builder.ToTable("Uoms");
        builder.HasKey(u => u.Id);
        builder.Property(u => u.Code).HasMaxLength(20).IsRequired();
        builder.Property(u => u.Name).HasMaxLength(100).IsRequired();
        builder.Property(u => u.NameAr).HasMaxLength(100);
        builder.Property(u => u.Symbol).HasMaxLength(20);
        builder.Property(u => u.Category).HasMaxLength(50).IsRequired().HasDefaultValue("Quantity");
        builder.Property(u => u.DecimalPlaces).HasDefaultValue(0);
        builder.Property(u => u.IsActive).HasDefaultValue(true);
        builder.HasIndex(u => u.Code).IsUnique();
    }
}

public sealed class ProductTypeConfiguration : IEntityTypeConfiguration<ProductType>
{
    public void Configure(EntityTypeBuilder<ProductType> builder)
    {
        builder.ToTable("ProductTypes");
        builder.HasKey(pt => pt.Id);
        builder.Property(pt => pt.Code).HasMaxLength(50).IsRequired();
        builder.Property(pt => pt.Name).HasMaxLength(100).IsRequired();
        builder.Property(pt => pt.NameAr).HasMaxLength(100);
        builder.Property(pt => pt.Description).HasMaxLength(500);
        builder.Property(pt => pt.IsActive).HasDefaultValue(true);
        builder.HasIndex(pt => pt.Code).IsUnique();
    }
}

public sealed class TrackingMethodConfiguration : IEntityTypeConfiguration<TrackingMethod>
{
    public void Configure(EntityTypeBuilder<TrackingMethod> builder)
    {
        builder.ToTable("TrackingMethods");
        builder.HasKey(tm => tm.Id);
        builder.Property(tm => tm.Code).HasMaxLength(50).IsRequired();
        builder.Property(tm => tm.Name).HasMaxLength(100).IsRequired();
        builder.Property(tm => tm.NameAr).HasMaxLength(100);
        builder.Property(tm => tm.RequiresBatch).HasDefaultValue(false);
        builder.Property(tm => tm.RequiresExpiry).HasDefaultValue(false);
        builder.Property(tm => tm.RequiresSerial).HasDefaultValue(false);
        builder.Property(tm => tm.Description).HasMaxLength(500);
        builder.Property(tm => tm.IsActive).HasDefaultValue(true);
        builder.HasIndex(tm => tm.Code).IsUnique();
    }
}
