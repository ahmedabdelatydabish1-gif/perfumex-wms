using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PerfumexWms.Domain.Drafts;

namespace PerfumexWms.Infrastructure.Persistence.Configurations;

public sealed class EntityDraftConfiguration : IEntityTypeConfiguration<EntityDraft>
{
    public void Configure(EntityTypeBuilder<EntityDraft> builder)
    {
        builder.ToTable("EntityDrafts");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.FormType).HasMaxLength(100).IsRequired();
        builder.Property(x => x.PayloadJson).HasColumnType("nvarchar(max)").IsRequired();

        // One live draft per user and form. Soft-deleted rows are excluded so a discarded form can be saved again.
        builder.HasIndex(x => new { x.UserId, x.FormType }).IsUnique().HasFilter("[IsDeleted] = 0");
        builder.HasIndex(x => x.UpdatedAt);
    }
}
