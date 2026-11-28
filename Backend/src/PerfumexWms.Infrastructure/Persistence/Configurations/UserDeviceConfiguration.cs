using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PerfumexWms.Domain.Identity;
namespace PerfumexWms.Infrastructure.Persistence.Configurations; public sealed class UserDeviceConfiguration : IEntityTypeConfiguration<UserDevice> { public void Configure(EntityTypeBuilder<UserDevice> b) { b.ToTable("UserDevices"); b.HasKey(x => x.Id); b.Property(x => x.DeviceKey).HasMaxLength(100).IsRequired(); b.Property(x => x.Name).HasMaxLength(100); b.Property(x => x.UserAgent).HasMaxLength(512); b.Property(x => x.LastIpAddress).HasMaxLength(64); b.HasIndex(x => new { x.UserId, x.DeviceKey }).IsUnique().HasFilter("[IsDeleted] = 0"); b.HasOne(x => x.User).WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Restrict); } }
