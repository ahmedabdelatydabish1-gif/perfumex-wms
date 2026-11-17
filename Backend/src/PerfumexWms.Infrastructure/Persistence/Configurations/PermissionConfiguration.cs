using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PerfumexWms.Domain.Identity;

namespace PerfumexWms.Infrastructure.Persistence.Configurations;

public sealed class PermissionConfiguration : IEntityTypeConfiguration<Permission>
{
    public void Configure(EntityTypeBuilder<Permission> builder)
    {
        builder.ToTable("Permissions");
        builder.HasKey(permission => permission.Id);
        builder.Property(permission => permission.Code).HasMaxLength(100).IsRequired();
        builder.Property(permission => permission.Name).HasMaxLength(200).IsRequired();
        builder.Property(permission => permission.Description).HasMaxLength(500);
        builder.Property(permission => permission.IsActive).HasDefaultValue(true);
        builder.Property(permission => permission.Module).HasMaxLength(100).IsRequired();
        builder.Property(permission => permission.Operation).HasMaxLength(30).IsRequired();
        builder.HasIndex(permission => new { permission.Module, permission.Operation });
        builder.HasIndex(permission => permission.Code).IsUnique();
        builder.HasMany(permission => permission.Roles)
            .WithOne(rolePermission => rolePermission.Permission)
            .HasForeignKey(rolePermission => rolePermission.PermissionId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
