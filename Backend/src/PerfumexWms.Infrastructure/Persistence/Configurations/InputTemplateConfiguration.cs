using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PerfumexWms.Domain.Companies;
using PerfumexWms.Domain.Templates;

namespace PerfumexWms.Infrastructure.Persistence.Configurations;

public sealed class InputTemplateConfiguration : IEntityTypeConfiguration<InputTemplate>
{
    public void Configure(EntityTypeBuilder<InputTemplate> builder)
    {
        builder.ToTable("InputTemplates");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.FormType).HasMaxLength(100).IsRequired();
        builder.Property(x => x.Name).HasMaxLength(200).IsRequired();
        builder.Property(x => x.PayloadJson).HasColumnType("nvarchar(max)").IsRequired();
        builder.Property(x => x.Visibility).HasConversion<string>().HasMaxLength(20).IsRequired();

        builder.HasOne<Company>().WithMany().HasForeignKey(x => x.CompanyId).OnDelete(DeleteBehavior.Restrict);
        builder.HasIndex(x => new { x.CompanyId, x.FormType, x.Visibility });
        builder.HasIndex(x => new { x.OwnerUserId, x.FormType });
    }
}
