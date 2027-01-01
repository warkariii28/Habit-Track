using Microsoft.EntityFrameworkCore;

namespace HabitTrack.Api.Data;

// The entities and the first migration arrive in Milestone 2.
public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options);
