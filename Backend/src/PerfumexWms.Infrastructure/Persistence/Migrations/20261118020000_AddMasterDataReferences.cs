using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using PerfumexWms.Infrastructure.Persistence;

#nullable disable

namespace PerfumexWms.Infrastructure.Persistence.Migrations;

/// <summary>Master Data references: Manufacturers, UOMs, ProductTypes, and TrackingMethods.</summary>
[DbContext(typeof(AppDbContext))]
[Migration("20261118020000_AddMasterDataReferences")]
public partial class AddMasterDataReferences : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        // 1. Manufacturers Table
        migrationBuilder.CreateTable(
            name: "Manufacturers",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                Code = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                Name = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                NameAr = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: true),
                CountryCode = table.Column<string>(type: "nvarchar(2)", maxLength: 2, nullable: true),
                Website = table.Column<string>(type: "nvarchar(255)", maxLength: 255, nullable: true),
                ContactEmail = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                ContactPhone = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: true),
                Description = table.Column<string>(type: "nvarchar(1000)", maxLength: 1000, nullable: true),
                IsActive = table.Column<bool>(type: "bit", nullable: false, defaultValue: true),
                CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                CreatedBy = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                UpdatedBy = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                IsDeleted = table.Column<bool>(type: "bit", nullable: false),
                RowVersion = table.Column<byte[]>(type: "rowversion", rowVersion: true, nullable: false)
            },
            constraints: table => table.PrimaryKey("PK_Manufacturers", x => x.Id));

        migrationBuilder.CreateIndex(name: "IX_Manufacturers_Code", table: "Manufacturers", column: "Code", unique: true);

        // 2. UOMs Table
        migrationBuilder.CreateTable(
            name: "Uoms",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                Code = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                Name = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                NameAr = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                Symbol = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: true),
                Category = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false, defaultValue: "Quantity"),
                DecimalPlaces = table.Column<int>(type: "int", nullable: false, defaultValue: 0),
                IsActive = table.Column<bool>(type: "bit", nullable: false, defaultValue: true),
                CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                CreatedBy = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                UpdatedBy = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                IsDeleted = table.Column<bool>(type: "bit", nullable: false),
                RowVersion = table.Column<byte[]>(type: "rowversion", rowVersion: true, nullable: false)
            },
            constraints: table => table.PrimaryKey("PK_Uoms", x => x.Id));

        migrationBuilder.CreateIndex(name: "IX_Uoms_Code", table: "Uoms", column: "Code", unique: true);

        // 3. ProductTypes Table
        migrationBuilder.CreateTable(
            name: "ProductTypes",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                Code = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                Name = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                NameAr = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                Description = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
                IsActive = table.Column<bool>(type: "bit", nullable: false, defaultValue: true),
                CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                CreatedBy = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                UpdatedBy = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                IsDeleted = table.Column<bool>(type: "bit", nullable: false),
                RowVersion = table.Column<byte[]>(type: "rowversion", rowVersion: true, nullable: false)
            },
            constraints: table => table.PrimaryKey("PK_ProductTypes", x => x.Id));

        migrationBuilder.CreateIndex(name: "IX_ProductTypes_Code", table: "ProductTypes", column: "Code", unique: true);

        // 4. TrackingMethods Table
        migrationBuilder.CreateTable(
            name: "TrackingMethods",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                Code = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                Name = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                NameAr = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                RequiresBatch = table.Column<bool>(type: "bit", nullable: false, defaultValue: false),
                RequiresExpiry = table.Column<bool>(type: "bit", nullable: false, defaultValue: false),
                RequiresSerial = table.Column<bool>(type: "bit", nullable: false, defaultValue: false),
                Description = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
                IsActive = table.Column<bool>(type: "bit", nullable: false, defaultValue: true),
                CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                CreatedBy = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                UpdatedBy = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                IsDeleted = table.Column<bool>(type: "bit", nullable: false),
                RowVersion = table.Column<byte[]>(type: "rowversion", rowVersion: true, nullable: false)
            },
            constraints: table => table.PrimaryKey("PK_TrackingMethods", x => x.Id));

        migrationBuilder.CreateIndex(name: "IX_TrackingMethods_Code", table: "TrackingMethods", column: "Code", unique: true);

        // --- Seed Manufacturers ---
        migrationBuilder.Sql("INSERT INTO Manufacturers (Id, Code, Name, NameAr, CountryCode, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'GIVAUDAN', N'Givaudan', N'جيفودان', N'CH', 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Manufacturers WHERE Code = N'GIVAUDAN');");
        migrationBuilder.Sql("INSERT INTO Manufacturers (Id, Code, Name, NameAr, CountryCode, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'FIRMENICH', N'Firmenich', N'فيرمنيش', N'CH', 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Manufacturers WHERE Code = N'FIRMENICH');");
        migrationBuilder.Sql("INSERT INTO Manufacturers (Id, Code, Name, NameAr, CountryCode, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'IFF', N'International Flavors & Fragrances', N'آي إف إف', N'US', 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Manufacturers WHERE Code = N'IFF');");
        migrationBuilder.Sql("INSERT INTO Manufacturers (Id, Code, Name, NameAr, CountryCode, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'SYMRISE', N'Symrise', N'سيمرايز', N'DE', 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Manufacturers WHERE Code = N'SYMRISE');");
        migrationBuilder.Sql("INSERT INTO Manufacturers (Id, Code, Name, NameAr, CountryCode, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'MANE', N'Mane', N'ماني', N'FR', 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Manufacturers WHERE Code = N'MANE');");
        migrationBuilder.Sql("INSERT INTO Manufacturers (Id, Code, Name, NameAr, CountryCode, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'ROBERTET', N'Robertet', N'روبرتيت', N'FR', 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Manufacturers WHERE Code = N'ROBERTET');");

        // --- Seed UOMs ---
        migrationBuilder.Sql("INSERT INTO Uoms (Id, Code, Name, NameAr, Symbol, Category, DecimalPlaces, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'PCS', N'Piece', N'قطعة', N'pcs', N'Count', 0, 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Uoms WHERE Code = N'PCS');");
        migrationBuilder.Sql("INSERT INTO Uoms (Id, Code, Name, NameAr, Symbol, Category, DecimalPlaces, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'BOX', N'Box', N'علبة', N'box', N'Packaging', 0, 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Uoms WHERE Code = N'BOX');");
        migrationBuilder.Sql("INSERT INTO Uoms (Id, Code, Name, NameAr, Symbol, Category, DecimalPlaces, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'CTN', N'Carton', N'كرتونة', N'ctn', N'Packaging', 0, 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Uoms WHERE Code = N'CTN');");
        migrationBuilder.Sql("INSERT INTO Uoms (Id, Code, Name, NameAr, Symbol, Category, DecimalPlaces, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'PLT', N'Pallet', N'طبلية', N'plt', N'Packaging', 0, 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Uoms WHERE Code = N'PLT');");
        migrationBuilder.Sql("INSERT INTO Uoms (Id, Code, Name, NameAr, Symbol, Category, DecimalPlaces, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'L', N'Liter', N'لتر', N'L', N'Volume', 3, 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Uoms WHERE Code = N'L');");
        migrationBuilder.Sql("INSERT INTO Uoms (Id, Code, Name, NameAr, Symbol, Category, DecimalPlaces, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'ML', N'Milliliter', N'مليلتر', N'ml', N'Volume', 2, 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Uoms WHERE Code = N'ML');");
        migrationBuilder.Sql("INSERT INTO Uoms (Id, Code, Name, NameAr, Symbol, Category, DecimalPlaces, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'KG', N'Kilogram', N'كيلوجرام', N'kg', N'Weight', 3, 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Uoms WHERE Code = N'KG');");
        migrationBuilder.Sql("INSERT INTO Uoms (Id, Code, Name, NameAr, Symbol, Category, DecimalPlaces, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'G', N'Gram', N'جرام', N'g', N'Weight', 2, 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Uoms WHERE Code = N'G');");
        migrationBuilder.Sql("INSERT INTO Uoms (Id, Code, Name, NameAr, Symbol, Category, DecimalPlaces, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'BTL', N'Bottle', N'زجاجة', N'btl', N'Count', 0, 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM Uoms WHERE Code = N'BTL');");

        // --- Seed ProductTypes ---
        migrationBuilder.Sql("INSERT INTO ProductTypes (Id, Code, Name, NameAr, Description, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'PERFUME', N'Finished Perfume', N'عطر تام الصنع', N'Ready-to-sell bottled fragrances', 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM ProductTypes WHERE Code = N'PERFUME');");
        migrationBuilder.Sql("INSERT INTO ProductTypes (Id, Code, Name, NameAr, Description, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'OIL', N'Fragrance Oil', N'زيت عطري خام', N'Raw concentrated aromatic oils', 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM ProductTypes WHERE Code = N'OIL');");
        migrationBuilder.Sql("INSERT INTO ProductTypes (Id, Code, Name, NameAr, Description, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'ALCOHOL', N'Alcohol & Solvents', N'كحول ومذيبات', N'Denatured perfumery alcohol and solvents', 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM ProductTypes WHERE Code = N'ALCOHOL');");
        migrationBuilder.Sql("INSERT INTO ProductTypes (Id, Code, Name, NameAr, Description, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'BOTTLE', N'Glass Bottle', N'زجاجة عطر', N'Empty perfume bottles', 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM ProductTypes WHERE Code = N'BOTTLE');");
        migrationBuilder.Sql("INSERT INTO ProductTypes (Id, Code, Name, NameAr, Description, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'CAP', N'Cap & Sprayer', N'غطاء وبخاخ', N'Caps, atomizers, pumps, and collars', 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM ProductTypes WHERE Code = N'CAP');");
        migrationBuilder.Sql("INSERT INTO ProductTypes (Id, Code, Name, NameAr, Description, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'PACKAGING', N'Secondary Packaging', N'تغليف وعلب', N'Boxes, sleeves, and cartons', 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM ProductTypes WHERE Code = N'PACKAGING');");
        migrationBuilder.Sql("INSERT INTO ProductTypes (Id, Code, Name, NameAr, Description, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'COSMETIC', N'Cosmetics & Skincare', N'مستحضرات تجميل وعناية', N'Body lotions, creams, mists', 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM ProductTypes WHERE Code = N'COSMETIC');");
        migrationBuilder.Sql("INSERT INTO ProductTypes (Id, Code, Name, NameAr, Description, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'SET', N'Gift Set', N'طقم هدايا', N'Bundled perfume and cosmetic gift sets', 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM ProductTypes WHERE Code = N'SET');");
        migrationBuilder.Sql("INSERT INTO ProductTypes (Id, Code, Name, NameAr, Description, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'SAMPLE', N'Sample / Tester', N'عينة / تيستر', N'Vials, testers, and promotional samples', 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM ProductTypes WHERE Code = N'SAMPLE');");

        // --- Seed TrackingMethods ---
        migrationBuilder.Sql("INSERT INTO TrackingMethods (Id, Code, Name, NameAr, RequiresBatch, RequiresExpiry, RequiresSerial, Description, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'NORMAL', N'Standard', N'عادي', 0, 0, 0, N'Tracked by quantity only', 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM TrackingMethods WHERE Code = N'NORMAL');");
        migrationBuilder.Sql("INSERT INTO TrackingMethods (Id, Code, Name, NameAr, RequiresBatch, RequiresExpiry, RequiresSerial, Description, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'BATCH', N'Batch / Lot', N'تشغيلة', 1, 0, 0, N'Tracked by production lot/batch number', 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM TrackingMethods WHERE Code = N'BATCH');");
        migrationBuilder.Sql("INSERT INTO TrackingMethods (Id, Code, Name, NameAr, RequiresBatch, RequiresExpiry, RequiresSerial, Description, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'BATCH_EXPIRY', N'Batch + Expiry', N'تشغيلة وتاريخ صلاحية', 1, 1, 0, N'Mandatory batch number and expiration date (FEFO)', 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM TrackingMethods WHERE Code = N'BATCH_EXPIRY');");
        migrationBuilder.Sql("INSERT INTO TrackingMethods (Id, Code, Name, NameAr, RequiresBatch, RequiresExpiry, RequiresSerial, Description, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'SERIAL', N'Serial Number', N'رقم تسلسلي', 0, 0, 1, N'Each single unit has a unique serial number', 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM TrackingMethods WHERE Code = N'SERIAL');");
        migrationBuilder.Sql("INSERT INTO TrackingMethods (Id, Code, Name, NameAr, RequiresBatch, RequiresExpiry, RequiresSerial, Description, IsActive, CreatedAt, IsDeleted) SELECT NEWID(), N'BATCH_SERIAL', N'Batch + Serial', N'تشغيلة ورقم تسلسلي', 1, 0, 1, N'Tracked by batch and individual serial numbers', 1, SYSUTCDATETIME(), 0 WHERE NOT EXISTS (SELECT 1 FROM TrackingMethods WHERE Code = N'BATCH_SERIAL');");
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(name: "TrackingMethods");
        migrationBuilder.DropTable(name: "ProductTypes");
        migrationBuilder.DropTable(name: "Uoms");
        migrationBuilder.DropTable(name: "Manufacturers");
    }
}
