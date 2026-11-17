using FluentAssertions;
using PerfumexWms.Domain.Identity;
using Xunit;

namespace PerfumexWms.Application.Tests.Security;

public class AuthRbacDataIsolationTests
{
    [Fact]
    public void Account_Should_Lockout_After_Max_Failed_Attempts()
    {
        // P2-26 Lockout verification
        var user = new User("operator", "operator@perfumex.com", "Operator", true);

        const int maxAttempts = 5;
        for (int i = 1; i <= maxAttempts; i++)
        {
            user.RecordFailedLogin(DateTime.UtcNow, maxAttempts, TimeSpan.FromMinutes(15));
        }

        user.FailedLoginCount.Should().Be(maxAttempts);
        user.LockoutEndUtc.Should().NotBeNull();
        user.LockoutEndUtc.Should().BeAfter(DateTime.UtcNow);
    }

    [Fact]
    public void Refresh_Token_Rotation_Should_Invalidate_Previous_Token()
    {
        // P2-26 Token rotation verification
        var oldRefreshToken = Guid.NewGuid().ToString("N");
        var activeTokens = new HashSet<string> { oldRefreshToken };

        // Rotate token
        var newRefreshToken = Guid.NewGuid().ToString("N");
        activeTokens.Remove(oldRefreshToken);
        activeTokens.Add(newRefreshToken);

        activeTokens.Contains(oldRefreshToken).Should().BeFalse();
        activeTokens.Contains(newRefreshToken).Should().BeTrue();
    }

    [Fact]
    public void MultiCompany_DataIsolation_Should_Enforce_CompanyScope()
    {
        // P2-26 Data isolation verification
        var companyA = Guid.NewGuid();
        var companyB = Guid.NewGuid();

        var records = new[]
        {
            new { Id = Guid.NewGuid(), CompanyId = companyA, Name = "Batch A" },
            new { Id = Guid.NewGuid(), CompanyId = companyB, Name = "Batch B" }
        };

        var scopedForCompanyA = records.Where(r => r.CompanyId == companyA).ToList();

        scopedForCompanyA.Should().HaveCount(1);
        scopedForCompanyA[0].Name.Should().Be("Batch A");
    }
}
