using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using PerfumexWms.Infrastructure.Persistence;
#nullable disable
namespace PerfumexWms.Infrastructure.Persistence.Migrations;
[DbContext(typeof(AppDbContext))]
[Migration("20261117015000_AddUserMfa")]
public partial class AddUserMfa:Migration
{
 protected override void Up(MigrationBuilder m)=>m.CreateTable(name:"UserMfas",columns:t=>new{Id=t.Column<Guid>(type:"uniqueidentifier",nullable:false),UserId=t.Column<Guid>(type:"uniqueidentifier",nullable:false),EncryptedTotpSecret=t.Column<string>(type:"nvarchar(512)",maxLength:512,nullable:true),IsEnabled=t.Column<bool>(type:"bit",nullable:false),EnabledAtUtc=t.Column<DateTime>(type:"datetime2",nullable:true),LastAcceptedTotpStep=t.Column<long>(type:"bigint",nullable:true),RecoveryCodeHashesJson=t.Column<string>(type:"nvarchar(2000)",maxLength:2000,nullable:false),CreatedAt=t.Column<DateTime>(type:"datetime2",nullable:false),CreatedBy=t.Column<string>(type:"nvarchar(100)",maxLength:100,nullable:true),UpdatedAt=t.Column<DateTime>(type:"datetime2",nullable:true),UpdatedBy=t.Column<string>(type:"nvarchar(100)",maxLength:100,nullable:true),IsDeleted=t.Column<bool>(type:"bit",nullable:false),RowVersion=t.Column<byte[]>(type:"rowversion",rowVersion:true,nullable:false)},constraints:t=>{t.PrimaryKey("PK_UserMfas",x=>x.Id);t.ForeignKey("FK_UserMfas_Users_UserId",x=>x.UserId,"Users","Id",onDelete:ReferentialAction.Restrict);});
 protected override void Down(MigrationBuilder m)=>m.DropTable("UserMfas");
}
