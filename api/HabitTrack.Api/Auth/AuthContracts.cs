using System.ComponentModel.DataAnnotations;
using HabitTrack.Api.Data;

namespace HabitTrack.Api.Auth;

[AttributeUsage(AttributeTargets.Property)]
public class IanaTimeZoneAttribute : ValidationAttribute
{
    protected override ValidationResult? IsValid(object? value, ValidationContext context) =>
        value is string id
        && TimeZoneInfo.TryFindSystemTimeZoneById(id, out var zone)
        && zone.HasIanaId
            ? ValidationResult.Success
            : new ValidationResult(
                "Use an IANA time zone such as Asia/Kolkata.", [context.MemberName!]);
}

public class RegisterRequest
{
    [Required, EmailAddress, MaxLength(256)]
    public required string Email { get; init; }

    [Required, MaxLength(128)]
    public required string Password { get; init; }

    [Required, MaxLength(100)]
    public required string DisplayName { get; init; }

    [Required, IanaTimeZone]
    public required string TimeZone { get; init; }
}

public class LoginRequest
{
    [Required, MaxLength(256)]
    public required string Email { get; init; }

    [Required, MaxLength(128)]
    public required string Password { get; init; }
}

public class UpdateMeRequest
{
    [Required, MaxLength(100)]
    public required string DisplayName { get; init; }

    [Required, IanaTimeZone]
    public required string TimeZone { get; init; }
}

public record MeResponse(Guid Id, string Email, string DisplayName, string TimeZone)
{
    public static MeResponse From(User user) =>
        new(user.Id, user.Email!, user.DisplayName, user.TimeZone);
}
