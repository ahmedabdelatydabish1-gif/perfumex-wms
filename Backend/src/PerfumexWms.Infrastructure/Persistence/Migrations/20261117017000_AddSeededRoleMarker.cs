using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using PerfumexWms.Infrastructure.Persistence;
#nullable disable
namespace PerfumexWms.Infrastructure.Persistence.Migrations;
public partial class AddSeededRoleMarker:Migration
{
 protected override void Up(MigrationBuilder m)=>m.AddColumn<bool>(name:"IsSeeded",table:"Roles",type:"bit",nullable:false,defaultValue:false);
 protected override void Down(MigrationBuilder m)=>m.DropColumn(name:"IsSeeded",table:"Roles");
}
