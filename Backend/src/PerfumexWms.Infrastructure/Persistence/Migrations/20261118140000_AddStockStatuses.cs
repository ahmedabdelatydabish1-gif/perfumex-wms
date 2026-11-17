using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using PerfumexWms.Infrastructure.Persistence;

#nullable disable

namespace PerfumexWms.Infrastructure.Persistence.Migrations;

[DbContext(typeof(AppDbContext))]
[Migration("20261118140000_AddStockStatuses")]
public partial class AddStockStatuses : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql(@"
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE [name] = N'StockStatuses')
BEGIN
    CREATE TABLE dbo.StockStatuses (
        Id uniqueidentifier NOT NULL PRIMARY KEY,
        Code nvarchar(50) NOT NULL,
        Name nvarchar(100) NOT NULL,
        NameAr nvarchar(100) NULL,
        Description nvarchar(500) NULL,
        IsAvailable bit NOT NULL,
        IsSystem bit NOT NULL CONSTRAINT DF_StockStatuses_IsSystem DEFAULT 1,
        IsActive bit NOT NULL CONSTRAINT DF_StockStatuses_IsActive DEFAULT 1,
        CreatedAt datetime2 NOT NULL,
        CreatedBy nvarchar(100) NULL,
        UpdatedAt datetime2 NULL,
        UpdatedBy nvarchar(100) NULL,
        IsDeleted bit NOT NULL CONSTRAINT DF_StockStatuses_IsDeleted DEFAULT 0,
        RowVersion rowversion NOT NULL
    );

    CREATE UNIQUE INDEX IX_StockStatuses_Code ON dbo.StockStatuses(Code);
END;
");
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql(@"
IF EXISTS (SELECT 1 FROM sys.tables WHERE [name] = N'StockStatuses')
BEGIN
    DROP TABLE dbo.StockStatuses;
END;
");
    }
}
