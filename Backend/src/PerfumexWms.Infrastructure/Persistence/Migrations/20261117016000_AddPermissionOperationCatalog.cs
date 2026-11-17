using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using PerfumexWms.Infrastructure.Persistence;
#nullable disable
namespace PerfumexWms.Infrastructure.Persistence.Migrations;
[DbContext(typeof(AppDbContext))]
[Migration("20261117016000_AddPermissionOperationCatalog")]
public partial class AddPermissionOperationCatalog:Migration
{
 protected override void Up(MigrationBuilder m){m.AddColumn<string>(name:"Module",table:"Permissions",type:"nvarchar(100)",maxLength:100,nullable:false,defaultValue:"General");m.AddColumn<string>(name:"Operation",table:"Permissions",type:"nvarchar(30)",maxLength:30,nullable:false,defaultValue:"View");m.CreateIndex(name:"IX_Permissions_Module_Operation",table:"Permissions",columns:new[]{"Module","Operation"});}
 protected override void Down(MigrationBuilder m){m.DropIndex(name:"IX_Permissions_Module_Operation",table:"Permissions");m.DropColumn(name:"Module",table:"Permissions");m.DropColumn(name:"Operation",table:"Permissions");}
}
