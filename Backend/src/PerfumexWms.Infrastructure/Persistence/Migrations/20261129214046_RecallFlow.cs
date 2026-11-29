using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PerfumexWms.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class RecallFlow : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "BatchNumber",
                table: "RecallNotification",
                type: "nvarchar(64)",
                maxLength: 64,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "OrderNumber",
                table: "RecallNotification",
                type: "nvarchar(64)",
                maxLength: 64,
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "SalesOrderId",
                table: "RecallNotification",
                type: "uniqueidentifier",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "BatchId",
                table: "RecallAffectedLots",
                type: "uniqueidentifier",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "BatchNumber",
                table: "RecallAffectedLots",
                type: "nvarchar(64)",
                maxLength: 64,
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "ItemId",
                table: "RecallAffectedLots",
                type: "uniqueidentifier",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "StatusBefore",
                table: "RecallAffectedLots",
                type: "nvarchar(50)",
                maxLength: 50,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CloseNotes",
                table: "BatchRecalls",
                type: "nvarchar(1000)",
                maxLength: 1000,
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "ClosedAt",
                table: "BatchRecalls",
                type: "datetime2",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ClosedBy",
                table: "BatchRecalls",
                type: "nvarchar(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "InitiatedBy",
                table: "BatchRecalls",
                type: "nvarchar(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "NotifiedAt",
                table: "BatchRecalls",
                type: "datetime2",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "NotifiedBy",
                table: "BatchRecalls",
                type: "nvarchar(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "QuarantinedAt",
                table: "BatchRecalls",
                type: "datetime2",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "QuarantinedBy",
                table: "BatchRecalls",
                type: "nvarchar(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "TargetBatchId",
                table: "BatchRecalls",
                type: "uniqueidentifier",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "BatchNumber",
                table: "RecallNotification");

            migrationBuilder.DropColumn(
                name: "OrderNumber",
                table: "RecallNotification");

            migrationBuilder.DropColumn(
                name: "SalesOrderId",
                table: "RecallNotification");

            migrationBuilder.DropColumn(
                name: "BatchId",
                table: "RecallAffectedLots");

            migrationBuilder.DropColumn(
                name: "BatchNumber",
                table: "RecallAffectedLots");

            migrationBuilder.DropColumn(
                name: "ItemId",
                table: "RecallAffectedLots");

            migrationBuilder.DropColumn(
                name: "StatusBefore",
                table: "RecallAffectedLots");

            migrationBuilder.DropColumn(
                name: "CloseNotes",
                table: "BatchRecalls");

            migrationBuilder.DropColumn(
                name: "ClosedAt",
                table: "BatchRecalls");

            migrationBuilder.DropColumn(
                name: "ClosedBy",
                table: "BatchRecalls");

            migrationBuilder.DropColumn(
                name: "InitiatedBy",
                table: "BatchRecalls");

            migrationBuilder.DropColumn(
                name: "NotifiedAt",
                table: "BatchRecalls");

            migrationBuilder.DropColumn(
                name: "NotifiedBy",
                table: "BatchRecalls");

            migrationBuilder.DropColumn(
                name: "QuarantinedAt",
                table: "BatchRecalls");

            migrationBuilder.DropColumn(
                name: "QuarantinedBy",
                table: "BatchRecalls");

            migrationBuilder.DropColumn(
                name: "TargetBatchId",
                table: "BatchRecalls");
        }
    }
}
