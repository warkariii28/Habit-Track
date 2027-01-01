namespace HabitTrack.Api.Data;

public enum HabitKind { Check, Count }

public enum ScheduleType { Daily, Weekdays, TimesPerWeek }

public class Habit
{
    /// <summary>Made on the device.</summary>
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public required string Name { get; set; }
    public required string Icon { get; set; }
    public required string Color { get; set; }
    public HabitKind Kind { get; set; }
    public int? TargetCount { get; set; }
    public string? Unit { get; set; }
    public ScheduleType ScheduleType { get; set; }

    /// <summary>Bit flag, Monday = 1 up to Sunday = 64.</summary>
    public int? WeekdaysMask { get; set; }
    public int? TimesPerWeek { get; set; }

    /// <summary>In the user's own time zone.</summary>
    public TimeOnly? ReminderTime { get; set; }
    public int SortOrder { get; set; }
    public DateOnly StartDate { get; set; }
    public DateTimeOffset? ArchivedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
    public DateTimeOffset? DeletedAt { get; set; }
}
