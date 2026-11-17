using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using PerfumexWms.Infrastructure.Persistence;

#nullable disable

namespace PerfumexWms.Infrastructure.Persistence.Migrations;

/// <summary>Master Data: Item Categories, Brands, Brand Suppliers/Documents, UOM Conversions, and Packaging Definitions.</summary>
[DbContext(typeof(AppDbContext))]
[Migration("20261118030000_AddCategoriesBrandsAndPackaging")]
public partial class AddCategoriesBrandsAndPackaging : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        // 1. ItemCategories
        migrationBuilder.CreateTable(
            name: "ItemCategories",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                Code = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                Name = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                NameAr = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: true),
                ParentId = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                DefaultStorageType = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: true),
                DefaultTrackingMethodId = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                DefaultUomId = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                Description = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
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
                table.PrimaryKey("PK_ItemCategories", x => x.Id);
                table.ForeignKey(
                    name: "FK_ItemCategories_ItemCategories_ParentId",
                    column: x => x.ParentId,
                    principalTable: "ItemCategories",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Restrict);
                table.ForeignKey(
                    name: "FK_ItemCategories_TrackingMethods_DefaultTrackingMethodId",
                    column: x => x.DefaultTrackingMethodId,
                    principalTable: "TrackingMethods",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.SetNull);
                table.ForeignKey(
                    name: "FK_ItemCategories_Uoms_DefaultUomId",
                    column: x => x.DefaultUomId,
                    principalTable: "Uoms",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.SetNull);
            });

        migrationBuilder.CreateIndex(name: "IX_ItemCategories_Code", table: "ItemCategories", column: "Code", unique: true);
        migrationBuilder.CreateIndex(name: "IX_ItemCategories_ParentId", table: "ItemCategories", column: "ParentId");

        // 2. Brands
        migrationBuilder.CreateTable(
            name: "Brands",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                Code = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                Name = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                NameAr = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: true),
                LogoUrl = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
                CountryCode = table.Column<string>(type: "nvarchar(2)", maxLength: 2, nullable: true),
                ManufacturerId = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                Website = table.Column<string>(type: "nvarchar(255)", maxLength: 255, nullable: true),
                Classification = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: true),
                Description = table.Column<string>(type: "nvarchar(1000)", maxLength: 1000, nullable: true),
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
                table.PrimaryKey("PK_Brands", x => x.Id);
                table.ForeignKey(
                    name: "FK_Brands_Manufacturers_ManufacturerId",
                    column: x => x.ManufacturerId,
                    principalTable: "Manufacturers",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.SetNull);
            });

        migrationBuilder.CreateIndex(name: "IX_Brands_Code", table: "Brands", column: "Code", unique: true);
        migrationBuilder.CreateIndex(name: "IX_Brands_ManufacturerId", table: "Brands", column: "ManufacturerId");

        // 3. BrandSuppliers
        migrationBuilder.CreateTable(
            name: "BrandSuppliers",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                BrandId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                SupplierId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                SupplierName = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                RelationshipType = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false, defaultValue: "AuthorizedDistributor"),
                IsAuthorized = table.Column<bool>(type: "bit", nullable: false, defaultValue: true),
                ContractNumber = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                StartDate = table.Column<DateTime>(type: "datetime2", nullable: true),
                EndDate = table.Column<DateTime>(type: "datetime2", nullable: true),
                Notes = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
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
                table.PrimaryKey("PK_BrandSuppliers", x => x.Id);
                table.ForeignKey(
                    name: "FK_BrandSuppliers_Brands_BrandId",
                    column: x => x.BrandId,
                    principalTable: "Brands",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateIndex(name: "IX_BrandSuppliers_BrandId_SupplierId", table: "BrandSuppliers", columns: new[] { "BrandId", "SupplierId" }, unique: true);

        // 4. BrandDocuments
        migrationBuilder.CreateTable(
            name: "BrandDocuments",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                BrandId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                DocumentType = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                Title = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                DocumentNumber = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                FileUrl = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: false),
                FileName = table.Column<string>(type: "nvarchar(255)", maxLength: 255, nullable: false),
                FileSize = table.Column<long>(type: "bigint", nullable: false),
                IssueDate = table.Column<DateTime>(type: "datetime2", nullable: true),
                ExpiryDate = table.Column<DateTime>(type: "datetime2", nullable: true),
                VerificationStatus = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false, defaultValue: "NotReviewed"),
                VerifiedBy = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                VerifiedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                VerificationNotes = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
                Notes = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
                CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                CreatedBy = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                UpdatedBy = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                IsDeleted = table.Column<bool>(type: "bit", nullable: false),
                RowVersion = table.Column<byte[]>(type: "rowversion", rowVersion: true, nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_BrandDocuments", x => x.Id);
                table.ForeignKey(
                    name: "FK_BrandDocuments_Brands_BrandId",
                    column: x => x.BrandId,
                    principalTable: "Brands",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateIndex(name: "IX_BrandDocuments_BrandId", table: "BrandDocuments", column: "BrandId");

        // 5. ItemUomConversions
        migrationBuilder.CreateTable(
            name: "ItemUomConversions",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                ItemId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                FromUomId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                ToUomId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                ConversionFactor = table.Column<decimal>(type: "decimal(18,6)", precision: 18, scale: 6, nullable: false),
                Notes = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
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
                table.PrimaryKey("PK_ItemUomConversions", x => x.Id);
                table.ForeignKey(
                    name: "FK_ItemUomConversions_Uoms_FromUomId",
                    column: x => x.FromUomId,
                    principalTable: "Uoms",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Restrict);
                table.ForeignKey(
                    name: "FK_ItemUomConversions_Uoms_ToUomId",
                    column: x => x.ToUomId,
                    principalTable: "Uoms",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Restrict);
            });

        migrationBuilder.CreateIndex(name: "IX_ItemUomConversions_ItemId_FromUomId_ToUomId", table: "ItemUomConversions", columns: new[] { "ItemId", "FromUomId", "ToUomId" }, unique: true);

        // 6. PackagingDefinitions
        migrationBuilder.CreateTable(
            name: "PackagingDefinitions",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                ItemId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                UomId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                Level = table.Column<int>(type: "int", nullable: false),
                LevelName = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                QuantityInBaseUom = table.Column<decimal>(type: "decimal(18,4)", precision: 18, scale: 4, nullable: false),
                Barcode = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                BarcodeType = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: true),
                LengthCm = table.Column<decimal>(type: "decimal(10,2)", precision: 10, scale: 2, nullable: true),
                WidthCm = table.Column<decimal>(type: "decimal(10,2)", precision: 10, scale: 2, nullable: true),
                HeightCm = table.Column<decimal>(type: "decimal(10,2)", precision: 10, scale: 2, nullable: true),
                GrossWeightKg = table.Column<decimal>(type: "decimal(10,3)", precision: 10, scale: 3, nullable: true),
                NetWeightKg = table.Column<decimal>(type: "decimal(10,3)", precision: 10, scale: 3, nullable: true),
                MaxStacking = table.Column<int>(type: "int", nullable: true),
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
                table.PrimaryKey("PK_PackagingDefinitions", x => x.Id);
                table.ForeignKey(
                    name: "FK_PackagingDefinitions_Uoms_UomId",
                    column: x => x.UomId,
                    principalTable: "Uoms",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Restrict);
            });

        migrationBuilder.CreateIndex(name: "IX_PackagingDefinitions_ItemId_Level", table: "PackagingDefinitions", columns: new[] { "ItemId", "Level" }, unique: true);
        migrationBuilder.CreateIndex(name: "IX_PackagingDefinitions_Barcode", table: "PackagingDefinitions", column: "Barcode");

        // Seed root categories
        var catFinished = new Guid("11111111-0000-0000-0000-000000000001");
        var catRawMat = new Guid("11111111-0000-0000-0000-000000000002");
        var catPackaging = new Guid("11111111-0000-0000-0000-000000000003");
        var catCosmetics = new Guid("11111111-0000-0000-0000-000000000004");
        var catConsumables = new Guid("11111111-0000-0000-0000-000000000005");

        var now = new DateTime(2026, 11, 18, 3, 0, 0, DateTimeKind.Utc);

        migrationBuilder.InsertData(
            table: "ItemCategories",
            columns: new[] { "Id", "Code", "Name", "NameAr", "ParentId", "DefaultStorageType", "Description", "IsActive", "CreatedAt", "CreatedBy", "IsDeleted" },
            values: new object[,]
            {
                { catFinished, "FINISHED", "Finished Products", "المنتجات النهائية", null, "Ambient", "Final consumer goods ready for sale and shipping", true, now, "SystemSeeder", false },
                { catRawMat, "RAW_MAT", "Raw Materials", "المواد الخام", null, "Ambient", "Raw ingredients, bulk alcohol, and fragrance concentrates", true, now, "SystemSeeder", false },
                { catPackaging, "PACKAGING", "Packaging", "مواد التعبئة والتغليف", null, "Ambient", "Bottles, caps, pumps, and outer packaging materials", true, now, "SystemSeeder", false },
                { catCosmetics, "COSMETICS", "Cosmetics", "مستحضرات التجميل", null, "Ambient", "Cosmetic lotions, creams, and personal care products", true, now, "SystemSeeder", false },
                { catConsumables, "CONSUMABLES", "Consumables", "المستهلكات والمستلزمات", null, "Ambient", "Warehouse, lab, testing, and operational supplies", true, now, "SystemSeeder", false }
            });

        // Seed subcategories
        migrationBuilder.InsertData(
            table: "ItemCategories",
            columns: new[] { "Id", "Code", "Name", "NameAr", "ParentId", "DefaultStorageType", "Description", "IsActive", "CreatedAt", "CreatedBy", "IsDeleted" },
            values: new object[,]
            {
                { new Guid("22222222-0000-0000-0000-000000000001"), "PERFUMES", "Perfumes & Fragrances", "العطور والروائح", catFinished, "Flammable", "Eau de Parfum, Eau de Toilette, Attars", true, now, "SystemSeeder", false },
                { new Guid("22222222-0000-0000-0000-000000000002"), "BAKHOOR", "Bakhoor & Incense", "البخور والعود", catFinished, "Ambient", "Incense burners, wood chips, and agarwood", true, now, "SystemSeeder", false },
                { new Guid("22222222-0000-0000-0000-000000000003"), "OILS", "Essential & Fragrance Oils", "الزيوت العطرية", catFinished, "TemperatureControlled", "Concentrated essential and scented oils", true, now, "SystemSeeder", false },
                { new Guid("22222222-0000-0000-0000-000000000004"), "GIFTSETS", "Gift Sets & Bundles", "مجموعات الهدايا", catFinished, "Ambient", "Packaged gift sets and special collections", true, now, "SystemSeeder", false },

                { new Guid("22222222-0000-0000-0000-000000000005"), "ETHANOL", "Ethanol & Solvents", "الكحول والمذيبات", catRawMat, "Flammable", "Denatured ethanol, dipropylene glycol, and solvents", true, now, "SystemSeeder", false },
                { new Guid("22222222-0000-0000-0000-000000000006"), "CONCENTRATE", "Perfume Concentrates", "مركزات العطور", catRawMat, "TemperatureControlled", "Raw pure perfume oil concentrates", true, now, "SystemSeeder", false },
                { new Guid("22222222-0000-0000-0000-000000000007"), "FIXATIVES", "Fixatives & Additives", "المثبتات والإضافات", catRawMat, "Hazardous", "Chemical stabilizers, antioxidants, and aroma chemicals", true, now, "SystemSeeder", false },

                { new Guid("22222222-0000-0000-0000-000000000008"), "BOTTLES", "Glass Bottles", "الزجاجات", catPackaging, "Fragile", "Glass flacons, spray vials, and rollerballs", true, now, "SystemSeeder", false },
                { new Guid("22222222-0000-0000-0000-000000000009"), "CAPS", "Caps & Closures", "الأغطية", catPackaging, "Ambient", "Magnetic, zamac, and plastic bottle caps", true, now, "SystemSeeder", false },
                { new Guid("22222222-0000-0000-0000-000000000010"), "PUMPS", "Sprayers & Atomizers", "المضخات والرشاشات", catPackaging, "Ambient", "Crimp and screw atomizers, dip tubes", true, now, "SystemSeeder", false },
                { new Guid("22222222-0000-0000-0000-000000000011"), "BOXES", "Cartons & Folding Boxes", "علب الكرتون", catPackaging, "Ambient", "Secondary rigid packaging and shipping boxes", true, now, "SystemSeeder", false },

                { new Guid("22222222-0000-0000-0000-000000000012"), "SKINCARE", "Skin Care & Lotions", "العناية بالبشرة واللوشن", catCosmetics, "TemperatureControlled", "Body creams, lotions, and facial serums", true, now, "SystemSeeder", false },
                { new Guid("22222222-0000-0000-0000-000000000013"), "BODYMIST", "Body Sprays & Mists", "معطرات الجسم", catCosmetics, "Flammable", "Alcohol-based and water-based body mists", true, now, "SystemSeeder", false },
                { new Guid("22222222-0000-0000-0000-000000000014"), "HAIRCARE", "Hair Care & Mists", "العناية بالشعر", catCosmetics, "Ambient", "Hair perfumes, oils, and styling serums", true, now, "SystemSeeder", false },

                { new Guid("22222222-0000-0000-0000-000000000015"), "TESTER_STRIPS", "Scent Test Strips", "أوراق اختبار الروائح", catConsumables, "Ambient", "Olfactory smelling blotters and cards", true, now, "SystemSeeder", false },
                { new Guid("22222222-0000-0000-0000-000000000016"), "LABELS", "Barcode & Hazard Labels", "الملصقات والباركود", catConsumables, "Ambient", "Thermal transfer labels, shipping labels, GHS stickers", true, now, "SystemSeeder", false },
                { new Guid("22222222-0000-0000-0000-000000000017"), "CLEANING", "Sanitization & Lab Supplies", "أدوات التنظيف والمختبر", catConsumables, "Ambient", "Gloves, wipes, beakers, pipettes, and cleaning agents", true, now, "SystemSeeder", false }
            });
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(name: "PackagingDefinitions");
        migrationBuilder.DropTable(name: "ItemUomConversions");
        migrationBuilder.DropTable(name: "BrandDocuments");
        migrationBuilder.DropTable(name: "BrandSuppliers");
        migrationBuilder.DropTable(name: "Brands");
        migrationBuilder.DropTable(name: "ItemCategories");
    }
}
