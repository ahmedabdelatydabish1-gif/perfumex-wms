using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Domain.Reference;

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

        builder.HasOne(b => b.Country)
            .WithMany()
            .HasForeignKey(b => b.CountryCode)
            .HasPrincipalKey(country => country.Code)
            .OnDelete(DeleteBehavior.SetNull);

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

public sealed class ItemConfiguration : IEntityTypeConfiguration<Item>
{
    public void Configure(EntityTypeBuilder<Item> builder)
    {
        builder.ToTable("Items");
        builder.HasKey(i => i.Id);
        builder.Property(i => i.Sku).HasMaxLength(100).IsRequired();
        builder.Property(i => i.NameEn).HasMaxLength(200).IsRequired();
        builder.Property(i => i.NameAr).HasMaxLength(200);
        builder.Property(i => i.Description).HasMaxLength(1000);
        builder.Property(i => i.Status).HasMaxLength(50).IsRequired().HasDefaultValue("Active");
        builder.Property(i => i.Barcode).HasMaxLength(100);
        builder.Property(i => i.Size).HasMaxLength(50);
        builder.Property(i => i.Concentration).HasMaxLength(50);
        builder.Property(i => i.StorageType).HasMaxLength(50);

        builder.Property(i => i.WeightKg).HasPrecision(10, 3);
        builder.Property(i => i.LengthCm).HasPrecision(10, 2);
        builder.Property(i => i.WidthCm).HasPrecision(10, 2);
        builder.Property(i => i.HeightCm).HasPrecision(10, 2);
        builder.Property(i => i.TemperatureMin).HasPrecision(6, 2);
        builder.Property(i => i.TemperatureMax).HasPrecision(6, 2);
        builder.Property(i => i.HumidityMin).HasPrecision(6, 2);
        builder.Property(i => i.HumidityMax).HasPrecision(6, 2);

        builder.Property(i => i.MinStock).HasPrecision(18, 4);
        builder.Property(i => i.MaxStock).HasPrecision(18, 4);
        builder.Property(i => i.ReorderPoint).HasPrecision(18, 4);
        builder.Property(i => i.SafetyStock).HasPrecision(18, 4);

        builder.HasIndex(i => i.Sku).IsUnique();
        builder.HasIndex(i => i.Barcode).HasFilter("[Barcode] IS NOT NULL");
        builder.HasIndex(i => new { i.CategoryId, i.BrandId, i.Status });

        builder.HasOne(i => i.Category)
            .WithMany()
            .HasForeignKey(i => i.CategoryId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(i => i.Brand)
            .WithMany(b => b.Items)
            .HasForeignKey(i => i.BrandId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.HasOne(i => i.Manufacturer)
            .WithMany()
            .HasForeignKey(i => i.ManufacturerId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.HasOne(i => i.ProductType)
            .WithMany()
            .HasForeignKey(i => i.ProductTypeId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(i => i.BaseUom)
            .WithMany()
            .HasForeignKey(i => i.BaseUomId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(i => i.TrackingMethod)
            .WithMany()
            .HasForeignKey(i => i.TrackingMethodId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasMany(i => i.Variants)
            .WithOne(v => v.Item)
            .HasForeignKey(v => v.ItemId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasMany(i => i.StatusHistory)
            .WithOne(h => h.Item)
            .HasForeignKey(h => h.ItemId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasMany(i => i.UomConversions)
            .WithOne()
            .HasForeignKey(c => c.ItemId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasMany(i => i.PackagingDefinitions)
            .WithOne()
            .HasForeignKey(p => p.ItemId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(i => i.FragranceAttributes)
            .WithOne(f => f.Item)
            .HasForeignKey<FragranceAttribute>(f => f.ItemId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(i => i.CosmeticsAttributes)
            .WithOne(c => c.Item)
            .HasForeignKey<CosmeticsAttribute>(c => c.ItemId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class ItemStatusHistoryConfiguration : IEntityTypeConfiguration<ItemStatusHistory>
{
    public void Configure(EntityTypeBuilder<ItemStatusHistory> builder)
    {
        builder.ToTable("ItemStatusHistories");
        builder.HasKey(h => h.Id);
        builder.Property(h => h.OldStatus).HasMaxLength(50).IsRequired();
        builder.Property(h => h.NewStatus).HasMaxLength(50).IsRequired();
        builder.Property(h => h.Reason).HasMaxLength(500);
        builder.Property(h => h.ChangedByUser).HasMaxLength(100);

        builder.HasIndex(h => new { h.ItemId, h.ChangedAt });
    }
}

public sealed class ProductVariantConfiguration : IEntityTypeConfiguration<ProductVariant>
{
    public void Configure(EntityTypeBuilder<ProductVariant> builder)
    {
        builder.ToTable("ProductVariants");
        builder.HasKey(v => v.Id);
        builder.Property(v => v.VariantSku).HasMaxLength(100).IsRequired();
        builder.Property(v => v.Size).HasMaxLength(50);
        builder.Property(v => v.Concentration).HasMaxLength(50);
        builder.Property(v => v.Gender).HasMaxLength(50);
        builder.Property(v => v.PackagingType).HasMaxLength(50);
        builder.Property(v => v.Barcode).HasMaxLength(100);
        builder.Property(v => v.Status).HasMaxLength(50).IsRequired().HasDefaultValue("Active");

        builder.Property(v => v.WeightKg).HasPrecision(10, 3);
        builder.Property(v => v.LengthCm).HasPrecision(10, 2);
        builder.Property(v => v.WidthCm).HasPrecision(10, 2);
        builder.Property(v => v.HeightCm).HasPrecision(10, 2);

        builder.HasIndex(v => v.VariantSku).IsUnique();
        builder.HasIndex(v => v.Barcode).HasFilter("[Barcode] IS NOT NULL");
        builder.HasIndex(v => new { v.ItemId, v.Status });
    }
}

public sealed class FragranceAttributeConfiguration : IEntityTypeConfiguration<FragranceAttribute>
{
    public void Configure(EntityTypeBuilder<FragranceAttribute> builder)
    {
        builder.ToTable("FragranceAttributes");
        builder.HasKey(f => f.Id);
        builder.Property(f => f.Family).HasMaxLength(100).IsRequired();
        builder.Property(f => f.TopNotes).HasMaxLength(500);
        builder.Property(f => f.MiddleNotes).HasMaxLength(500);
        builder.Property(f => f.BaseNotes).HasMaxLength(500);
        builder.Property(f => f.Season).HasMaxLength(100);
        builder.Property(f => f.Occasion).HasMaxLength(100);
        builder.Property(f => f.Description).HasMaxLength(1000);

        builder.HasIndex(f => f.ItemId).IsUnique();
    }
}

public sealed class CosmeticsAttributeConfiguration : IEntityTypeConfiguration<CosmeticsAttribute>
{
    public void Configure(EntityTypeBuilder<CosmeticsAttribute> builder)
    {
        builder.ToTable("CosmeticsAttributes");
        builder.HasKey(c => c.Id);
        builder.Property(c => c.Ingredients).HasMaxLength(2000);
        builder.Property(c => c.SkinType).HasMaxLength(100);
        builder.Property(c => c.Shade).HasMaxLength(100);
        builder.Property(c => c.RegulatoryDocuments).HasMaxLength(1000);
        builder.Property(c => c.Description).HasMaxLength(1000);

        builder.HasIndex(c => c.ItemId).IsUnique();
    }
}

public sealed class ProductConditionConfiguration : IEntityTypeConfiguration<ProductCondition>
{
    public void Configure(EntityTypeBuilder<ProductCondition> builder)
    {
        builder.ToTable("ProductConditions");
        builder.HasKey(c => c.Id);
        builder.Property(c => c.Code).HasMaxLength(50).IsRequired();
        builder.Property(c => c.NameEn).HasMaxLength(100).IsRequired();
        builder.Property(c => c.NameAr).HasMaxLength(100);
        builder.Property(c => c.DefaultStockStatus).HasMaxLength(50).IsRequired().HasDefaultValue("Available");
        builder.Property(c => c.AllowedOperations).HasMaxLength(500).IsRequired();
        builder.Property(c => c.IsActive).HasDefaultValue(true);

        builder.HasIndex(c => c.Code).IsUnique();
    }
}

public sealed class ProductConditionHistoryConfiguration : IEntityTypeConfiguration<ProductConditionHistory>
{
    public void Configure(EntityTypeBuilder<ProductConditionHistory> builder)
    {
        builder.ToTable("ProductConditionHistories");
        builder.HasKey(h => h.Id);
        builder.Property(h => h.BatchNumber).HasMaxLength(100);
        builder.Property(h => h.OldConditionCode).HasMaxLength(50).IsRequired();
        builder.Property(h => h.NewConditionCode).HasMaxLength(50).IsRequired();
        builder.Property(h => h.Reason).HasMaxLength(500);
        builder.Property(h => h.ChangedByUser).HasMaxLength(100);

        builder.HasIndex(h => new { h.ItemId, h.ChangedAt });
    }
}

public sealed class GiftSetDefinitionConfiguration : IEntityTypeConfiguration<GiftSetDefinition>
{
    public void Configure(EntityTypeBuilder<GiftSetDefinition> builder)
    {
        builder.ToTable("GiftSetDefinitions");
        builder.HasKey(g => g.Id);
        builder.Property(g => g.BundleSku).HasMaxLength(100).IsRequired();
        builder.Property(g => g.NameEn).HasMaxLength(200).IsRequired();
        builder.Property(g => g.NameAr).HasMaxLength(200);
        builder.Property(g => g.Type).HasMaxLength(50).IsRequired().HasDefaultValue("PreAssembled");
        builder.Property(g => g.PackagingMaterials).HasMaxLength(500);
        builder.Property(g => g.AssemblyMethod).HasMaxLength(500);
        builder.Property(g => g.Barcode).HasMaxLength(100);
        builder.Property(g => g.Status).HasMaxLength(50).IsRequired().HasDefaultValue("Active");

        builder.HasIndex(g => g.BundleSku).IsUnique();

        builder.HasMany(g => g.Components)
            .WithOne(c => c.GiftSetDefinition)
            .HasForeignKey(c => c.GiftSetDefinitionId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class GiftSetComponentConfiguration : IEntityTypeConfiguration<GiftSetComponent>
{
    public void Configure(EntityTypeBuilder<GiftSetComponent> builder)
    {
        builder.ToTable("GiftSetComponents");
        builder.HasKey(c => c.Id);
        builder.Property(c => c.Quantity).HasPrecision(18, 4).IsRequired();
        builder.Property(c => c.Notes).HasMaxLength(500);

        builder.HasOne(c => c.Item)
            .WithMany()
            .HasForeignKey(c => c.ItemId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(c => c.Variant)
            .WithMany()
            .HasForeignKey(c => c.VariantId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class CustomerConfiguration : IEntityTypeConfiguration<Customer>
{
    public void Configure(EntityTypeBuilder<Customer> builder)
    {
        builder.ToTable("Customers");
        builder.HasKey(c => c.Id);
        builder.Property(c => c.Code).HasMaxLength(50).IsRequired();
        builder.Property(c => c.NameEn).HasMaxLength(200).IsRequired();
        builder.Property(c => c.NameAr).HasMaxLength(200);
        builder.Property(c => c.ContactName).HasMaxLength(100);
        builder.Property(c => c.ContactEmail).HasMaxLength(200);
        builder.Property(c => c.ContactPhone).HasMaxLength(50);
        builder.Property(c => c.Address).HasMaxLength(500);
        builder.Property(c => c.CountryCode).HasMaxLength(2);
        builder.Property(c => c.City).HasMaxLength(100);
        builder.Property(c => c.Type).HasMaxLength(50).IsRequired().HasDefaultValue("Retail");
        builder.Property(c => c.DeliveryPreferences).HasMaxLength(500);
        builder.Property(c => c.Status).HasMaxLength(50).IsRequired().HasDefaultValue("Active");

        builder.HasIndex(c => c.Code).IsUnique();

        builder.HasOne(c => c.Country)
            .WithMany()
            .HasForeignKey(c => c.CountryCode)
            .HasPrincipalKey(country => country.Code)
            .OnDelete(DeleteBehavior.SetNull);
    }
}


public sealed class SupplierConfiguration : IEntityTypeConfiguration<Supplier>
{
    public void Configure(EntityTypeBuilder<Supplier> builder)
    {
        builder.ToTable("Suppliers");
        builder.HasKey(s => s.Id);
        builder.Property(s => s.Code).HasMaxLength(50).IsRequired();
        builder.Property(s => s.NameEn).HasMaxLength(200).IsRequired();
        builder.Property(s => s.NameAr).HasMaxLength(200);
        builder.Property(s => s.Type).HasMaxLength(50).IsRequired().HasDefaultValue("Distributor");
        builder.Property(s => s.Address).HasMaxLength(500);
        builder.Property(s => s.CountryCode).HasMaxLength(2);
        builder.Property(s => s.Phone).HasMaxLength(50);
        builder.Property(s => s.Email).HasMaxLength(200);
        builder.Property(s => s.TaxNumber).HasMaxLength(100);
        builder.Property(s => s.CurrencyCode).HasMaxLength(3).IsRequired().HasDefaultValue("SAR");
        builder.Property(s => s.PaymentTermsRef).HasMaxLength(100);
        builder.Property(s => s.Status).HasMaxLength(50).IsRequired().HasDefaultValue("Active");

        builder.HasIndex(s => s.Code).IsUnique();

        builder.HasOne(s => s.Country)
            .WithMany()
            .HasForeignKey(s => s.CountryCode)
            .HasPrincipalKey(country => country.Code)
            .OnDelete(DeleteBehavior.SetNull);

        builder.HasMany(s => s.Contacts)
            .WithOne(c => c.Supplier)
            .HasForeignKey(c => c.SupplierId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasMany(s => s.Documents)
            .WithOne(d => d.Supplier)
            .HasForeignKey(d => d.SupplierId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasMany(s => s.Brands)
            .WithOne(b => b.Supplier)
            .HasForeignKey(b => b.SupplierId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasMany(s => s.Items)
            .WithOne(i => i.Supplier)
            .HasForeignKey(i => i.SupplierId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasMany(s => s.PerformanceRecords)
            .WithOne(p => p.Supplier)
            .HasForeignKey(p => p.SupplierId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class SupplierContactConfiguration : IEntityTypeConfiguration<SupplierContact>
{
    public void Configure(EntityTypeBuilder<SupplierContact> builder)
    {
        builder.ToTable("SupplierContacts");
        builder.HasKey(c => c.Id);
        builder.Property(c => c.Name).HasMaxLength(100).IsRequired();
        builder.Property(c => c.JobTitle).HasMaxLength(100);
        builder.Property(c => c.Email).HasMaxLength(200);
        builder.Property(c => c.Phone).HasMaxLength(50);
        builder.Property(c => c.Notes).HasMaxLength(500);
    }
}

public sealed class SupplierDocumentConfiguration : IEntityTypeConfiguration<SupplierDocument>
{
    public void Configure(EntityTypeBuilder<SupplierDocument> builder)
    {
        builder.ToTable("SupplierDocuments");
        builder.HasKey(d => d.Id);
        builder.Property(d => d.Type).HasMaxLength(100).IsRequired();
        builder.Property(d => d.DocumentNumber).HasMaxLength(100).IsRequired();
        builder.Property(d => d.AttachmentUrl).HasMaxLength(1000);
        builder.Property(d => d.ReviewStatus).HasMaxLength(50).IsRequired().HasDefaultValue("Pending");
        builder.Property(d => d.ReviewedBy).HasMaxLength(100);
        builder.Property(d => d.RejectionReason).HasMaxLength(500);
        builder.Property(d => d.Version).HasDefaultValue(1);
    }
}

public sealed class SupplierBrandConfiguration : IEntityTypeConfiguration<SupplierBrand>
{
    public void Configure(EntityTypeBuilder<SupplierBrand> builder)
    {
        builder.ToTable("SupplierBrands");
        builder.HasKey(b => b.Id);
        builder.Property(b => b.RelationshipType).HasMaxLength(100).IsRequired().HasDefaultValue("AuthorizedDistributor");

        builder.HasOne(b => b.Brand)
            .WithMany()
            .HasForeignKey(b => b.BrandId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class SupplierItemConfiguration : IEntityTypeConfiguration<SupplierItem>
{
    public void Configure(EntityTypeBuilder<SupplierItem> builder)
    {
        builder.ToTable("SupplierItems");
        builder.HasKey(i => i.Id);
        builder.Property(i => i.SupplierItemCode).HasMaxLength(100).IsRequired();
        builder.Property(i => i.PriceReference).HasPrecision(18, 4).IsRequired();
        builder.Property(i => i.CurrencyCode).HasMaxLength(3).IsRequired().HasDefaultValue("SAR");
        builder.Property(i => i.Moq).HasPrecision(18, 4).HasDefaultValue(1);
        builder.Property(i => i.LeadTimeDays).HasDefaultValue(7);
        builder.Property(i => i.Status).HasMaxLength(50).IsRequired().HasDefaultValue("Active");

        builder.HasOne(i => i.Item)
            .WithMany()
            .HasForeignKey(i => i.ItemId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class SupplierPriceListConfiguration : IEntityTypeConfiguration<SupplierPriceList>
{
    public void Configure(EntityTypeBuilder<SupplierPriceList> builder)
    {
        builder.ToTable("SupplierPriceLists");
        builder.HasKey(p => p.Id);
        builder.Property(p => p.Name).HasMaxLength(200).IsRequired();
        builder.Property(p => p.CurrencyCode).HasMaxLength(3).IsRequired().HasDefaultValue("SAR");
        builder.Property(p => p.Notes).HasMaxLength(500);
    }
}

public sealed class SupplierPerformanceRecordConfiguration : IEntityTypeConfiguration<SupplierPerformanceRecord>
{
    public void Configure(EntityTypeBuilder<SupplierPerformanceRecord> builder)
    {
        builder.ToTable("SupplierPerformanceRecords");
        builder.HasKey(p => p.Id);
        builder.Property(p => p.OnTimeDeliveryRate).HasPrecision(5, 2);
        builder.Property(p => p.QcPassRate).HasPrecision(5, 2);
        builder.Property(p => p.ReceivingAccuracyRate).HasPrecision(5, 2);
    }
}

public sealed class BarcodeConfiguration : IEntityTypeConfiguration<Barcode>
{
    public void Configure(EntityTypeBuilder<Barcode> builder)
    {
        builder.ToTable("Barcodes");
        builder.HasKey(b => b.Id);
        builder.Property(b => b.Value).HasMaxLength(100).IsRequired();
        builder.Property(b => b.Type).HasMaxLength(50).IsRequired();
        builder.Property(b => b.LinkedEntityType).HasMaxLength(50).IsRequired();
        builder.Property(b => b.Source).HasMaxLength(50).IsRequired().HasDefaultValue("Internal");
        builder.Property(b => b.Status).HasMaxLength(50).IsRequired().HasDefaultValue("Active");
        builder.Property(b => b.Notes).HasMaxLength(500);

        builder.HasIndex(b => new { b.Value, b.Type });
    }
}

public sealed class BarcodeTemplateConfiguration : IEntityTypeConfiguration<BarcodeTemplate>
{
    public void Configure(EntityTypeBuilder<BarcodeTemplate> builder)
    {
        builder.ToTable("BarcodeTemplates");
        builder.HasKey(t => t.Id);
        builder.Property(t => t.Code).HasMaxLength(50).IsRequired();
        builder.Property(t => t.Name).HasMaxLength(200).IsRequired();
        builder.Property(t => t.EntityType).HasMaxLength(50).IsRequired();
        builder.Property(t => t.TemplateType).HasMaxLength(20).IsRequired().HasDefaultValue("ZPL");
        builder.Property(t => t.LayoutDefinition).HasMaxLength(4000).IsRequired();
        builder.Property(t => t.SupportedFields).HasMaxLength(1000);

        builder.HasIndex(t => t.Code).IsUnique();
    }
}

public sealed class BarcodePrintJobConfiguration : IEntityTypeConfiguration<BarcodePrintJob>
{
    public void Configure(EntityTypeBuilder<BarcodePrintJob> builder)
    {
        builder.ToTable("BarcodePrintJobs");
        builder.HasKey(j => j.Id);
        builder.Property(j => j.EntityType).HasMaxLength(50).IsRequired();
        builder.Property(j => j.PrinterName).HasMaxLength(100);
        builder.Property(j => j.Status).HasMaxLength(50).IsRequired().HasDefaultValue("Completed");

        builder.HasOne(j => j.Template)
            .WithMany()
            .HasForeignKey(j => j.TemplateId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class BarcodePrintHistoryConfiguration : IEntityTypeConfiguration<BarcodePrintHistory>
{
    public void Configure(EntityTypeBuilder<BarcodePrintHistory> builder)
    {
        builder.ToTable("BarcodePrintHistories");
        builder.HasKey(h => h.Id);
        builder.Property(h => h.BarcodeValue).HasMaxLength(100).IsRequired();
        builder.Property(h => h.EntityType).HasMaxLength(50).IsRequired();
        builder.Property(h => h.PrintedBy).HasMaxLength(100);
        builder.Property(h => h.Reason).HasMaxLength(500);
    }
}
