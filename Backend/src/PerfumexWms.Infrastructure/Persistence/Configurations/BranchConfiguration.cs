using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PerfumexWms.Domain.Companies;

namespace PerfumexWms.Infrastructure.Persistence.Configurations;

public sealed class BranchConfiguration : IEntityTypeConfiguration<Branch>
{
    public void Configure(EntityTypeBuilder<Branch> builder)
    {
        builder.ToTable("Branches");
        builder.HasKey(branch => branch.Id);

        builder.Property(branch => branch.Code).HasMaxLength(50).IsRequired();
        builder.Property(branch => branch.Name).HasMaxLength(200).IsRequired();
        builder.Property(branch => branch.Address).HasMaxLength(1000);
        builder.Property(branch => branch.ContactName).HasMaxLength(200);
        builder.Property(branch => branch.ContactEmail).HasMaxLength(320);
        builder.Property(branch => branch.ContactPhone).HasMaxLength(50);
        builder.Property(branch => branch.IsActive).HasDefaultValue(true);

        builder.HasIndex(branch => new { branch.CompanyId, branch.Code }).IsUnique();
        builder.HasOne(branch => branch.Company)
            .WithMany(company => company.Branches)
            .HasForeignKey(branch => branch.CompanyId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
