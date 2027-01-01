using System.Net.Http.Json;
using HabitTrack.Api.Data;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;

namespace HabitTrack.Api.Tests;

/// <summary>Runs the API against its own throwaway PostgreSQL database.</summary>
public abstract class ApiTest : IAsyncLifetime
{
    private const string LocalServer =
        "Host=localhost;Port=5432;Username=habittrack;Password=habittrack_dev";

    private readonly WebApplicationFactory<Program> _factory;

    protected ApiTest()
    {
        var connection = new NpgsqlConnectionStringBuilder(
            Environment.GetEnvironmentVariable("TEST_POSTGRES") ?? LocalServer)
        {
            Database = $"habittrack_test_{Guid.NewGuid():N}",
            Pooling = false,
        };
        _factory = new WebApplicationFactory<Program>().WithWebHostBuilder(host =>
            host.UseEnvironment("Development")
                .UseSetting("ConnectionStrings:Default", connection.ConnectionString));
        Client = NewClient();
    }

    protected HttpClient Client { get; }

    // The cookie is Secure, so the client has to speak https.
    protected HttpClient NewClient() =>
        _factory.CreateClient(new() { BaseAddress = new Uri("https://localhost") });

    protected static object Account(string email = "me@example.com") => new
    {
        email,
        password = "correct horse battery",
        displayName = "Me",
        timeZone = "Asia/Kolkata",
    };

    protected async Task SignUp() =>
        (await Client.PostAsJsonAsync("/api/auth/register", Account())).EnsureSuccessStatusCode();

    public Task InitializeAsync() => Task.CompletedTask;

    public async Task DisposeAsync()
    {
        await using (var scope = _factory.Services.CreateAsyncScope())
        {
            await scope.ServiceProvider.GetRequiredService<AppDbContext>()
                .Database.EnsureDeletedAsync();
        }

        await _factory.DisposeAsync();
    }
}
