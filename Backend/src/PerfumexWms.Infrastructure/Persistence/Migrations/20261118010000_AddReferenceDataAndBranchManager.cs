using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using PerfumexWms.Infrastructure.Persistence;

#nullable disable

namespace PerfumexWms.Infrastructure.Persistence.Migrations;

/// <summary>Countries and currencies (reference data, seeded), and the branch manager column.</summary>
[DbContext(typeof(AppDbContext))]
[Migration("20261118010000_AddReferenceDataAndBranchManager")]
public partial class AddReferenceDataAndBranchManager : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "Countries",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                Code = table.Column<string>(type: "nvarchar(2)", maxLength: 2, nullable: false),
                Name = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                NameAr = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: true),
                IsActive = table.Column<bool>(type: "bit", nullable: false, defaultValue: true),
                CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                CreatedBy = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                UpdatedBy = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                IsDeleted = table.Column<bool>(type: "bit", nullable: false),
                RowVersion = table.Column<byte[]>(type: "rowversion", rowVersion: true, nullable: false)
            },
            constraints: table => table.PrimaryKey("PK_Countries", x => x.Id));

        migrationBuilder.CreateIndex(name: "IX_Countries_Code", table: "Countries", column: "Code", unique: true);

        migrationBuilder.CreateTable(
            name: "Currencies",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                Code = table.Column<string>(type: "nvarchar(3)", maxLength: 3, nullable: false),
                Name = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                NameAr = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: true),
                Symbol = table.Column<string>(type: "nvarchar(10)", maxLength: 10, nullable: true),
                DecimalPlaces = table.Column<int>(type: "int", nullable: false, defaultValue: 2),
                IsActive = table.Column<bool>(type: "bit", nullable: false, defaultValue: true),
                CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                CreatedBy = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                UpdatedBy = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                IsDeleted = table.Column<bool>(type: "bit", nullable: false),
                RowVersion = table.Column<byte[]>(type: "rowversion", rowVersion: true, nullable: false)
            },
            constraints: table => table.PrimaryKey("PK_Currencies", x => x.Id));

        migrationBuilder.CreateIndex(name: "IX_Currencies_Code", table: "Currencies", column: "Code", unique: true);

        migrationBuilder.AddColumn<Guid>(
            name: "ManagerUserId",
            table: "Branches",
            type: "uniqueidentifier",
            nullable: true);

            migrationBuilder.Sql("INSERT INTO Countries (Id, Code, Name, NameAr, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'EG', N'Egypt', N'مصر', 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Countries WHERE Code = N'EG');");
            migrationBuilder.Sql("INSERT INTO Countries (Id, Code, Name, NameAr, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'SA', N'Saudi Arabia', N'السعودية', 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Countries WHERE Code = N'SA');");
            migrationBuilder.Sql("INSERT INTO Countries (Id, Code, Name, NameAr, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'AE', N'United Arab Emirates', N'الإمارات', 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Countries WHERE Code = N'AE');");
            migrationBuilder.Sql("INSERT INTO Countries (Id, Code, Name, NameAr, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'KW', N'Kuwait', N'الكويت', 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Countries WHERE Code = N'KW');");
            migrationBuilder.Sql("INSERT INTO Countries (Id, Code, Name, NameAr, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'QA', N'Qatar', N'قطر', 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Countries WHERE Code = N'QA');");
            migrationBuilder.Sql("INSERT INTO Countries (Id, Code, Name, NameAr, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'BH', N'Bahrain', N'البحرين', 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Countries WHERE Code = N'BH');");
            migrationBuilder.Sql("INSERT INTO Countries (Id, Code, Name, NameAr, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'OM', N'Oman', N'عُمان', 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Countries WHERE Code = N'OM');");
            migrationBuilder.Sql("INSERT INTO Countries (Id, Code, Name, NameAr, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'JO', N'Jordan', N'الأردن', 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Countries WHERE Code = N'JO');");
            migrationBuilder.Sql("INSERT INTO Countries (Id, Code, Name, NameAr, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'LB', N'Lebanon', N'لبنان', 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Countries WHERE Code = N'LB');");
            migrationBuilder.Sql("INSERT INTO Countries (Id, Code, Name, NameAr, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'IQ', N'Iraq', N'العراق', 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Countries WHERE Code = N'IQ');");
            migrationBuilder.Sql("INSERT INTO Countries (Id, Code, Name, NameAr, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'MA', N'Morocco', N'المغرب', 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Countries WHERE Code = N'MA');");
            migrationBuilder.Sql("INSERT INTO Countries (Id, Code, Name, NameAr, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'TN', N'Tunisia', N'تونس', 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Countries WHERE Code = N'TN');");
            migrationBuilder.Sql("INSERT INTO Countries (Id, Code, Name, NameAr, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'DZ', N'Algeria', N'الجزائر', 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Countries WHERE Code = N'DZ');");
            migrationBuilder.Sql("INSERT INTO Countries (Id, Code, Name, NameAr, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'LY', N'Libya', N'ليبيا', 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Countries WHERE Code = N'LY');");
            migrationBuilder.Sql("INSERT INTO Countries (Id, Code, Name, NameAr, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'SD', N'Sudan', N'السودان', 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Countries WHERE Code = N'SD');");
            migrationBuilder.Sql("INSERT INTO Countries (Id, Code, Name, NameAr, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'US', N'United States', N'الولايات المتحدة', 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Countries WHERE Code = N'US');");
            migrationBuilder.Sql("INSERT INTO Countries (Id, Code, Name, NameAr, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'GB', N'United Kingdom', N'المملكة المتحدة', 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Countries WHERE Code = N'GB');");
            migrationBuilder.Sql("INSERT INTO Countries (Id, Code, Name, NameAr, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'DE', N'Germany', N'ألمانيا', 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Countries WHERE Code = N'DE');");
            migrationBuilder.Sql("INSERT INTO Countries (Id, Code, Name, NameAr, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'FR', N'France', N'فرنسا', 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Countries WHERE Code = N'FR');");
            migrationBuilder.Sql("INSERT INTO Countries (Id, Code, Name, NameAr, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'IT', N'Italy', N'إيطاليا', 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Countries WHERE Code = N'IT');");
            migrationBuilder.Sql("INSERT INTO Countries (Id, Code, Name, NameAr, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'ES', N'Spain', N'إسبانيا', 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Countries WHERE Code = N'ES');");
            migrationBuilder.Sql("INSERT INTO Countries (Id, Code, Name, NameAr, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'CN', N'China', N'الصين', 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Countries WHERE Code = N'CN');");
            migrationBuilder.Sql("INSERT INTO Countries (Id, Code, Name, NameAr, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'IN', N'India', N'الهند', 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Countries WHERE Code = N'IN');");
            migrationBuilder.Sql("INSERT INTO Countries (Id, Code, Name, NameAr, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'TR', N'Turkey', N'تركيا', 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Countries WHERE Code = N'TR');");
            migrationBuilder.Sql("INSERT INTO Currencies (Id, Code, Name, NameAr, Symbol, DecimalPlaces, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'EGP', N'Egyptian Pound', N'جنيه مصري', N'E£', 2, 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Currencies WHERE Code = N'EGP');");
            migrationBuilder.Sql("INSERT INTO Currencies (Id, Code, Name, NameAr, Symbol, DecimalPlaces, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'SAR', N'Saudi Riyal', N'ريال سعودي', N'SR', 2, 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Currencies WHERE Code = N'SAR');");
            migrationBuilder.Sql("INSERT INTO Currencies (Id, Code, Name, NameAr, Symbol, DecimalPlaces, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'AED', N'UAE Dirham', N'درهم إماراتي', N'AED', 2, 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Currencies WHERE Code = N'AED');");
            migrationBuilder.Sql("INSERT INTO Currencies (Id, Code, Name, NameAr, Symbol, DecimalPlaces, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'KWD', N'Kuwaiti Dinar', N'دينار كويتي', N'KD', 3, 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Currencies WHERE Code = N'KWD');");
            migrationBuilder.Sql("INSERT INTO Currencies (Id, Code, Name, NameAr, Symbol, DecimalPlaces, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'QAR', N'Qatari Riyal', N'ريال قطري', N'QR', 2, 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Currencies WHERE Code = N'QAR');");
            migrationBuilder.Sql("INSERT INTO Currencies (Id, Code, Name, NameAr, Symbol, DecimalPlaces, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'BHD', N'Bahraini Dinar', N'دينار بحريني', N'BD', 3, 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Currencies WHERE Code = N'BHD');");
            migrationBuilder.Sql("INSERT INTO Currencies (Id, Code, Name, NameAr, Symbol, DecimalPlaces, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'OMR', N'Omani Rial', N'ريال عماني', N'OMR', 3, 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Currencies WHERE Code = N'OMR');");
            migrationBuilder.Sql("INSERT INTO Currencies (Id, Code, Name, NameAr, Symbol, DecimalPlaces, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'JOD', N'Jordanian Dinar', N'دينار أردني', N'JD', 3, 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Currencies WHERE Code = N'JOD');");
            migrationBuilder.Sql("INSERT INTO Currencies (Id, Code, Name, NameAr, Symbol, DecimalPlaces, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'MAD', N'Moroccan Dirham', N'درهم مغربي', N'MAD', 2, 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Currencies WHERE Code = N'MAD');");
            migrationBuilder.Sql("INSERT INTO Currencies (Id, Code, Name, NameAr, Symbol, DecimalPlaces, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'TND', N'Tunisian Dinar', N'دينار تونسي', N'TND', 3, 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Currencies WHERE Code = N'TND');");
            migrationBuilder.Sql("INSERT INTO Currencies (Id, Code, Name, NameAr, Symbol, DecimalPlaces, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'DZD', N'Algerian Dinar', N'دينار جزائري', N'DZD', 2, 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Currencies WHERE Code = N'DZD');");
            migrationBuilder.Sql("INSERT INTO Currencies (Id, Code, Name, NameAr, Symbol, DecimalPlaces, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'LBP', N'Lebanese Pound', N'ليرة لبنانية', N'LL', 2, 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Currencies WHERE Code = N'LBP');");
            migrationBuilder.Sql("INSERT INTO Currencies (Id, Code, Name, NameAr, Symbol, DecimalPlaces, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'IQD', N'Iraqi Dinar', N'دينار عراقي', N'IQD', 0, 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Currencies WHERE Code = N'IQD');");
            migrationBuilder.Sql("INSERT INTO Currencies (Id, Code, Name, NameAr, Symbol, DecimalPlaces, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'USD', N'US Dollar', N'دولار أمريكي', N'$', 2, 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Currencies WHERE Code = N'USD');");
            migrationBuilder.Sql("INSERT INTO Currencies (Id, Code, Name, NameAr, Symbol, DecimalPlaces, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'EUR', N'Euro', N'يورو', N'€', 2, 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Currencies WHERE Code = N'EUR');");
            migrationBuilder.Sql("INSERT INTO Currencies (Id, Code, Name, NameAr, Symbol, DecimalPlaces, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'GBP', N'Pound Sterling', N'جنيه إسترليني', N'£', 2, 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Currencies WHERE Code = N'GBP');");
            migrationBuilder.Sql("INSERT INTO Currencies (Id, Code, Name, NameAr, Symbol, DecimalPlaces, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'CNY', N'Chinese Yuan', N'يوان صيني', N'¥', 2, 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Currencies WHERE Code = N'CNY');");
            migrationBuilder.Sql("INSERT INTO Currencies (Id, Code, Name, NameAr, Symbol, DecimalPlaces, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'TRY', N'Turkish Lira', N'ليرة تركية', N'₺', 2, 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Currencies WHERE Code = N'TRY');");
            migrationBuilder.Sql("INSERT INTO Currencies (Id, Code, Name, NameAr, Symbol, DecimalPlaces, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'INR', N'Indian Rupee', N'روبية هندية', N'₹', 2, 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Currencies WHERE Code = N'INR');");
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(name: "ManagerUserId", table: "Branches");
        migrationBuilder.DropTable(name: "Currencies");
        migrationBuilder.DropTable(name: "Countries");
    }
}
