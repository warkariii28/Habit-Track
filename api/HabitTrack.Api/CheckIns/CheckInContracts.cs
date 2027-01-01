using System.ComponentModel.DataAnnotations;
using HabitTrack.Api.Data;

namespace HabitTrack.Api.CheckIns;

public class CheckInRequest : IValidatableObject
{
    /// <summary>Made on the device. Ignored if the day already has a check-in.</summary>
    public required Guid Id { get; init; }

    /// <summary>The count so far. Only used by count habits that aren't resting.</summary>
    [Range(1, 100_000)]
    public int? Value { get; init; }

    public required CheckInStatus Status { get; init; }

    public IEnumerable<ValidationResult> Validate(ValidationContext context)
    {
        if (Id == Guid.Empty)
        {
            yield return new("The id can't be empty.", [nameof(Id)]);
        }
    }
}

public record CheckInResponse(
    Guid Id,
    Guid HabitId,
    DateOnly Date,
    int Value,
    CheckInStatus Status,
    DateTimeOffset UpdatedAt)
{
    public static CheckInResponse From(CheckIn c) =>
        new(c.Id, c.HabitId, c.Date, c.Value, c.Status, c.UpdatedAt);
}
