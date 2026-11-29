using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PerfumexWms.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class CreditCheck : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<decimal>(
                name: "CreditExposure",
                table: "SalesOrders",
                type: "decimal(18,4)",
                precision: 18,
                scale: 4,
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "CreditHold",
                table: "SalesOrders",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<DateTime>(
                name: "CreditHoldAt",
                table: "SalesOrders",
                type: "datetime2",
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "CreditLimitAtCheck",
                table: "SalesOrders",
                type: "decimal(18,4)",
                precision: 18,
                scale: 4,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CreditReleaseReason",
                table: "SalesOrders",
                type: "nvarchar(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "CreditReleasedAt",
                table: "SalesOrders",
                type: "datetime2",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CreditReleasedBy",
                table: "SalesOrders",
                type: "nvarchar(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "CreditLimit",
                table: "Customers",
                type: "decimal(18,4)",
                precision: 18,
                scale: 4,
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "OutstandingBalance",
                table: "Customers",
                type: "decimal(18,4)",
                precision: 18,
                scale: 4,
                nullable: false,
                defaultValue: 0m);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "CreditExposure",
                table: "SalesOrders");

            migrationBuilder.DropColumn(
                name: "CreditHold",
                table: "SalesOrders");

            migrationBuilder.DropColumn(
                name: "CreditHoldAt",
                table: "SalesOrders");

            migrationBuilder.DropColumn(
                name: "CreditLimitAtCheck",
                table: "SalesOrders");

            migrationBuilder.DropColumn(
                name: "CreditReleaseReason",
                table: "SalesOrders");

            migrationBuilder.DropColumn(
                name: "CreditReleasedAt",
                table: "SalesOrders");

            migrationBuilder.DropColumn(
                name: "CreditReleasedBy",
                table: "SalesOrders");

            migrationBuilder.DropColumn(
                name: "CreditLimit",
                table: "Customers");

            migrationBuilder.DropColumn(
                name: "OutstandingBalance",
                table: "Customers");
        }
    }
}
