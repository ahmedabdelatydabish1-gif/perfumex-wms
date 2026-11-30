using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Ai;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Outbound;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

/// <summary>
/// The photo half of the pack check (tasks20 T186, F43): the ai-service compares the pack-station photo with the reference image of
/// the version the order expects. The scan half (T187) already refuses a wrong item; this adds the photo. In mock mode the answer is
/// always person-check: a pass is never invented.
/// </summary>
public sealed class PackPhotoCheckService(AppDbContext db, IAiServiceClient ai)
{
    public async Task<PackPhotoCheckDto> CheckAsync(Guid packageId, PackPhotoCheckRequest request, CancellationToken ct = default)
    {
        if (!await db.Packages.AnyAsync(p => p.Id == packageId, ct)) throw new NotFoundException("Package", packageId);
        if (string.IsNullOrWhiteSpace(request.PhotoBase64) || string.IsNullOrWhiteSpace(request.ExpectedReference))
            throw new AppException("photo_required", "A photo and the expected version are required.", 400);
        var answer = await ai.PostAsync("/pack/verify", new { photoBase64 = request.PhotoBase64, expectedReference = request.ExpectedReference.Trim() }, null, ct);
        string? Str(string name) => answer.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString() : null;
        return new PackPhotoCheckDto(packageId, Str("verdict") ?? "person-check", Str("match"), Str("mode") ?? ai.Mode);
    }
}
