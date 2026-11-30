using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PerfumexWms.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class ItemStorageFlags : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "IsFlammable",
                table: "Items",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "IsFragile",
                table: "Items",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<int>(
                name: "ShelfLifeDays",
                table: "Items",
                type: "int",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "IsFlammable",
                table: "Items");

            migrationBuilder.DropColumn(
                name: "IsFragile",
                table: "Items");

            migrationBuilder.DropColumn(
                name: "ShelfLifeDays",
                table: "Items");
        }
    }
}
