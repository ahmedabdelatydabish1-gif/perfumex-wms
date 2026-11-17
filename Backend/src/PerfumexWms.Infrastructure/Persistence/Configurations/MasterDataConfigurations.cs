using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PerfumexWms.Domain.MasterData;

namespace PerfumexWms.Infrastructure.Persistence.Configurations;

public sealed class ItemCategoryConfiguration : IEntityTypeConfiguration<ItemCategory>
{
    public void Configure(EntityTypeBuilder<ItemCategory> builder)
    {
        builder.ToTable("ItemCategories");
        builder.HasKey(c => c.Id);
        builder.Property(c => c.Code).HasMaxLength(50).IsRequired();
        builder.Property(c => c.Name).HasMaxLength(200).IsRequired();
        builder.Property(c => c.NameAr).HasMaxLength(200);
        builder.Property(c => c.DefaultStorageType).HasMaxLength(50);
        builder.Property(c => c.Description).HasMaxLength(500);
        builder.Property(c => c.IsActive).HasDefaultValue(true);

        builder.HasIndex(c => c.Code).IsUnique();

        builder.HasOne(c => c.Parent)
            .WithMany(c => c.Children)
            .HasForeignKey(c => c.ParentId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(c => c.DefaultTrackingMethod)
            .WithMany()
            .HasForeignKey(c => c.DefaultTrackingMethodId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.HasOne(c => c.DefaultUom)
            .WithMany()
            .HasForeignKey(c => c.DefaultUomId)
            .OnDelete(DeleteBehavior.SetNull);
    }
}

public sealed class BrandConfiguration : IEntityTypeConfiguration<Brand>
{
    public void Configure(EntityTypeBuilder<Brand> builder)
    {
        builder.ToTable("Brands");
        builder.HasKey(b => b.Id);
        builder.Property(b => b.Code).HasMaxLength(50).IsRequired();
        builder.Property(b => b.Name).HasMaxLength(200).IsRequired();
        builder.Property(b => b.NameAr).HasMaxLength(200);
        builder.Property(b => b.LogoUrl).HasMaxLength(500);
        builder.Property(b => b.CountryCode).HasMaxLength(2);
        builder.Property(b => b.Website).HasMaxLength(255);
        builder.Property(b => b.Classification).HasMaxLength(50);
        builder.Property(b => b.Description).HasMaxLength(1000);
        builder.Property(b => b.IsActive).HasDefaultValue(true);

        builder.HasIndex(b => b.Code).IsUnique();

        builder.HasOne(b => b.Manufacturer)
            .WithMany()
            .HasForeignKey(b => b.ManufacturerId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.HasMany(b => b.Suppliers)
            .WithOne(s => s.Brand)
            .HasForeignKey(s => s.BrandId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasMany(b => b.Documents)
            .WithOne(d => d.Brand)
            .HasForeignKey(d => d.BrandId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class BrandSupplierConfiguration : IEntityTypeConfiguration<BrandSupplier>
{
    public void Configure(EntityTypeBuilder<BrandSupplier> builder)
    {
        builder.ToTable("BrandSuppliers");
        builder.HasKey(s => s.Id);
        builder.Property(s => s.SupplierName).HasMaxLength(200).IsRequired();
        builder.Property(s => s.RelationshipType).HasMaxLength(50).IsRequired().HasDefaultValue("AuthorizedDistributor");
        builder.Property(s => s.ContractNumber).HasMaxLength(100);
        builder.Property(s => s.Notes).HasMaxLength(500);
        builder.Property(s => s.IsAuthorized).HasDefaultValue(true);
        builder.Property(s => s.IsActive).HasDefaultValue(true);

        builder.HasIndex(s => new { s.BrandId, s.SupplierId }).IsUnique();
    }
}

public sealed class BrandDocumentConfiguration : IEntityTypeConfiguration<BrandDocument>
{
    public void Configure(EntityTypeBuilder<BrandDocument> builder)
    {
        builder.ToTable("BrandDocuments");
        builder.HasKey(d => d.Id);
        builder.Property(d => d.DocumentType).HasMaxLength(50).IsRequired();
        builder.Property(d => d.Title).HasMaxLength(200).IsRequired();
        builder.Property(d => d.DocumentNumber).HasMaxLength(100);
        builder.Property(d => d.FileUrl).HasMaxLength(500).IsRequired();
        builder.Property(d => d.FileName).HasMaxLength(255).IsRequired();
        builder.Property(d => d.VerificationStatus).HasMaxLength(50).IsRequired().HasDefaultValue("NotReviewed");
        builder.Property(d => d.VerifiedBy).HasMaxLength(100);
        builder.Property(d => d.VerificationNotes).HasMaxLength(500);
        builder.Property(d => d.Notes).HasMaxLength(500);
    }
}

public sealed class ItemUomConversionConfiguration : IEntityTypeConfiguration<ItemUomConversion>
{
    public void Configure(EntityTypeBuilder<ItemUomConversion> builder)
    {
        builder.ToTable("ItemUomConversions");
        builder.HasKey(c => c.Id);
        builder.Property(c => c.ConversionFactor).HasPrecision(18, 6).IsRequired();
        builder.Property(c => c.Notes).HasMaxLength(500);
        builder.Property(c => c.IsActive).HasDefaultValue(true);

        builder.HasIndex(c => new { c.ItemId, c.FromUomId, c.ToUomId }).IsUnique();

        builder.HasOne(c => c.FromUom)
            .WithMany()
            .HasForeignKey(c => c.FromUomId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(c => c.ToUom)
            .WithMany()
            .HasForeignKey(c => c.ToUomId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class PackagingDefinitionConfiguration : IEntityTypeConfiguration<PackagingDefinition>
{
    public void Configure(EntityTypeBuilder<PackagingDefinition> builder)
    {
        builder.ToTable("PackagingDefinitions");
        builder.HasKey(p => p.Id);
        builder.Property(p => p.LevelName).HasMaxLength(50).IsRequired();
        builder.Property(p => p.QuantityInBaseUom).HasPrecision(18, 4).IsRequired();
        builder.Property(p => p.Barcode).HasMaxLength(100);
        builder.Property(p => p.BarcodeType).HasMaxLength(50);
        builder.Property(p => p.LengthCm).HasPrecision(10, 2);
        builder.Property(p => p.WidthCm).HasPrecision(10, 2);
        builder.Property(p => p.HeightCm).HasPrecision(10, 2);
        builder.Property(p => p.GrossWeightKg).HasPrecision(10, 3);
        builder.Property(p => p.NetWeightKg).HasPrecision(10, 3);
        builder.Property(p => p.IsActive).HasDefaultValue(true);

        builder.HasIndex(p => new { p.ItemId, p.Level }).IsUnique();
        builder.HasIndex(p => p.Barcode).HasFilter("[Barcode] IS NOT NULL");

        builder.HasOne(p => p.Uom)
            .WithMany()
            .HasForeignKey(p => p.UomId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
