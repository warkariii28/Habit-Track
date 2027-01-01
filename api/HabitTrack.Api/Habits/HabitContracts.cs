using System.ComponentModel.DataAnnotations;
using HabitTrack.Api.Data;

namespace HabitTrack.Api.Habits;

public class HabitRequest : IValidatableObject
{
    [Required, MaxLength(60)]
    public required string Name { get; init; }

    [Required, MaxLength(16)]
    public required string Icon { get; init; }

    [Required, RegularExpression("^#[0-9a-fA-F]{6}$", ErrorMessage = "Use a colour such as #1F7A5C.")]
    public required string Color { get; init; }

    public required HabitKind Kind { get; init; }

    [Range(1, 100_000)]
    public int? TargetCount { get; init; }

    [MaxLength(20)]
    public string? Unit { get; init; }

    public required ScheduleType ScheduleType { get; init; }

    /// <summary>Bit flag, Monday = 1 up to Sunday = 64.</summary>
    [Range(1, 127)]
    public int? WeekdaysMask { get; init; }

    [Range(1, 7)]
    public int? TimesPerWeek { get; init; }

    public TimeOnly? ReminderTime { get; init; }

    /// <summary>Leave out to add at the end, or to keep the current place.</summary>
    public int? SortOrder { get; init; }

    public required DateOnly StartDate { get; init; }

    public DateTimeOffset? ArchivedAt { get; init; }

    public virtual IEnumerable<ValidationResult> Validate(ValidationContext context)
    {
        if (Kind == HabitKind.Count && TargetCount is null)
        {
            yield return new("A count habit needs a target.", [nameof(TargetCount)]);
        }

        if (ScheduleType == ScheduleType.Weekdays && WeekdaysMask is null)
        {
            yield return new("Choose at least one weekday.", [nameof(WeekdaysMask)]);
        }

        if (ScheduleType == ScheduleType.TimesPerWeek && TimesPerWeek is null)
        {
            yield return new("Choose how many times a week.", [nameof(TimesPerWeek)]);
        }
    }

    /// <summary>Copies the request, dropping fields the kind or schedule doesn't use.</summary>
    public void ApplyTo(Habit habit)
    {
        habit.Name = Name.Trim();
        habit.Icon = Icon;
        habit.Color = Color;
        habit.Kind = Kind;
        habit.TargetCount = Kind == HabitKind.Count ? TargetCount : null;
        habit.Unit = Kind == HabitKind.Count && !string.IsNullOrWhiteSpace(Unit) ? Unit.Trim() : null;
        habit.ScheduleType = ScheduleType;
        habit.WeekdaysMask = ScheduleType == ScheduleType.Weekdays ? WeekdaysMask : null;
        habit.TimesPerWeek = ScheduleType == ScheduleType.TimesPerWeek ? TimesPerWeek : null;
        habit.ReminderTime = ReminderTime;
        habit.SortOrder = SortOrder ?? habit.SortOrder;
        habit.StartDate = StartDate;
        habit.ArchivedAt = ArchivedAt?.ToUniversalTime();
    }
}

public class CreateHabitRequest : HabitRequest
{
    /// <summary>Made on the device.</summary>
    public required Guid Id { get; init; }

    public override IEnumerable<ValidationResult> Validate(ValidationContext context)
    {
        if (Id == Guid.Empty)
        {
            yield return new("The id can't be empty.", [nameof(Id)]);
        }

        foreach (var result in base.Validate(context))
        {
            yield return result;
        }
    }
}

public record HabitResponse(
    Guid Id,
    string Name,
    string Icon,
    string Color,
    HabitKind Kind,
    int? TargetCount,
    string? Unit,
    ScheduleType ScheduleType,
    int? WeekdaysMask,
    int? TimesPerWeek,
    TimeOnly? ReminderTime,
    int SortOrder,
    DateOnly StartDate,
    DateTimeOffset? ArchivedAt,
    DateTimeOffset UpdatedAt)
{
    public static HabitResponse From(Habit h) => new(
        h.Id, h.Name, h.Icon, h.Color, h.Kind, h.TargetCount, h.Unit, h.ScheduleType,
        h.WeekdaysMask, h.TimesPerWeek, h.ReminderTime, h.SortOrder, h.StartDate,
        h.ArchivedAt, h.UpdatedAt);
}
