using System.Text.Json;
using System.Text.Json.Serialization;
using Swift.Core.Domain;
using Swift.Core.Services;

var builder = WebApplication.CreateBuilder(args);
builder.Services.ConfigureHttpJsonOptions(options =>
{
    options.SerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
    options.SerializerOptions.Converters.Add(new JsonStringEnumConverter(JsonNamingPolicy.CamelCase));
});
builder.Services.AddOpenApi();
builder.Services.AddCors(options => options.AddDefaultPolicy(policy => policy.AllowAnyHeader().AllowAnyMethod().AllowAnyOrigin()));
builder.Services.AddSingleton<SwiftSystem>();

var app = builder.Build();
app.UseCors();
if (app.Environment.IsDevelopment()) app.MapOpenApi();

app.MapGet("/", () => Results.Ok(new
{
    name = "Swift",
    description = "Interprovincial trips between South African provinces. Same-province rides are refused.",
    passenger = People.PassengerName,
    driver = "Thabo Mokoena",
    openapi = "/openapi/v1.json",
}));

var api = app.MapGroup("/api");

api.MapGet("/cities", (string? q, SwiftSystem system) =>
{
    var needle = q?.Trim();
    var cities = system.Cities.Where(city =>
        string.IsNullOrEmpty(needle)
        || city.Name.Contains(needle, StringComparison.OrdinalIgnoreCase)
        || city.Province.Contains(needle, StringComparison.OrdinalIgnoreCase)
        || (city.Aka?.Contains(needle, StringComparison.OrdinalIgnoreCase) ?? false));
    return Results.Ok(cities);
});

api.MapGet("/corridors", () => CityCatalog.Corridors.Select(corridor =>
{
    var from = CityCatalog.Find(corridor.FromId)!;
    var to = CityCatalog.Find(corridor.ToId)!;
    var km = TripMath.RoadKm(from.Latitude, from.Longitude, to.Latitude, to.Longitude);
    return new
    {
        fromId = from.Id,
        fromName = from.Name,
        fromProvince = from.Province,
        toId = to.Id,
        toName = to.Name,
        toProvince = to.Province,
        km,
        corridor.Blurb,
    };
}));

api.MapGet("/drivers", (SwiftSystem system) => system.Drivers);

api.MapGet("/departures", (string fromId, string toId, DateOnly date, string mode, int seats, SwiftSystem system) =>
{
    if (!Enum.TryParse<RideMode>(mode, ignoreCase: true, out var rideMode))
        return Results.Json(new Failure("invalid", "Mode is shared or private."), statusCode: StatusCodes.Status400BadRequest);
    return From(system.Search(fromId, toId, date, rideMode, seats));
});

api.MapGet("/departures/{id}", (string id, SwiftSystem system) => From(system.GetDeparture(id)));

api.MapPost("/departures", (PostDeparture input, SwiftSystem system) => From(system.Post(input)));

api.MapPost("/departures/{id}/cancel", (string id, SwiftSystem system) => From(system.CancelDeparture(id)));

api.MapGet("/drivers/{driverId}/departures", (string driverId, SwiftSystem system) => system.DeparturesForDriver(driverId));

api.MapGet("/drivers/{driverId}/earnings", (string driverId, SwiftSystem system) => From(system.Earnings(driverId)));

api.MapGet("/drivers/{driverId}/requests", (string driverId, SwiftSystem system) => system.PendingForDriver(driverId));

api.MapGet("/departures/{id}/requests", (string id, SwiftSystem system) => system.RequestsForDeparture(id));

api.MapPost("/requests", (AskForSeats input, SwiftSystem system) => From(system.Ask(input)));

api.MapPost("/requests/{id}/accept", (string id, SwiftSystem system) => From(system.Accept(id)));

api.MapPost("/requests/{id}/decline", (string id, SwiftSystem system) => From(system.Decline(id)));

api.MapPost("/bookings", (CreateBooking input, SwiftSystem system) => From(system.Book(input)));

api.MapPost("/open-requests", (OpenLaneInput input, SwiftSystem system) => From(system.OpenLaneRequest(input)));

api.MapGet("/drivers/{driverId}/open-requests", (string driverId, SwiftSystem system) => system.OpenRequestsForDriver(driverId));

api.MapPost("/open-requests/{id}/claim", (string id, ClaimOpenRequest input, SwiftSystem system) => From(system.ClaimOpenRequest(id, input)));

api.MapPost("/open-requests/{id}/pass", (string id, PassOpenRequest input, SwiftSystem system) => From(system.PassOpenRequest(id, input.DriverId)));

api.MapGet("/bookings", (string passengerName, SwiftSystem system) => system.BookingsFor(passengerName));

api.MapGet("/departures/{id}/bookings", (string id, SwiftSystem system) => system.BookingsForDeparture(id));

api.MapPost("/bookings/{id}/cancel", (string id, SwiftSystem system) => From(system.CancelBooking(id)));

api.MapPost("/bookings/{id}/points", (string id, UpdateBookingPoints input, SwiftSystem system) =>
    From(system.UpdatePoints(id, input)));

api.MapPost("/departures/{id}/location", (string id, PublishLocation input, SwiftSystem system) =>
    From(system.PublishLocation(id, input)));

api.MapGet("/departures/{id}/location", (string id, SwiftSystem system) => From(system.GetLocation(id)));

api.MapGet("/bookings/{id}/location", (string id, SwiftSystem system) => From(system.GetBookingLocation(id)));

app.Run();

static IResult From<T>(Outcome<T> outcome) =>
    outcome.IsOk
        ? Results.Ok(outcome.Value)
        : Results.Json(outcome.Error, statusCode: outcome.Error!.Code == "not_found" ? StatusCodes.Status404NotFound : StatusCodes.Status400BadRequest);
