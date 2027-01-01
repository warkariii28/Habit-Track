using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace HabitTrack.Api.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options)
    : IdentityUserContext<User, Guid>(options)
{
    public DbSet<Habit> Habits => Set<Habit>();
    public DbSet<CheckIn> CheckIns => Set<CheckIn>();
    public DbSet<PushSubscription> PushSubscriptions => Set<PushSubscription>();
    public DbSet<ReminderSent> RemindersSent => Set<ReminderSent>();

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);

        builder.Entity<User>(user =>
        {
            user.ToTable("Users");
            user.Property(u => u.DisplayName).HasMaxLength(100);
            user.Property(u => u.TimeZone).HasMaxLength(100);
        });

        builder.Entity<Habit>(habit =>
        {
            habit.Property(h => h.Id).ValueGeneratedNever();
            habit.Property(h => h.Name).HasMaxLength(60);
            habit.Property(h => h.Icon).HasMaxLength(16);
            habit.Property(h => h.Color).HasMaxLength(7);
            habit.Property(h => h.Unit).HasMaxLength(20);
            habit.Property(h => h.Kind).HasConversion<string>().HasMaxLength(20);
            habit.Property(h => h.ScheduleType).HasConversion<string>().HasMaxLength(20);
            habit.HasOne<User>().WithMany().HasForeignKey(h => h.UserId);
        });

        builder.Entity<CheckIn>(checkIn =>
        {
            checkIn.Property(c => c.Id).ValueGeneratedNever();
            checkIn.Property(c => c.Status).HasConversion<string>().HasMaxLength(20);
            checkIn.HasIndex(c => new { c.HabitId, c.Date }).IsUnique();
            checkIn.HasIndex(c => new { c.UserId, c.Date });
            checkIn.HasOne(c => c.Habit).WithMany().HasForeignKey(c => c.HabitId);
            checkIn.HasOne<User>().WithMany().HasForeignKey(c => c.UserId);
        });

        builder.Entity<PushSubscription>(subscription =>
        {
            subscription.HasIndex(s => s.Endpoint).IsUnique();
            subscription.HasOne<User>().WithMany().HasForeignKey(s => s.UserId);
        });

        builder.Entity<ReminderSent>(reminder =>
        {
            reminder.HasKey(r => new { r.HabitId, r.Date });
            reminder.HasOne<Habit>().WithMany().HasForeignKey(r => r.HabitId);
        });
    }
}
