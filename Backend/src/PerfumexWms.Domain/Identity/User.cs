using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Identity;

/// <summary>A person account that can be assigned one or more system roles.</summary>
public sealed class User : BaseEntity
{
    private User() { }

    public User(string userName, string email, string displayName, bool isActive = true)
    {
        UserName = userName;
        Email = email;
        DisplayName = displayName;
        IsActive = isActive;
    }

    public string UserName { get; private set; } = string.Empty;
    public string Username => UserName;
    public string Email { get; private set; } = string.Empty;
    public string DisplayName { get; private set; } = string.Empty;
    public bool IsActive { get; private set; } = true;
    public string? PasswordHash { get; private set; }
    public int FailedLoginCount { get; private set; }
    public DateTime? LockoutEndUtc { get; private set; }
    public DateTime? PasswordChangedAtUtc { get; private set; }
    /// <summary>The user must set a new password at the next sign-in before getting a session (for example, a seeded admin).</summary>
    public bool MustChangePassword { get; private set; }

    public bool IsLockedOut(DateTime utcNow) => LockoutEndUtc is { } lockoutEnd && lockoutEnd > utcNow;

    public void RequirePasswordChange() => MustChangePassword = true;

    /// <summary>The user's own new password: replaces the hash and clears <see cref="MustChangePassword"/>.</summary>
    public void ChangePassword(string passwordHash, DateTime utcNow)
    {
        SetPasswordHash(passwordHash, utcNow);
        MustChangePassword = false;
    }

    public void SetPasswordHash(string passwordHash, DateTime utcNow)
    {
        if (string.IsNullOrWhiteSpace(passwordHash)) throw new ArgumentException("Password hash is required.", nameof(passwordHash));
        if (utcNow.Kind != DateTimeKind.Utc) throw new ArgumentException("Timestamp must be UTC.", nameof(utcNow));
        PasswordHash = passwordHash;
        PasswordChangedAtUtc = utcNow;
        FailedLoginCount = 0;
        LockoutEndUtc = null;
    }

    public void RecordFailedLogin(DateTime utcNow, int maxAttempts, TimeSpan lockoutDuration)
    {
        if (utcNow.Kind != DateTimeKind.Utc) throw new ArgumentException("Timestamp must be UTC.", nameof(utcNow));
        if (maxAttempts < 1) throw new ArgumentOutOfRangeException(nameof(maxAttempts));
        if (lockoutDuration <= TimeSpan.Zero) throw new ArgumentOutOfRangeException(nameof(lockoutDuration));
        if (IsLockedOut(utcNow)) return;
        FailedLoginCount = checked(FailedLoginCount + 1);
        if (FailedLoginCount >= maxAttempts) LockoutEndUtc = utcNow.Add(lockoutDuration);
    }

    public void RecordSuccessfulLogin()
    {
        FailedLoginCount = 0;
        LockoutEndUtc = null;
    }
    /// <summary>Changes the editable profile. The user name is fixed once created.</summary>
    public void UpdateProfile(string email, string displayName, bool isActive)
    {
        if (string.IsNullOrWhiteSpace(email) || email.Length > 320) throw new ArgumentException("Email is required and must not exceed 320 characters.", nameof(email));
        if (string.IsNullOrWhiteSpace(displayName) || displayName.Length > 200) throw new ArgumentException("Display name is required and must not exceed 200 characters.", nameof(displayName));
        Email = email.Trim().ToLowerInvariant();
        DisplayName = displayName.Trim();
        IsActive = isActive;
    }

    public ICollection<UserRole> Roles { get; private set; } = new List<UserRole>();
    public ICollection<UserCompany> Companies { get; private set; } = new List<UserCompany>();
    public ICollection<UserBranch> Branches { get; private set; } = new List<UserBranch>();
    public ICollection<UserWarehouse> Warehouses { get; private set; } = new List<UserWarehouse>();
    public UserDefaults? Defaults { get; private set; }
}
