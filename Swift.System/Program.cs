using Microsoft.EntityFrameworkCore;
using Swift.System.Data;

var builder = WebApplication.CreateBuilder(args);

var dbPath = Path.Combine(builder.Environment.ContentRootPath, "swift.db");
builder.Services.AddDbContextFactory<SwiftDb>(options => options.UseSqlite($"Data Source={dbPath}"));
builder.Services.AddSingleton<SwiftStore>();
builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy => policy.AllowAnyOrigin().AllowAnyHeader().AllowAnyMethod());
});

var app = builder.Build();

using (var db = app.Services.GetRequiredService<IDbContextFactory<SwiftDb>>().CreateDbContext())
{
    db.Database.EnsureCreated();
}

app.UseCors();
app.Use(async (context, next) =>
{
    try
    {
        await next();
    }
    catch (ApiException error)
    {
        context.Response.StatusCode = error.Status;
        await context.Response.WriteAsJsonAsync(new { code = error.Code, message = error.Message });
    }
    catch
    {
        context.Response.StatusCode = StatusCodes.Status500InternalServerError;
        await context.Response.WriteAsJsonAsync(new { code = "server", message = "Swift system error." });
    }
});

app.MapGet("/", () => Results.Json(new { name = "Swift.System", ok = true }));

var api = app.MapGroup("/api");

api.MapGet("/corridors", (SwiftStore store) => store.Corridors());

api.MapGet("/departures", (SwiftStore store, string? fromId, string? toId, string? date, string? mode, int? seats) =>
    store.Search(fromId, toId, date, mode, seats));

api.MapGet("/departures/{id}", (SwiftStore store, string id) => store.GetDeparture(id));

api.MapPost("/departures", (SwiftStore store, PostDepartureInput input) =>
    Results.Json(store.PostDeparture(input)));

api.MapPost("/departures/{id}/cancel", (SwiftStore store, string id) => store.CancelDeparture(id));

api.MapGet("/departures/{id}/requests", (SwiftStore store, string id) => store.RequestsForDeparture(id));

api.MapGet("/departures/{id}/bookings", (SwiftStore store, string id) => store.BookingsForDeparture(id));

api.MapPost("/departures/{id}/location", (SwiftStore store, string id, LocationInput input) =>
    store.PublishLocation(id, input));

api.MapGet("/departures/{id}/location", (SwiftStore store, string id) => store.LocationForDeparture(id));

api.MapGet("/drivers/{driverId}/departures", (SwiftStore store, string driverId) => store.DriverDepartures(driverId));

api.MapGet("/drivers/{driverId}/earnings", (SwiftStore store, string driverId) => Results.Json(store.Earnings(driverId)));

api.MapGet("/drivers/{driverId}/requests", (SwiftStore store, string driverId) => store.PendingForDriver(driverId));

api.MapPost("/requests", (SwiftStore store, SeatInput input) => Results.Json(store.CreateRequest(input)));

api.MapPost("/requests/{id}/accept", (SwiftStore store, string id) => store.Accept(id));

api.MapPost("/requests/{id}/decline", (SwiftStore store, string id) => store.Decline(id));

api.MapGet("/bookings", (SwiftStore store, string? phone) => store.ListBookings(phone));

api.MapPost("/bookings", (SwiftStore store, SeatInput input) => Results.Json(store.CreateBooking(input)));

api.MapPost("/bookings/{id}/points", (SwiftStore store, string id, PointsInput input) => store.UpdatePoints(id, input));

api.MapPost("/bookings/{id}/cancel", (SwiftStore store, string id) => store.CancelBooking(id));

api.MapGet("/bookings/{id}/location", (SwiftStore store, string id) => store.LocationForBooking(id));

app.Run();
