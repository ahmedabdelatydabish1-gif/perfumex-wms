using System.Reflection;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Api.Controllers;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Workflows;
using PerfumexWms.Domain.Workflows;
using PerfumexWms.Infrastructure.Identity;
using Xunit;

namespace PerfumexWms.Api.Tests;

/// <summary>
/// tasks20 T015 to T024 and CLAUDE.md rule 2: every endpoint has an explicit permission unless it is deliberately public
/// or limited to the caller's own data, and the caller's identity comes from the token, never from the URL or body.
/// </summary>
public class EndpointSecurityTests
{
    // Login only, on purpose: public endpoints or endpoints that only touch the caller's own data.
    // Adding a controller here is a security decision: record it in docs/PROJECT_STATE.md.
    private static readonly HashSet<string> LoginOnlyControllers =
    [
        "AuthController",            // login, MFA, refresh: public or pre-login
        "SystemController",          // system info
        "DraftsController",          // the caller's own form drafts
        "InputTemplatesController",  // the caller's own templates; shared ones read-only
        "LookupsController",         // reference-data lookups for form controls
        "MeController",              // the caller's own defaults
        "NotificationsController",   // reading is limited to the caller; sending has a permission
        "AiToolsController",         // each tool needs its own permission, checked per call (AiToolRunner); see AiToolTests
        "AiConfigController",        // flags computed from the caller's own permissions; no business data
    ];

    private static IEnumerable<Type> ApiControllers() =>
        typeof(ApprovalsController).Assembly.GetTypes()
            .Where(t => t is { IsClass: true, IsAbstract: false } && typeof(ControllerBase).IsAssignableFrom(t));

    private static IEnumerable<MethodInfo> Actions(Type controller) =>
        controller.GetMethods(BindingFlags.Instance | BindingFlags.Public | BindingFlags.DeclaredOnly)
            .Where(m => m.GetCustomAttributes().Any(a => a is Microsoft.AspNetCore.Mvc.Routing.HttpMethodAttribute));

    [Fact]
    public void Every_endpoint_has_a_permission_or_is_deliberately_open()
    {
        var missing = new List<string>();
        foreach (var controller in ApiControllers().Where(c => !LoginOnlyControllers.Contains(c.Name)))
        {
            var classProtected = controller.GetCustomAttributes<HasPermissionAttribute>(inherit: true).Any()
                || controller.GetCustomAttributes<AllowAnonymousAttribute>(inherit: true).Any();
            foreach (var action in Actions(controller))
            {
                var actionProtected = action.GetCustomAttributes<HasPermissionAttribute>().Any()
                    || action.GetCustomAttributes<AllowAnonymousAttribute>().Any();
                if (!classProtected && !actionProtected) missing.Add($"{controller.Name}.{action.Name}");
            }
        }

        Assert.True(missing.Count == 0, "Endpoints without [HasPermission]: " + string.Join(", ", missing));
    }

    [Theory]
    [InlineData(typeof(ApprovalsController))]
    [InlineData(typeof(StockAdjustmentsController))]
    [InlineData(typeof(NotificationsController))]
    public void Caller_identity_is_never_a_route_or_query_parameter(Type controller)
    {
        var offending = Actions(controller)
            .SelectMany(a => a.GetParameters().Select(p => (Action: a.Name, Parameter: p)))
            .Where(x => x.Parameter.Name is not null && x.Parameter.Name.EndsWith("UserId", StringComparison.OrdinalIgnoreCase)
                        || string.Equals(x.Parameter.Name, "userId", StringComparison.OrdinalIgnoreCase))
            .Select(x => $"{x.Action}({x.Parameter.Name})")
            .ToList();

        Assert.True(offending.Count == 0, $"{controller.Name} takes the caller from the request: " + string.Join(", ", offending));
    }

    [Fact]
    public async Task Approval_decision_is_recorded_for_the_signed_in_user_not_the_one_in_the_body()
    {
        var signedIn = Guid.NewGuid();
        var someoneElse = Guid.NewGuid();
        var service = new RecordingApprovalService();
        var controller = new ApprovalsController(service, new FakeCurrentUser(signedIn));

        await controller.ProcessAction(new ProcessApprovalDto(Guid.NewGuid(), someoneElse, ApprovalStatus.Approved, "ok"), CancellationToken.None);

        Assert.Equal(signedIn, service.LastProcess!.ApproverUserId);
    }

    [Fact]
    public async Task Approval_request_is_recorded_for_the_signed_in_user_not_the_one_in_the_body()
    {
        var signedIn = Guid.NewGuid();
        var service = new RecordingApprovalService();
        var controller = new ApprovalsController(service, new FakeCurrentUser(signedIn));

        await controller.SubmitRequest(new CreateApprovalRequestDto("StockAdjustment", Guid.NewGuid(), Guid.NewGuid(), ApprovalType.Single, 1, 24), CancellationToken.None);

        Assert.Equal(signedIn, service.LastSubmit!.RequesterUserId);
    }

    [Fact]
    public async Task Inbox_is_read_for_the_signed_in_user()
    {
        var signedIn = Guid.NewGuid();
        var service = new RecordingApprovalService();
        var controller = new ApprovalsController(service, new FakeCurrentUser(signedIn));

        await controller.GetInbox(CancellationToken.None);

        Assert.Equal(signedIn, service.LastInboxUser);
    }

    [Fact]
    public async Task Approval_without_a_signed_in_user_is_refused()
    {
        var controller = new ApprovalsController(new RecordingApprovalService(), new FakeCurrentUser(Guid.Empty));

        var result = await controller.ProcessAction(new ProcessApprovalDto(Guid.NewGuid(), Guid.NewGuid(), ApprovalStatus.Approved, null), CancellationToken.None);

        Assert.IsType<UnauthorizedResult>(result);
    }

    private sealed class FakeCurrentUser(Guid id) : ICurrentUser
    {
        public string UserId => id == Guid.Empty ? string.Empty : id.ToString();
    }

    private sealed class RecordingApprovalService : IApprovalService
    {
        public CreateApprovalRequestDto? LastSubmit { get; private set; }
        public ProcessApprovalDto? LastProcess { get; private set; }
        public Guid? LastInboxUser { get; private set; }

        public Task<ApprovalRequest> SubmitApprovalRequestAsync(CreateApprovalRequestDto dto, CancellationToken ct = default)
        {
            LastSubmit = dto;
            return Task.FromResult(new ApprovalRequest());
        }

        public Task<ApprovalAction> ProcessApprovalActionAsync(ProcessApprovalDto dto, CancellationToken ct = default)
        {
            LastProcess = dto;
            return Task.FromResult(new ApprovalAction());
        }

        public Task<List<ApprovalInboxItemDto>> GetApprovalInboxAsync(Guid approverUserId, CancellationToken ct = default)
        {
            LastInboxUser = approverUserId;
            return Task.FromResult(new List<ApprovalInboxItemDto>());
        }

        public Task<bool> EvaluateApprovalRequirementAsync(string entityType, decimal amount, CancellationToken ct = default) =>
            Task.FromResult(false);
    }
}
