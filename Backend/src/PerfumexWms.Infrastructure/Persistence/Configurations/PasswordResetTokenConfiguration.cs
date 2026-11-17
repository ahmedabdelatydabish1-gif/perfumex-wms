using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PerfumexWms.Domain.Identity;
namespace PerfumexWms.Infrastructure.Persistence.Configurations;
public sealed class PasswordResetTokenConfiguration : IEntityTypeConfiguration<PasswordResetToken>
{
    public void Configure(EntityTypeBuilder<PasswordResetToken> builder)
    {
        builder.ToTable("PasswordResetTokens"); builder.HasKey(x=>x.Id);
        builder.Property(x=>x.TokenHash).HasMaxLength(128).IsRequired();
        builder.HasIndex(x=>x.TokenHash).IsUnique();
        builder.HasIndex(x=>new{x.UserId,x.ExpiresAtUtc});
        builder.HasOne(x=>x.User).WithMany().HasForeignKey(x=>x.UserId).OnDelete(DeleteBehavior.Restrict);
    }
}
