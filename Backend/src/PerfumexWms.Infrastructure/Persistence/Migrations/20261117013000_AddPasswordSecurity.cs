using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using PerfumexWms.Infrastructure.Persistence;
#nullable disable
namespace PerfumexWms.Infrastructure.Persistence.Migrations;
[DbContext(typeof(AppDbContext))]
[Migration("20261117013000_AddPasswordSecurity")]
public partial class AddPasswordSecurity : Migration
{
 protected override void Up(MigrationBuilder migrationBuilder)
 {
  migrationBuilder.AddColumn<string>(name:"PasswordHash",table:"Users",type:"nvarchar(512)",maxLength:512,nullable:true);
  migrationBuilder.AddColumn<int>(name:"FailedLoginCount",table:"Users",type:"int",nullable:false,defaultValue:0);
  migrationBuilder.AddColumn<DateTime>(name:"LockoutEndUtc",table:"Users",type:"datetime2",nullable:true);
  migrationBuilder.AddColumn<DateTime>(name:"PasswordChangedAtUtc",table:"Users",type:"datetime2",nullable:true);
  migrationBuilder.CreateTable(name:"PasswordResetTokens",columns:table=>new { Id=table.Column<Guid>(type:"uniqueidentifier",nullable:false), UserId=table.Column<Guid>(type:"uniqueidentifier",nullable:false), TokenHash=table.Column<string>(type:"nvarchar(128)",maxLength:128,nullable:false), ExpiresAtUtc=table.Column<DateTime>(type:"datetime2",nullable:false), UsedAtUtc=table.Column<DateTime>(type:"datetime2",nullable:true), CreatedAt=table.Column<DateTime>(type:"datetime2",nullable:false), CreatedBy=table.Column<string>(type:"nvarchar(100)",maxLength:100,nullable:true), UpdatedAt=table.Column<DateTime>(type:"datetime2",nullable:true), UpdatedBy=table.Column<string>(type:"nvarchar(100)",maxLength:100,nullable:true), IsDeleted=table.Column<bool>(type:"bit",nullable:false), RowVersion=table.Column<byte[]>(type:"rowversion",rowVersion:true,nullable:false)},constraints:table=>{table.PrimaryKey("PK_PasswordResetTokens",x=>x.Id);table.ForeignKey("FK_PasswordResetTokens_Users_UserId",x=>x.UserId,"Users","Id",onDelete:ReferentialAction.Restrict);});
  migrationBuilder.CreateIndex("IX_PasswordResetTokens_TokenHash","PasswordResetTokens","TokenHash",unique:true);
  migrationBuilder.CreateIndex("IX_PasswordResetTokens_UserId_ExpiresAtUtc","PasswordResetTokens",new[]{"UserId","ExpiresAtUtc"});
 }
 protected override void Down(MigrationBuilder migrationBuilder)
 {
  migrationBuilder.DropTable("PasswordResetTokens");
  migrationBuilder.DropColumn("PasswordChangedAtUtc","Users"); migrationBuilder.DropColumn("LockoutEndUtc","Users"); migrationBuilder.DropColumn("FailedLoginCount","Users"); migrationBuilder.DropColumn("PasswordHash","Users");
 }
}
