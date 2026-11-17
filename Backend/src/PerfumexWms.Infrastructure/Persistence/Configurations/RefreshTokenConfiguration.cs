using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PerfumexWms.Domain.Identity;
namespace PerfumexWms.Infrastructure.Persistence.Configurations;
public sealed class RefreshTokenConfiguration : IEntityTypeConfiguration<RefreshToken>
{
    public void Configure(EntityTypeBuilder<RefreshToken> builder)
    {
        builder.ToTable("RefreshTokens"); builder.HasKey(x=>x.Id);
        builder.Property(x=>x.TokenHash).HasMaxLength(64).IsRequired();
        builder.Property(x=>x.ReplacedByTokenHash).HasMaxLength(64);
        builder.HasIndex(x=>x.TokenHash).IsUnique();
        builder.HasIndex(x=>new{x.UserId,x.FamilyId});
        builder.HasOne(x=>x.User).WithMany().HasForeignKey(x=>x.UserId).OnDelete(DeleteBehavior.Restrict);
    }
}
