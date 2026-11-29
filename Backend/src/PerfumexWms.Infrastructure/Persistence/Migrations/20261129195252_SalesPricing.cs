using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PerfumexWms.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class SalesPricing : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "CurrencyCode",
                table: "SalesOrders",
                type: "nvarchar(3)",
                maxLength: 3,
                nullable: false,
                defaultValue: "AED");

            migrationBuilder.AddColumn<decimal>(
                name: "GrandTotal",
                table: "SalesOrders",
                type: "decimal(18,4)",
                precision: 18,
                scale: 4,
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<decimal>(
                name: "Subtotal",
                table: "SalesOrders",
                type: "decimal(18,4)",
                precision: 18,
                scale: 4,
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<decimal>(
                name: "VatRate",
                table: "SalesOrders",
                type: "decimal(18,4)",
                precision: 18,
                scale: 4,
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<decimal>(
                name: "VatTotal",
                table: "SalesOrders",
                type: "decimal(18,4)",
                precision: 18,
                scale: 4,
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<decimal>(
                name: "LineTotal",
                table: "SalesOrderLines",
                type: "decimal(18,4)",
                precision: 18,
                scale: 4,
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<decimal>(
                name: "NetAmount",
                table: "SalesOrderLines",
                type: "decimal(18,4)",
                precision: 18,
                scale: 4,
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<decimal>(
                name: "UnitPrice",
                table: "SalesOrderLines",
                type: "decimal(18,4)",
                precision: 18,
                scale: 4,
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<decimal>(
                name: "VatAmount",
                table: "SalesOrderLines",
                type: "decimal(18,4)",
                precision: 18,
                scale: 4,
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<decimal>(
                name: "ListPrice",
                table: "Items",
                type: "decimal(18,4)",
                precision: 18,
                scale: 4,
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "CurrencyCode",
                table: "SalesOrders");

            migrationBuilder.DropColumn(
                name: "GrandTotal",
                table: "SalesOrders");

            migrationBuilder.DropColumn(
                name: "Subtotal",
                table: "SalesOrders");

            migrationBuilder.DropColumn(
                name: "VatRate",
                table: "SalesOrders");

            migrationBuilder.DropColumn(
                name: "VatTotal",
                table: "SalesOrders");

            migrationBuilder.DropColumn(
                name: "LineTotal",
                table: "SalesOrderLines");

            migrationBuilder.DropColumn(
                name: "NetAmount",
                table: "SalesOrderLines");

            migrationBuilder.DropColumn(
                name: "UnitPrice",
                table: "SalesOrderLines");

            migrationBuilder.DropColumn(
                name: "VatAmount",
                table: "SalesOrderLines");

            migrationBuilder.DropColumn(
                name: "ListPrice",
                table: "Items");
        }
    }
}
