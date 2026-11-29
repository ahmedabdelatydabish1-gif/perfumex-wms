using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PerfumexWms.Domain.Ai;

namespace PerfumexWms.Infrastructure.Persistence.Configurations;

public sealed class AiCardConfiguration : IEntityTypeConfiguration<AiCard>
{
    public void Configure(EntityTypeBuilder<AiCard> builder)
    {
        builder.ToTable("AiCards");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Kind).HasMaxLength(20).IsRequired();
        builder.Property(x => x.Status).HasMaxLength(20).IsRequired();
        builder.Property(x => x.Level).HasMaxLength(20).IsRequired();
        builder.Property(x => x.TitleAr).HasMaxLength(300).IsRequired();
        builder.Property(x => x.TitleEn).HasMaxLength(300).IsRequired();
        builder.Property(x => x.SignalAr).HasMaxLength(1000);
        builder.Property(x => x.SignalEn).HasMaxLength(1000);
        builder.Property(x => x.WhyAr).HasMaxLength(2000);
        builder.Property(x => x.WhyEn).HasMaxLength(2000);
        builder.Property(x => x.FactsJson).IsRequired();
        builder.Property(x => x.ActionType).HasMaxLength(100);
        builder.Property(x => x.EditableParamsJson).HasMaxLength(1000);
        builder.Property(x => x.EntityType).HasMaxLength(100);
        builder.Property(x => x.PreparedByKind).HasMaxLength(50).IsRequired();
        builder.Property(x => x.PreparedByName).HasMaxLength(100).IsRequired();
        builder.Property(x => x.DedupeKey).HasMaxLength(300);
        builder.Property(x => x.CreatedByUserId).HasMaxLength(100).IsRequired();
        builder.Property(x => x.DecisionOutcome).HasMaxLength(20);
        builder.Property(x => x.DecidedByUserId).HasMaxLength(100);
        builder.Property(x => x.DecisionNote).HasMaxLength(1000);
        builder.Property(x => x.ExecutionResult).HasMaxLength(1000);
        builder.Ignore(x => x.IsOpen);
        builder.HasIndex(x => new { x.CompanyId, x.Status, x.Kind });
        // One open card per dedupe key: the database enforces what the service checks first.
        builder.HasIndex(x => x.DedupeKey).IsUnique().HasFilter("[DedupeKey] IS NOT NULL AND [Status] = 'Open' AND [IsDeleted] = 0");
    }
}

public sealed class AiPolicyConfiguration : IEntityTypeConfiguration<AiPolicy>
{
    public void Configure(EntityTypeBuilder<AiPolicy> builder)
    {
        builder.ToTable("AiPolicies");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.ActionType).HasMaxLength(100).IsRequired();
        builder.Property(x => x.Level).HasMaxLength(20).IsRequired();
        builder.HasIndex(x => x.ActionType).IsUnique();
    }
}

public sealed class AiToolCallConfiguration : IEntityTypeConfiguration<AiToolCall>
{
    public void Configure(EntityTypeBuilder<AiToolCall> builder)
    {
        builder.ToTable("AiToolCalls");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.UserId).HasMaxLength(100).IsRequired();
        builder.Property(x => x.Tool).HasMaxLength(100).IsRequired();
        builder.Property(x => x.ParamsHash).HasMaxLength(64).IsRequired();
        builder.Property(x => x.Outcome).HasMaxLength(20).IsRequired();
        builder.Property(x => x.CorrelationId).HasMaxLength(100);
        builder.HasIndex(x => new { x.Tool, x.CalledAt });
        builder.HasIndex(x => new { x.UserId, x.CalledAt });
    }
}
