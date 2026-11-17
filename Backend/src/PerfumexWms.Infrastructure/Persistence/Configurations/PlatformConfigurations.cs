using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PerfumexWms.Domain.Platform;

namespace PerfumexWms.Infrastructure.Persistence.Configurations;

public class ConfigSettingConfiguration : IEntityTypeConfiguration<ConfigSetting>
{
    public void Configure(EntityTypeBuilder<ConfigSetting> builder)
    {
        builder.ToTable("ConfigSettings");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Key).HasMaxLength(128).IsRequired();
        builder.Property(x => x.ScopeLevel).HasMaxLength(32).IsRequired();
        builder.HasIndex(x => new { x.Key, x.ScopeLevel, x.ScopeId });
    }
}

public class NumberingSequenceConfiguration : IEntityTypeConfiguration<NumberingSequence>
{
    public void Configure(EntityTypeBuilder<NumberingSequence> builder)
    {
        builder.ToTable("NumberingSequences");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.EntityName).HasMaxLength(64).IsRequired();
        builder.Property(x => x.Prefix).HasMaxLength(16);
        builder.HasIndex(x => x.EntityName).IsUnique();
    }
}

public class SavedFilterConfiguration : IEntityTypeConfiguration<SavedFilter>
{
    public void Configure(EntityTypeBuilder<SavedFilter> builder)
    {
        builder.ToTable("SavedFilters");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Name).HasMaxLength(128).IsRequired();
        builder.Property(x => x.EntityName).HasMaxLength(64).IsRequired();
    }
}
