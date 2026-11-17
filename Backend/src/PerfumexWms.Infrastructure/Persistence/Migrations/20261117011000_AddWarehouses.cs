using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using PerfumexWms.Infrastructure.Persistence;

#nullable disable

namespace PerfumexWms.Infrastructure.Persistence.Migrations;

[DbContext(typeof(AppDbContext))]
[Migration("20261117011000_AddWarehouses")]
public partial class AddWarehouses : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddUniqueConstraint(name: "AK_Branches_CompanyId_Id", table: "Branches", columns: new[] { "CompanyId", "Id" });
        migrationBuilder.CreateTable(
            name: "Warehouses",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                CompanyId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                BranchId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                Code = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                Name = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                Type = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                Address = table.Column<string>(type: "nvarchar(1000)", maxLength: 1000, nullable: true),
                ManagerUserId = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                Capacity = table.Column<decimal>(type: "decimal(18,3)", precision: 18, scale: 3, nullable: true),
                IsActive = table.Column<bool>(type: "bit", nullable: false, defaultValue: true),
                CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                CreatedBy = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                UpdatedBy = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                IsDeleted = table.Column<bool>(type: "bit", nullable: false),
                RowVersion = table.Column<byte[]>(type: "rowversion", rowVersion: true, nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_Warehouses", x => x.Id);
                table.UniqueConstraint("AK_Warehouses_CompanyId_Id", x => new { x.CompanyId, x.Id });
                table.ForeignKey("FK_Warehouses_Companies_CompanyId", x => x.CompanyId, "Companies", "Id", onDelete: ReferentialAction.Restrict);
                table.ForeignKey(name: "FK_Warehouses_Branches_CompanyId_BranchId", columns: x => new { x.CompanyId, x.BranchId }, principalTable: "Branches", principalColumns: new[] { "CompanyId", "Id" }, onDelete: ReferentialAction.Restrict);
                table.ForeignKey("FK_Warehouses_Users_ManagerUserId", x => x.ManagerUserId, "Users", "Id", onDelete: ReferentialAction.Restrict);
            });
        migrationBuilder.CreateIndex("IX_Warehouses_CompanyId_Code", "Warehouses", new[] { "CompanyId", "Code" }, unique: true);
        migrationBuilder.CreateIndex("IX_Warehouses_CompanyId_BranchId", "Warehouses", new[] { "CompanyId", "BranchId" });
        migrationBuilder.CreateIndex("IX_Warehouses_ManagerUserId", "Warehouses", "ManagerUserId");
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(name: "Warehouses");
        migrationBuilder.DropUniqueConstraint(name: "AK_Branches_CompanyId_Id", table: "Branches");
    }
}
