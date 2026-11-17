namespace PerfumexWms.Application.ImportExport;

public interface ITemplateGeneratorService
{
    TemplateDefinitionDto GetTemplateDefinition(string entityType);
    byte[] GenerateCsvTemplate(string entityType);
}
