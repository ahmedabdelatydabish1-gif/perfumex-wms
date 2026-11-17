using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PerfumexWms.Domain.Inbound;

namespace PerfumexWms.Infrastructure.Persistence.Configurations;

public sealed class AsnConfiguration : IEntityTypeConfiguration<Asn>
{
    public void Configure(EntityTypeBuilder<Asn> builder)
    {
        builder.ToTable("ASNs");
        builder.HasKey(x => x.Id);
        builder.HasIndex(x => x.AsnNumber).IsUnique();
        builder.Property(x => x.AsnNumber).HasMaxLength(50).IsRequired();
        builder.Property(x => x.PoReference).HasMaxLength(100);
        builder.Property(x => x.VehicleInfo).HasMaxLength(200);
        builder.Property(x => x.ShippingReference).HasMaxLength(100);
        builder.Property(x => x.CarrierName).HasMaxLength(100);
        builder.Property(x => x.Status).HasMaxLength(50).IsRequired();

        builder.HasMany(x => x.Lines)
            .WithOne()
            .HasForeignKey(x => x.AsnId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class AsnLineConfiguration : IEntityTypeConfiguration<AsnLine>
{
    public void Configure(EntityTypeBuilder<AsnLine> builder)
    {
        builder.ToTable("ASNLines");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.ExpectedQuantity).HasPrecision(18, 4);
        builder.Property(x => x.ReceivedQuantity).HasPrecision(18, 4);
        builder.Property(x => x.ExpectedBatchCode).HasMaxLength(100);
    }
}

public sealed class InboundAppointmentConfiguration : IEntityTypeConfiguration<InboundAppointment>
{
    public void Configure(EntityTypeBuilder<InboundAppointment> builder)
    {
        builder.ToTable("InboundAppointments");
        builder.HasKey(x => x.Id);
        builder.HasIndex(x => x.AppointmentNumber).IsUnique();
        builder.Property(x => x.AppointmentNumber).HasMaxLength(50).IsRequired();
        builder.Property(x => x.Status).HasMaxLength(50).IsRequired();
        builder.Property(x => x.AssignedTeam).HasMaxLength(100);
    }
}

public sealed class ReceivingSessionConfiguration : IEntityTypeConfiguration<ReceivingSession>
{
    public void Configure(EntityTypeBuilder<ReceivingSession> builder)
    {
        builder.ToTable("ReceivingSessions");
        builder.HasKey(x => x.Id);
        builder.HasIndex(x => x.SessionNumber).IsUnique();
        builder.Property(x => x.SessionNumber).HasMaxLength(50).IsRequired();
        builder.Property(x => x.Status).HasMaxLength(50).IsRequired();
    }
}

public sealed class GrnConfiguration : IEntityTypeConfiguration<Grn>
{
    public void Configure(EntityTypeBuilder<Grn> builder)
    {
        builder.ToTable("GRNs");
        builder.HasKey(x => x.Id);
        builder.HasIndex(x => x.GrnNumber).IsUnique();
        builder.Property(x => x.GrnNumber).HasMaxLength(50).IsRequired();
        builder.Property(x => x.PoReference).HasMaxLength(100);
        builder.Property(x => x.PostingStatus).HasMaxLength(50).IsRequired();

        builder.HasMany(x => x.Lines)
            .WithOne()
            .HasForeignKey(x => x.GrnId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasMany(x => x.Variances)
            .WithOne()
            .HasForeignKey(x => x.GrnId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class GrnLineConfiguration : IEntityTypeConfiguration<GrnLine>
{
    public void Configure(EntityTypeBuilder<GrnLine> builder)
    {
        builder.ToTable("GRNLines");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.ReceivedQuantity).HasPrecision(18, 4);
        builder.Property(x => x.ExpectedQuantity).HasPrecision(18, 4);
        builder.Property(x => x.BatchNumber).HasMaxLength(100);
        builder.Property(x => x.SerialNumber).HasMaxLength(100);
    }
}

public sealed class ReceivingVarianceConfiguration : IEntityTypeConfiguration<ReceivingVariance>
{
    public void Configure(EntityTypeBuilder<ReceivingVariance> builder)
    {
        builder.ToTable("ReceivingVariances");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.ExpectedQuantity).HasPrecision(18, 4);
        builder.Property(x => x.ReceivedQuantity).HasPrecision(18, 4);
        builder.Property(x => x.VarianceQuantity).HasPrecision(18, 4);
        builder.Property(x => x.VarianceType).HasMaxLength(50).IsRequired();
        builder.Property(x => x.ApprovalStatus).HasMaxLength(50).IsRequired();
    }
}

public sealed class CrossDockOrderConfiguration : IEntityTypeConfiguration<CrossDockOrder>
{
    public void Configure(EntityTypeBuilder<CrossDockOrder> builder)
    {
        builder.ToTable("CrossDockOrders");
        builder.HasKey(x => x.Id);
        builder.HasIndex(x => x.CrossDockNumber).IsUnique();
        builder.Property(x => x.CrossDockNumber).HasMaxLength(50).IsRequired();
        builder.Property(x => x.Quantity).HasPrecision(18, 4);
        builder.Property(x => x.Status).HasMaxLength(50).IsRequired();
    }
}

public sealed class SupplierReturnConfiguration : IEntityTypeConfiguration<SupplierReturn>
{
    public void Configure(EntityTypeBuilder<SupplierReturn> builder)
    {
        builder.ToTable("SupplierReturns");
        builder.HasKey(x => x.Id);
        builder.HasIndex(x => x.ReturnNumber).IsUnique();
        builder.Property(x => x.ReturnNumber).HasMaxLength(50).IsRequired();
        builder.Property(x => x.ReasonCode).HasMaxLength(50).IsRequired();
        builder.Property(x => x.Status).HasMaxLength(50).IsRequired();

        builder.HasMany(x => x.Lines)
            .WithOne()
            .HasForeignKey(x => x.SupplierReturnId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class SupplierReturnLineConfiguration : IEntityTypeConfiguration<SupplierReturnLine>
{
    public void Configure(EntityTypeBuilder<SupplierReturnLine> builder)
    {
        builder.ToTable("SupplierReturnLines");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Quantity).HasPrecision(18, 4);
    }
}

public sealed class InboundPolicySettingConfiguration : IEntityTypeConfiguration<InboundPolicySetting>
{
    public void Configure(EntityTypeBuilder<InboundPolicySetting> builder)
    {
        builder.ToTable("InboundPolicySettings");
        builder.HasKey(x => x.Id);
        builder.HasIndex(x => x.WarehouseId).IsUnique();
        builder.Property(x => x.OverReceiptTolerancePercentage).HasPrecision(8, 2);
    }
}
