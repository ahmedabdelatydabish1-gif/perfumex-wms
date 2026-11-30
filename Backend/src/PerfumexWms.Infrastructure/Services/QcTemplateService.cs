using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Quality;
using PerfumexWms.Domain.Quality;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public sealed class QcTemplateService : IQcTemplateService
{
    private readonly AppDbContext _db;

    public const string RawMaterialTemplateCode = "QC-RAW-V1";
    public const string ComponentTemplateCode = "QC-COMPONENT-V1";
    public const string RawMaterialTarget = "RawMaterials";
    public const string ComponentTarget = "Packaging";

    /// <summary>The checklist kind for an item's product type (tasks20 T134): raw material, component, cosmetics or finished fragrance.</summary>
    public static string TargetForProductType(string? productTypeCode) => (productTypeCode ?? string.Empty).ToUpperInvariant() switch
    {
        "OIL" or "ALCOHOL" or "RAW" => RawMaterialTarget,
        "BOTTLE" or "CAP" or "PACKAGING" => ComponentTarget,
        "COSMETIC" => "Cosmetics",
        _ => "Fragrance",
    };

    public QcTemplateService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<QcInspectionTemplateDto> CreateTemplateAsync(CreateTemplateRequest request, CancellationToken cancellationToken = default)
    {
        var template = new QcInspectionTemplate(
            request.Code,
            request.Name,
            request.TargetType,
            request.Version,
            request.EffectiveDate,
            request.TargetCategoryId,
            request.TargetBrandId,
            request.Notes);

        if (request.Checklists != null)
        {
            foreach (var c in request.Checklists)
            {
                var chk = new QcChecklist(template.Id, c.SectionName, c.DisplayOrder);
                foreach (var itm in c.Items)
                {
                    chk.AddItem(itm.CheckpointName, itm.Description, itm.IsMandatory, itm.EvidenceRequired, itm.ResultType);
                }
                template.AddChecklist(chk);
            }
        }

        if (request.SamplingRules != null)
        {
            foreach (var r in request.SamplingRules)
            {
                template.AddSamplingRule(new QcSamplingRule(template.Id, r.Strategy, r.ParameterValue, r.MinSampleSize, r.MaxSampleSize, r.Notes));
            }
        }

        _db.QcInspectionTemplates.Add(template);
        await _db.SaveChangesAsync(cancellationToken);

        return await GetTemplateByIdAsync(template.Id, cancellationToken);
    }

    public async Task<QcInspectionTemplateDto> GetTemplateByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var t = await _db.QcInspectionTemplates
            .Include(x => x.Checklists)
                .ThenInclude(c => c.Items)
            .Include(x => x.SamplingRules)
            .FirstOrDefaultAsync(x => x.Id == id, cancellationToken)
            ?? throw new AppException("template_not_found", "QC Inspection template not found.", 404);

        var checklists = t.Checklists.Select(c => new QcChecklistDto(
            c.Id, c.TemplateId, c.SectionName, c.DisplayOrder,
            c.Items.Select(i => new QcChecklistItemDto(
                i.Id, i.ChecklistId, i.CheckpointName, i.Description, i.IsMandatory, i.EvidenceRequired, i.ResultType, i.Order)).ToList()
        )).ToList();

        var rules = t.SamplingRules.Select(r => new QcSamplingRuleDto(
            r.Id, r.TemplateId, r.Strategy, r.ParameterValue, r.MinSampleSize, r.MaxSampleSize, r.Notes)).ToList();

        return new QcInspectionTemplateDto(
            t.Id, t.Code, t.Name, t.TargetType, t.Version, t.EffectiveDate,
            t.TargetCategoryId, t.TargetBrandId, t.ApprovalStatus, t.Notes, checklists, rules);
    }

    public async Task<IReadOnlyList<QcInspectionTemplateDto>> GetTemplatesAsync(string? targetType = null, CancellationToken cancellationToken = default)
    {
        var query = _db.QcInspectionTemplates
            .Include(x => x.Checklists).ThenInclude(c => c.Items)
            .Include(x => x.SamplingRules)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(targetType)) query = query.Where(x => x.TargetType == targetType);

        var list = await query.ToListAsync(cancellationToken);
        if (list.Count == 0)
        {
            // Seed defaults if table is empty (P9-02)
            await SeedDefaultChecklistsAsync(cancellationToken);
            list = await query.ToListAsync(cancellationToken);
        }

        return list.Select(t => new QcInspectionTemplateDto(
            t.Id, t.Code, t.Name, t.TargetType, t.Version, t.EffectiveDate,
            t.TargetCategoryId, t.TargetBrandId, t.ApprovalStatus, t.Notes,
            t.Checklists.Select(c => new QcChecklistDto(
                c.Id, c.TemplateId, c.SectionName, c.DisplayOrder,
                c.Items.Select(i => new QcChecklistItemDto(i.Id, i.ChecklistId, i.CheckpointName, i.Description, i.IsMandatory, i.EvidenceRequired, i.ResultType, i.Order)).ToList())).ToList(),
            t.SamplingRules.Select(r => new QcSamplingRuleDto(r.Id, r.TemplateId, r.Strategy, r.ParameterValue, r.MinSampleSize, r.MaxSampleSize, r.Notes)).ToList()
        )).ToList();
    }

    public async Task SeedDefaultChecklistsAsync(CancellationToken cancellationToken = default)
    {
        var existingPerfume = await _db.QcInspectionTemplates.AnyAsync(t => t.Code == "QC-PERFUME-V1", cancellationToken);
        if (!existingPerfume)
        {
            // P9-02: Perfume checklist: bottle, glass, leakage, cap, sprayer, seal, box, label, barcode match, fill volume, batch code, completeness, supplier documents, transport condition
            var perfumeTmpl = new QcInspectionTemplate("QC-PERFUME-V1", "Standard Perfume & Fragrance Inspection", "Fragrance", "1.0", DateTime.UtcNow);
            
            var primarySection = new QcChecklist(perfumeTmpl.Id, "Bottle & Hardware Checkpoints", 1);
            primarySection.AddItem("Bottle & Glass Integrity", "Inspect glass for fractures, bubbles, chips or irregularities.", true, true);
            primarySection.AddItem("Leakage & Seal Integrity", "Check cap and atomizer neck for fluid leaks or evaporative stains.", true, true);
            primarySection.AddItem("Cap & Collar Fitment", "Verify magnetic or friction cap tightness and alignment.", true, false);
            primarySection.AddItem("Sprayer / Atomizer Function", "Verify pump depression, spray mist geometry, and prime.", true, false);
            primarySection.AddItem("Fill Volume Accuracy", "Verify liquid level conforms to rated volume (e.g. 100ml line).", true, false);
            primarySection.AddItem("Batch Code Match", "Verify bottle engraved code matches box bottom code.", true, true);
            perfumeTmpl.AddChecklist(primarySection);

            var packagingSection = new QcChecklist(perfumeTmpl.Id, "Packaging, Labeling & Documentation", 2);
            packagingSection.AddItem("Box Condition & Cellophane", "Check cellophane wrapping, corner seams, and structural embossing.", true, false);
            packagingSection.AddItem("Label Typography & Alignment", "Verify label printing quality, gold leaf, and text clarity.", true, false);
            packagingSection.AddItem("Barcode & EAN-13 Match", "Scan printed barcode to confirm match with catalog SKU.", true, true);
            packagingSection.AddItem("Completeness & Leaflets", "Verify certificate cards, inserts, and booklet inclusion.", true, false);
            packagingSection.AddItem("Supplier Compliance Docs", "Verify Certificate of Analysis (COA) or MSDS attached.", true, true);
            packagingSection.AddItem("Transport Temperature & Odor", "Inspect carton interior for heat degradation or solvent smell.", true, false);
            perfumeTmpl.AddChecklist(packagingSection);

            // Sampling rule: Percentage 10% with min 2 items
            perfumeTmpl.AddSamplingRule(new QcSamplingRule(perfumeTmpl.Id, "Percentage", 10.0m, minSampleSize: 2, maxSampleSize: 50));
            _db.QcInspectionTemplates.Add(perfumeTmpl);
        }

        var existingCosmetics = await _db.QcInspectionTemplates.AnyAsync(t => t.Code == "QC-COSMETICS-V1", cancellationToken);
        if (!existingCosmetics)
        {
            // P9-02: Cosmetics checklist: seal, packaging, shade, batch, expiry, PAO, ingredients label, regulatory docs
            var cosmeticsTmpl = new QcInspectionTemplate("QC-COSMETICS-V1", "Cosmetics & Skincare Inspection", "Cosmetics", "1.0", DateTime.UtcNow);
            
            var sec = new QcChecklist(cosmeticsTmpl.Id, "Cosmetics Quality Checkpoints", 1);
            sec.AddItem("Tamper-Evident Safety Seal", "Verify induction foil or shrink band is intact.", true, true);
            sec.AddItem("Packaging & Dispenser", "Check pump, dropper, or jar threads.", true, false);
            sec.AddItem("Shade & Color Consistency", "Compare batch shade against master color swatch.", true, false);
            sec.AddItem("Batch Code Clarity", "Verify batch code print legibility on container.", true, true);
            sec.AddItem("Expiry & Manufacturing Dates", "Verify expiry is within acceptable shelf-life window.", true, true);
            sec.AddItem("PAO Symbol (Period After Opening)", "Verify PAO open jar icon (e.g. 12M, 24M) is present.", true, false);
            sec.AddItem("Ingredients & INCI Labeling", "Verify full ingredient list and allergens warnings.", true, false);
            sec.AddItem("Regulatory Documents", "Verify SFDA / Ministry of Health clearance documentation.", true, true);
            cosmeticsTmpl.AddChecklist(sec);

            cosmeticsTmpl.AddSamplingRule(new QcSamplingRule(cosmeticsTmpl.Id, "FixedCount", 5.0m, minSampleSize: 3, maxSampleSize: 20));
            _db.QcInspectionTemplates.Add(cosmeticsTmpl);
        }

        // tasks20 T134 (F13): raw materials (fragrance oils, alcohol) are checked against the supplier's CoA and the reference
        // standard, not with the bottle-and-box checklist v1 used for every item.
        if (!await _db.QcInspectionTemplates.AnyAsync(t => t.Code == RawMaterialTemplateCode, cancellationToken))
        {
            var raw = new QcInspectionTemplate(RawMaterialTemplateCode, "Raw Material Inspection (oils, alcohol)", RawMaterialTarget, "1.0", DateTime.UtcNow);
            var container = new QcChecklist(raw.Id, "Container & Documents", 1);
            container.AddItem("Drum / Container Seal", "Tamper seal intact; no leak, dent or corrosion on drums or IBCs.", true, true);
            container.AddItem("Label & Batch on Container", "Supplier name, product name and batch number legible and matching the delivery note.", true, true);
            container.AddItem("Certificate of Analysis", "CoA present; its batch number matches the container; results within specification.", true, true);
            container.AddItem("IFRA / Allergen Statement", "IFRA conformity certificate and allergen declaration present for fragrance oils.", true, true);
            container.AddItem("Safety Data Sheet", "SDS present for flammable or hazardous material (ethanol, solvents).", true, true);
            container.AddItem("Net Weight vs CoA", "Gross and tare weight checked; net weight within tolerance of the CoA.", true, false, "Numeric");
            raw.AddChecklist(container);
            var physical = new QcChecklist(raw.Id, "Organoleptic & Physical Tests", 2);
            physical.AddItem("Appearance & Colour", "Clear, free of particles; colour against the retained reference sample.", true, false);
            physical.AddItem("Odour vs Standard", "Smelling strip against the approved standard: no off-notes.", true, false);
            physical.AddItem("Specific Gravity (20 °C)", "Within the specification range on the CoA.", true, false, "Numeric");
            physical.AddItem("Refractive Index (20 °C)", "Within the specification range on the CoA.", true, false, "Numeric");
            physical.AddItem("Alcohol Strength (% v/v)", "For ethanol: strength meets the purchase specification (e.g. 96%).", false, false, "Numeric");
            raw.AddChecklist(physical);
            // One sample per container received (at least one).
            raw.AddSamplingRule(new QcSamplingRule(raw.Id, "FixedCount", 1.0m, minSampleSize: 1, maxSampleSize: 10));
            _db.QcInspectionTemplates.Add(raw);
        }

        if (!await _db.QcInspectionTemplates.AnyAsync(t => t.Code == ComponentTemplateCode, cancellationToken))
        {
            var component = new QcInspectionTemplate(ComponentTemplateCode, "Packaging Component Inspection (bottles, caps, boxes)", ComponentTarget, "1.0", DateTime.UtcNow);
            var sec = new QcChecklist(component.Id, "Component Checkpoints", 1);
            sec.AddItem("Glass Defects", "No cracks, chips, bubbles or stones in bottles.", true, true);
            sec.AddItem("Neck Finish & Fit", "Pump, cap or collar fits the neck finish of a sample bottle.", true, false);
            sec.AddItem("Dimensions vs Drawing", "Height, diameter and capacity within the drawing tolerances.", true, false, "Numeric");
            sec.AddItem("Print & Colour vs Standard", "Decoration, print and colour against the approved standard.", true, false);
            sec.AddItem("Quantity per Carton", "Count matches the carton label.", true, false, "Numeric");
            component.AddChecklist(sec);
            component.AddSamplingRule(new QcSamplingRule(component.Id, "Percentage", 2.0m, minSampleSize: 5, maxSampleSize: 80));
            _db.QcInspectionTemplates.Add(component);
        }

        await _db.SaveChangesAsync(cancellationToken);
    }
}
