using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PerfumexWms.Domain.Identity;
namespace PerfumexWms.Infrastructure.Persistence.Configurations;

public sealed class UserMfaConfiguration : IEntityTypeConfiguration<UserMfa>
{
    public void Configure(EntityTypeBuilder<UserMfa> b)
    {
        b.ToTable("UserMfas");
        b.HasKey(x => x.Id);
        b.Property(x => x.EncryptedTotpSecret).HasMaxLength(512);
        b.Property(x => x.RecoveryCodeHashesJson).HasMaxLength(2000).IsRequired();
        b.HasIndex(x => x.UserId).IsUnique().HasFilter("[IsDeleted] = 0");
        b.HasOne(x => x.User).WithOne().HasForeignKey<UserMfa>(x => x.UserId).OnDelete(DeleteBehavior.Restrict);
    }
}
