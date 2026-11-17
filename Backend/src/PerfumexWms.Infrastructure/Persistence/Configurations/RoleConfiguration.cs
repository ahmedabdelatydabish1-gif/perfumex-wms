using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PerfumexWms.Domain.Identity;

namespace PerfumexWms.Infrastructure.Persistence.Configurations;

public sealed class RoleConfiguration : IEntityTypeConfiguration<Role>
{
    public void Configure(EntityTypeBuilder<Role> builder)
    {
        builder.ToTable("Roles");
        builder.HasKey(role => role.Id);
        builder.Property(role => role.Code).HasMaxLength(50).IsRequired();
        builder.Property(role => role.Name).HasMaxLength(200).IsRequired();
        builder.Property(role => role.Description).HasMaxLength(500);
        builder.Property(role => role.IsSystemRole).HasDefaultValue(false);
        builder.Property(role => role.IsSeeded).HasDefaultValue(false);
        builder.Property(role => role.IsActive).HasDefaultValue(true);
        builder.HasIndex(role => role.Code).IsUnique();
        builder.HasMany(role => role.Users)
            .WithOne(userRole => userRole.Role)
            .HasForeignKey(userRole => userRole.RoleId)
            .OnDelete(DeleteBehavior.Restrict);
        builder.HasMany(role => role.Permissions)
            .WithOne(rolePermission => rolePermission.Role)
            .HasForeignKey(rolePermission => rolePermission.RoleId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
