using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PerfumexWms.Domain.Companies;

namespace PerfumexWms.Infrastructure.Persistence.Configurations;

public sealed class CompanyConfiguration : IEntityTypeConfiguration<Company>
{
    public void Configure(EntityTypeBuilder<Company> builder)
    {
        builder.ToTable("Companies");
        builder.HasKey(company => company.Id);

        builder.Property(company => company.Code).HasMaxLength(50).IsRequired();
        builder.Property(company => company.Name).HasMaxLength(200).IsRequired();
        builder.Property(company => company.LegalName).HasMaxLength(300);
        builder.Property(company => company.TaxRegistrationNumber).HasMaxLength(100);
        builder.Property(company => company.VatNumber).HasMaxLength(100);
        builder.Property(company => company.Address).HasMaxLength(1000);
        builder.Property(company => company.CountryCode).HasMaxLength(2);
        builder.Property(company => company.BaseCurrencyCode).HasMaxLength(3);
        builder.Property(company => company.ContactName).HasMaxLength(200);
        builder.Property(company => company.ContactEmail).HasMaxLength(320);
        builder.Property(company => company.ContactPhone).HasMaxLength(50);
        builder.Property(company => company.IsActive).HasDefaultValue(true);

        builder.HasIndex(company => company.Code).IsUnique();
        builder.HasMany(company => company.Branches)
            .WithOne(branch => branch.Company)
            .HasForeignKey(branch => branch.CompanyId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
