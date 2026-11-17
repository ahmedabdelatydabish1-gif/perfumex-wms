using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PerfumexWms.Domain.Quality;

namespace PerfumexWms.Infrastructure.Persistence.Configurations;

public sealed class QcInspectionTemplateConfiguration : IEntityTypeConfiguration<QcInspectionTemplate>
{
    public void Configure(EntityTypeBuilder<QcInspectionTemplate> builder)
    {
        builder.ToTable("QCInspectionTemplates");
        builder.HasKey(x => x.Id);
        builder.HasIndex(x => new { x.Code, x.Version }).IsUnique();
        builder.Property(x => x.Code).HasMaxLength(50).IsRequired();
        builder.Property(x => x.Name).HasMaxLength(150).IsRequired();
        builder.Property(x => x.TargetType).HasMaxLength(50).IsRequired();
        builder.Property(x => x.Version).HasMaxLength(20).IsRequired();
        builder.Property(x => x.ApprovalStatus).HasMaxLength(50).IsRequired();

        builder.HasMany(x => x.Checklists)
            .WithOne()
            .HasForeignKey(x => x.TemplateId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasMany(x => x.SamplingRules)
            .WithOne()
            .HasForeignKey(x => x.TemplateId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class QcChecklistConfiguration : IEntityTypeConfiguration<QcChecklist>
{
    public void Configure(EntityTypeBuilder<QcChecklist> builder)
    {
        builder.ToTable("QCChecklists");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.SectionName).HasMaxLength(100).IsRequired();

        builder.HasMany(x => x.Items)
            .WithOne()
            .HasForeignKey(x => x.ChecklistId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class QcChecklistItemConfiguration : IEntityTypeConfiguration<QcChecklistItem>
{
    public void Configure(EntityTypeBuilder<QcChecklistItem> builder)
    {
        builder.ToTable("QCChecklistItems");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.CheckpointName).HasMaxLength(150).IsRequired();
        builder.Property(x => x.ResultType).HasMaxLength(50).IsRequired();
    }
}

public sealed class QcSamplingRuleConfiguration : IEntityTypeConfiguration<QcSamplingRule>
{
    public void Configure(EntityTypeBuilder<QcSamplingRule> builder)
    {
        builder.ToTable("QCSamplingRules");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Strategy).HasMaxLength(50).IsRequired();
        builder.Property(x => x.ParameterValue).HasPrecision(18, 4);
    }
}

public sealed class QcInspectionConfiguration : IEntityTypeConfiguration<QcInspection>
{
    public void Configure(EntityTypeBuilder<QcInspection> builder)
    {
        builder.ToTable("QCInspections");
        builder.HasKey(x => x.Id);
        builder.HasIndex(x => x.InspectionNumber).IsUnique();
        builder.Property(x => x.InspectionNumber).HasMaxLength(50).IsRequired();
        builder.Property(x => x.Outcome).HasMaxLength(50).IsRequired();
        builder.Property(x => x.TotalReceivedQuantity).HasPrecision(18, 4);
        builder.Property(x => x.AcceptedQuantity).HasPrecision(18, 4);
        builder.Property(x => x.RejectedQuantity).HasPrecision(18, 4);
        builder.Property(x => x.QuarantinedQuantity).HasPrecision(18, 4);

        builder.HasMany(x => x.Lines)
            .WithOne()
            .HasForeignKey(x => x.InspectionId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class QcInspectionLineConfiguration : IEntityTypeConfiguration<QcInspectionLine>
{
    public void Configure(EntityTypeBuilder<QcInspectionLine> builder)
    {
        builder.ToTable("QCInspectionLines");
        builder.HasKey(x => x.Id);
    }
}

public sealed class QuarantineRecordConfiguration : IEntityTypeConfiguration<QuarantineRecord>
{
    public void Configure(EntityTypeBuilder<QuarantineRecord> builder)
    {
        builder.ToTable("QuarantineRecords");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Quantity).HasPrecision(18, 4);
        builder.Property(x => x.Reason).HasMaxLength(250).IsRequired();
        builder.Property(x => x.Status).HasMaxLength(50).IsRequired();
    }
}

public sealed class NonConformanceReportConfiguration : IEntityTypeConfiguration<NonConformanceReport>
{
    public void Configure(EntityTypeBuilder<NonConformanceReport> builder)
    {
        builder.ToTable("NonConformanceReports");
        builder.HasKey(x => x.Id);
        builder.HasIndex(x => x.NcrNumber).IsUnique();
        builder.Property(x => x.NcrNumber).HasMaxLength(50).IsRequired();
        builder.Property(x => x.Title).HasMaxLength(200).IsRequired();
        builder.Property(x => x.Severity).HasMaxLength(50).IsRequired();
        builder.Property(x => x.Status).HasMaxLength(50).IsRequired();

        builder.HasMany(x => x.CorrectiveActions)
            .WithOne()
            .HasForeignKey(x => x.NcrId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class CorrectiveActionConfiguration : IEntityTypeConfiguration<CorrectiveAction>
{
    public void Configure(EntityTypeBuilder<CorrectiveAction> builder)
    {
        builder.ToTable("CorrectiveActions");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.ActionDescription).HasMaxLength(500).IsRequired();
        builder.Property(x => x.AssignedTo).HasMaxLength(100).IsRequired();
        builder.Property(x => x.ActionType).HasMaxLength(50).IsRequired();
        builder.Property(x => x.Status).HasMaxLength(50).IsRequired();
    }
}

public sealed class AuthenticityReviewConfiguration : IEntityTypeConfiguration<AuthenticityReview>
{
    public void Configure(EntityTypeBuilder<AuthenticityReview> builder)
    {
        builder.ToTable("AuthenticityReviews");
        builder.HasKey(x => x.Id);
        builder.HasIndex(x => x.ReviewNumber).IsUnique();
        builder.Property(x => x.ReviewNumber).HasMaxLength(50).IsRequired();
        builder.Property(x => x.WorkflowStatus).HasMaxLength(50).IsRequired();

        builder.HasMany(x => x.Documents)
            .WithOne()
            .HasForeignKey(x => x.ReviewId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasMany(x => x.Evidences)
            .WithOne()
            .HasForeignKey(x => x.ReviewId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasMany(x => x.Actions)
            .WithOne()
            .HasForeignKey(x => x.ReviewId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class AuthenticityDocumentConfiguration : IEntityTypeConfiguration<AuthenticityDocument>
{
    public void Configure(EntityTypeBuilder<AuthenticityDocument> builder)
    {
        builder.ToTable("AuthenticityDocuments");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.DocumentType).HasMaxLength(100).IsRequired();
        builder.Property(x => x.DocumentReference).HasMaxLength(100).IsRequired();
        builder.Property(x => x.DocumentUrl).HasMaxLength(500).IsRequired();
    }
}

public sealed class AuthenticityEvidenceConfiguration : IEntityTypeConfiguration<AuthenticityEvidence>
{
    public void Configure(EntityTypeBuilder<AuthenticityEvidence> builder)
    {
        builder.ToTable("AuthenticityEvidences");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.EvidenceType).HasMaxLength(100).IsRequired();
        builder.Property(x => x.Description).HasMaxLength(500).IsRequired();
    }
}

public sealed class AuthenticityInvestigationActionConfiguration : IEntityTypeConfiguration<AuthenticityInvestigationAction>
{
    public void Configure(EntityTypeBuilder<AuthenticityInvestigationAction> builder)
    {
        builder.ToTable("AuthenticityInvestigationActions");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.ActionDescription).HasMaxLength(500).IsRequired();
        builder.Property(x => x.TakenByUserId).HasMaxLength(100).IsRequired();
    }
}
