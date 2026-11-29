using Asp.Versioning;
using PerfumexWms.Api.Ai;
using Microsoft.OpenApi.Models;
using PerfumexWms.Api.Idempotency;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using PerfumexWms.Api.Middleware;
using PerfumexWms.Api.Observability;
using PerfumexWms.Infrastructure.Persistence;
using PerfumexWms.Api.Validation;
using Microsoft.AspNetCore.Localization;
using System.Globalization;
using PerfumexWms.Application;
using PerfumexWms.Infrastructure;
using Microsoft.AspNetCore.Mvc;
using Serilog;
using Serilog.Events;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;
using System.Text;
using PerfumexWms.Infrastructure.Identity;

var builder = WebApplication.CreateBuilder(args);

builder.Host.UseSerilog((context, configuration) => configuration
    .MinimumLevel.Information()
    .MinimumLevel.Override("Microsoft", LogEventLevel.Warning)
    .MinimumLevel.Override("System", LogEventLevel.Warning)
    .Enrich.FromLogContext()
    .Enrich.WithProperty("Application", "PerfumexWms.Api")
    .WriteTo.Console(outputTemplate: "[{Timestamp:HH:mm:ss} {Level:u3}] {CorrelationId} {Message:lj}{NewLine}{Exception}")
    .WriteTo.File(
        Path.Combine(context.HostingEnvironment.ContentRootPath, "logs", "perfumex-.log"),
        rollingInterval: RollingInterval.Day,
        retainedFileCountLimit: 14,
        outputTemplate: "{Timestamp:yyyy-MM-dd HH:mm:ss.fff zzz} [{Level:u3}] {CorrelationId} {SourceContext} {Message:lj}{NewLine}{Exception}"));

builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowFrontend", policy =>
    {
        policy.WithOrigins(
            "http://perfumexwms.runasp.net",
            "https://perfumexwms.runasp.net",
            "http://localhost:4200"
        )
        .AllowAnyHeader()
        .AllowAnyMethod()
        .AllowCredentials();
    });
});

builder.Services.AddControllers();
var jwtSection = builder.Configuration.GetSection(JwtOptions.SectionName);
var jwtIssuer = jwtSection["Issuer"] ?? "perfumex-wms-dev";
var jwtAudience = jwtSection["Audience"] ?? "perfumex-wms-api";
var jwtSigningKey = jwtSection["SigningKey"];
if (string.IsNullOrWhiteSpace(jwtSigningKey) || Encoding.UTF8.GetByteCount(jwtSigningKey) < 32)
    throw new InvalidOperationException("Configure Authentication:Jwt:SigningKey through a secret/environment variable with at least 32 UTF-8 bytes.");
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(options =>
{
    options.Events = new JwtBearerEvents { OnTokenValidated = async context => { if (context.Principal is { } challenge && IsChallengeToken(challenge)) return; if (!Guid.TryParse(context.Principal?.FindFirst("sub")?.Value, out var userId) || !Guid.TryParse(context.Principal?.FindFirst("sid")?.Value, out var sessionId)) { context.Fail("Invalid session claims."); return; } var service = context.HttpContext.RequestServices.GetRequiredService<UserSessionService>(); if (!await service.IsSessionActiveAsync(userId, sessionId, context.HttpContext.RequestAborted)) { context.Fail("Session has been revoked or expired."); return; } try { await service.RecordActivityAsync(userId, sessionId, context.HttpContext.RequestAborted); } catch { } } };
    options.MapInboundClaims = false;
    options.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuer = true,
        ValidIssuer = jwtIssuer,
        ValidateAudience = true,
        ValidAudience = jwtAudience,
        ValidateIssuerSigningKey = true,
        IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtSigningKey)),
        ValidateLifetime = true,
        ClockSkew = TimeSpan.FromSeconds(30),
        NameClaimType = "sub",
        RoleClaimType = JwtClaimNames.Role,
    };
});
builder.Services.AddSingleton<Microsoft.AspNetCore.Authorization.IAuthorizationPolicyProvider, PermissionPolicyProvider>();
builder.Services.AddScoped<Microsoft.AspNetCore.Authorization.IAuthorizationHandler, PermissionAuthorizationHandler>();
builder.Services.AddAuthorization(options =>
{
    options.FallbackPolicy = new Microsoft.AspNetCore.Authorization.AuthorizationPolicyBuilder()
        .RequireAuthenticatedUser()
        .RequireAssertion(context => IsFullSession(context.User))
        .Build();
    options.AddPolicy("MfaChallenge", policy => policy.RequireAuthenticatedUser().RequireClaim("mfa_pending", "true"));
    options.AddPolicy("PasswordChange", policy => policy.RequireAuthenticatedUser().RequireClaim(TokenService.PasswordChangeClaim, "true"));
    options.AddPolicy("FullSession", policy => policy.RequireAuthenticatedUser().RequireAssertion(context => IsFullSession(context.User)));
    // The AI tool endpoints: a full session, or a user's short-lived AI token (the ai-service acting for that user).
    options.AddPolicy("AiCaller", policy => policy.RequireAuthenticatedUser().RequireAssertion(context => IsFullSession(context.User) || IsAiDelegated(context.User)));
});

// A challenge token (MFA code pending, or a required password change) opens only its own endpoint, never a full session.
// A user's AI token is not a full session either: it opens only the AI tool endpoints (policy AiCaller).
static bool IsFullSession(System.Security.Claims.ClaimsPrincipal user) =>
    !string.Equals(user.FindFirst("mfa_pending")?.Value, "true", StringComparison.Ordinal)
    && !string.Equals(user.FindFirst(TokenService.PasswordChangeClaim)?.Value, "true", StringComparison.Ordinal)
    && !IsAiDelegated(user);

// Challenge tokens carry no session, so the session check skips them. An AI token keeps the user's session: signing out ends it.
static bool IsChallengeToken(System.Security.Claims.ClaimsPrincipal user) =>
    string.Equals(user.FindFirst("mfa_pending")?.Value, "true", StringComparison.Ordinal)
    || string.Equals(user.FindFirst(TokenService.PasswordChangeClaim)?.Value, "true", StringComparison.Ordinal);

static bool IsAiDelegated(System.Security.Claims.ClaimsPrincipal user) =>
    string.Equals(user.FindFirst(TokenService.AiDelegatedClaim)?.Value, "true", StringComparison.Ordinal)
    && !string.Equals(user.FindFirst("mfa_pending")?.Value, "true", StringComparison.Ordinal)
    && !string.Equals(user.FindFirst(TokenService.PasswordChangeClaim)?.Value, "true", StringComparison.Ordinal);

builder.Services.Configure<RequestLocalizationOptions>(options =>
{
    // Arabic and English. The Accept-Language header picks the language; English is the default.
    var supported = new[] { new CultureInfo("en"), new CultureInfo("ar") };
    options.DefaultRequestCulture = new RequestCulture("en");
    options.SupportedCultures = supported;
    options.SupportedUICultures = supported;
});
builder.Services.Configure<ApiBehaviorOptions>(options =>
{
    options.InvalidModelStateResponseFactory = context => throw ModelStateValidation.ToValidationException(context);
});

builder.Services.AddApplication();
builder.Services.AddScoped<IdempotencyFilter>();

builder.Services.AddApiVersioning(options =>
{
    options.DefaultApiVersion = new ApiVersion(1, 0);
    options.AssumeDefaultVersionWhenUnspecified = true;
    options.ReportApiVersions = true;
    options.ApiVersionReader = new UrlSegmentApiVersionReader();
}).AddApiExplorer(options =>
{
    options.GroupNameFormat = "'v'VVV";
    options.SubstituteApiVersionInUrl = true;
});

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(options =>
{
    options.SwaggerDoc("v1", new OpenApiInfo
    {
        Title = "PERFUMEX WMS API",
        Version = "v1",
        Description = "Warehouse management for perfumes and related B2B products.",
    });
    options.CustomSchemaIds(type => type.FullName?.Replace('+', '.') ?? type.Name);
    options.ResolveConflictingActions(apiDescriptions => apiDescriptions.First());
    options.DocInclusionPredicate((docName, apiDesc) => string.IsNullOrEmpty(apiDesc.GroupName) || string.Equals(apiDesc.GroupName, docName, StringComparison.OrdinalIgnoreCase));
    options.MapType<Microsoft.AspNetCore.Http.IFormFile>(() => new Microsoft.OpenApi.Models.OpenApiSchema { Type = "string", Format = "binary" });
});

builder.Services.AddInfrastructure(builder.Configuration);
builder.Services.Configure<GroqOptions>(builder.Configuration.GetSection(GroqOptions.SectionName));
builder.Services.AddHttpClient<GroqClient>(client => client.Timeout = TimeSpan.FromSeconds(30));
builder.Services.AddScoped<AiAssistantService>();

builder.Services.AddSingleton<ApiMetrics>();
builder.Services.AddHostedService<PerfumexWms.Api.Jobs.DraftCleanupService>();
builder.Services.AddHealthChecks()
    .AddDbContextCheck<AppDbContext>("database");

var app = builder.Build();

app.UseMiddleware<CorrelationIdMiddleware>();
app.UseMiddleware<RequestMetricsMiddleware>();
app.UseRequestLocalization();
app.UseSerilogRequestLogging();
app.UseMiddleware<ExceptionHandlingMiddleware>();

// Swagger enabled in Development or if explicitly enabled
if (app.Configuration.GetValue("Swagger:Enabled", app.Environment.IsDevelopment()))
{
    app.UseSwagger();
    app.UseSwaggerUI(options => options.SwaggerEndpoint("/swagger/v1/swagger.json", "PERFUMEX WMS API v1"));
}

// Serve Angular static files from wwwroot
app.UseCors("AllowFrontend");

app.UseDefaultFiles();
app.UseStaticFiles();

app.UseAuthentication();
app.UseAuthorization();

// Seeding runs in Development by default, or in Production when Seeding:RunOnStartup is true
if (app.Configuration.GetValue("Seeding:RunOnStartup", app.Environment.IsDevelopment()))
{
    using var seedScope = app.Services.CreateScope();
    await seedScope.ServiceProvider.GetRequiredService<PerfumexWms.Infrastructure.Seeding.DatabaseSeedRunner>().RunAsync();
}

app.MapControllers();

// Full check, including the database. Use /health/live for a plain "the process is up" probe.
app.MapHealthChecks("/health", new HealthCheckOptions { ResponseWriter = HealthResponseWriter.WriteAsync }).AllowAnonymous();
app.MapHealthChecks("/health/live", new HealthCheckOptions
{
    Predicate = _ => false,
    ResponseWriter = HealthResponseWriter.WriteAsync,
}).AllowAnonymous();

app.MapGet("/metrics", (ApiMetrics metrics) => Results.Ok(metrics.Snapshot())).AllowAnonymous();

// SPA fallback for Angular client-side routes (avoids 404 on refresh)
//app.MapFallbackToFile("{*path:regex(^(?!api/|uploads/|health|metrics|swagger).*$)}", "index.html");
app.MapFallbackToFile("{*path:nonfile:regex(^(?!api/|uploads/|health|metrics|swagger).*$)}", "index.html").AllowAnonymous();

app.Run();

public partial class Program;
