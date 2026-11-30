using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Tests.Support;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Services;

namespace PerfumexWms.Application.Tests.Inventory;

/// <summary>tasks20 T134 (F13): raw materials, components and finished product each get their own inspection checklist.</summary>
public sealed class ChecklistSelectionTests
{
    [Theory]
    [InlineData("OIL", "RawMaterials")]
    [InlineData("ALCOHOL", "RawMaterials")]
    [InlineData("BOTTLE", "Packaging")]
    [InlineData("CAP", "Packaging")]
    [InlineData("PERFUME", "Fragrance")]
    [InlineData("COSMETIC", "Cosmetics")]
    public void Each_product_type_maps_to_its_checklist_kind(string code, string target) =>
        Assert.Equal(target, QcTemplateService.TargetForProductType(code));

    [Fact]
    public async Task The_seed_has_a_raw_material_and_a_finished_product_checklist_with_their_own_checks()
    {
        var db = new TestDbContext(TestDb.CreateOptions(), new SystemCurrentUser());
        await new QcTemplateService(db).SeedDefaultChecklistsAsync();
        var templates = await db.QcInspectionTemplates.Include(t => t.Checklists).ThenInclude(c => c.Items).ToListAsync();
        var raw = templates.Single(t => t.Code == QcTemplateService.RawMaterialTemplateCode);
        var finished = templates.Single(t => t.Code == "QC-PERFUME-V1");
        var rawChecks = raw.Checklists.SelectMany(c => c.Items).Select(i => i.CheckpointName).ToList();
        Assert.Contains("Certificate of Analysis", rawChecks);
        Assert.Contains("Odour vs Standard", rawChecks);
        Assert.DoesNotContain("Sprayer / Atomizer Function", rawChecks);
        Assert.Contains("Sprayer / Atomizer Function", finished.Checklists.SelectMany(c => c.Items).Select(i => i.CheckpointName));
    }
}
