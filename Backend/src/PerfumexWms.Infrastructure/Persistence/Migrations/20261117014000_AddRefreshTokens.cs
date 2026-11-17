using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using PerfumexWms.Infrastructure.Persistence;
#nullable disable
namespace PerfumexWms.Infrastructure.Persistence.Migrations;
[DbContext(typeof(AppDbContext))]
[Migration("20261117014000_AddRefreshTokens")]
public partial class AddRefreshTokens:Migration
{
 protected override void Up(MigrationBuilder m)
 {
  m.CreateTable(name:"RefreshTokens",columns:t=>new { Id=t.Column<Guid>(type:"uniqueidentifier",nullable:false),UserId=t.Column<Guid>(type:"uniqueidentifier",nullable:false),FamilyId=t.Column<Guid>(type:"uniqueidentifier",nullable:false),TokenHash=t.Column<string>(type:"nvarchar(64)",maxLength:64,nullable:false),ExpiresAtUtc=t.Column<DateTime>(type:"datetime2",nullable:false),RevokedAtUtc=t.Column<DateTime>(type:"datetime2",nullable:true),ReplacedByTokenHash=t.Column<string>(type:"nvarchar(64)",maxLength:64,nullable:true),CreatedAt=t.Column<DateTime>(type:"datetime2",nullable:false),CreatedBy=t.Column<string>(type:"nvarchar(100)",maxLength:100,nullable:true),UpdatedAt=t.Column<DateTime>(type:"datetime2",nullable:true),UpdatedBy=t.Column<string>(type:"nvarchar(100)",maxLength:100,nullable:true),IsDeleted=t.Column<bool>(type:"bit",nullable:false),RowVersion=t.Column<byte[]>(type:"rowversion",rowVersion:true,nullable:false)},constraints:t=>{t.PrimaryKey("PK_RefreshTokens",x=>x.Id);t.ForeignKey("FK_RefreshTokens_Users_UserId",x=>x.UserId,"Users","Id",onDelete:ReferentialAction.Restrict);});
  m.CreateIndex("IX_RefreshTokens_TokenHash","RefreshTokens","TokenHash",unique:true);m.CreateIndex("IX_RefreshTokens_UserId_FamilyId","RefreshTokens",new[]{"UserId","FamilyId"});
 }
 protected override void Down(MigrationBuilder m)=>m.DropTable("RefreshTokens");
}
