using Microsoft.EntityFrameworkCore;

namespace Swift.System.Data;

public sealed class DriverAccount
{
    public string Id { get; set; } = "";
    public string Name { get; set; } = "";
    public string Phone { get; set; } = "";
    public double Rating { get; set; } = 4.9;
    public int Trips { get; set; }
    public string Plate { get; set; } = "";
}

public sealed class Departure
{
    public string Id { get; set; } = "";
    public string DriverId { get; set; } = "";
    public string FromId { get; set; } = "";
    public string ToId { get; set; } = "";
    public string Date { get; set; } = "";
    public int DepartMinutes { get; set; }
    public string Mode { get; set; } = "shared";
    public string VehicleType { get; set; } = "minibus";
    public string VehicleName { get; set; } = "";
    public string Plate { get; set; } = "";
    public int SeatsTotal { get; set; }
    public int Price { get; set; }
    public string Pickup { get; set; } = "";
    public string Dropoff { get; set; } = "";
    public string Note { get; set; } = "";
    public string Status { get; set; } = "scheduled";
    public long CreatedAt { get; set; }
}

public sealed class SeatRequest
{
    public string Id { get; set; } = "";
    public string DepartureId { get; set; } = "";
    public string PassengerName { get; set; } = "";
    public string Phone { get; set; } = "";
    public int Seats { get; set; } = 1;
    public string Status { get; set; } = "pending";
    public string? BookingId { get; set; }
    public string? Pickup { get; set; }
    public string? Dropoff { get; set; }
    public double? PickupLat { get; set; }
    public double? PickupLng { get; set; }
    public double? DropoffLat { get; set; }
    public double? DropoffLng { get; set; }
}

public sealed class Booking
{
    public string Id { get; set; } = "";
    public string DepartureId { get; set; } = "";
    public string PassengerName { get; set; } = "";
    public string Phone { get; set; } = "";
    public int Seats { get; set; } = 1;
    public string Pickup { get; set; } = "";
    public string Dropoff { get; set; } = "";
    public double? PickupLat { get; set; }
    public double? PickupLng { get; set; }
    public double? DropoffLat { get; set; }
    public double? DropoffLng { get; set; }
    public int Total { get; set; }
    public string Payment { get; set; } = "Cash";
    public string Status { get; set; } = "confirmed";
}

public sealed class TripPing
{
    public string DepartureId { get; set; } = "";
    public double Latitude { get; set; }
    public double Longitude { get; set; }
    public double? Heading { get; set; }
    public double? SpeedKph { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
}

public sealed class SwiftDb(DbContextOptions<SwiftDb> options) : DbContext(options)
{
    public DbSet<DriverAccount> Drivers => Set<DriverAccount>();
    public DbSet<Departure> Departures => Set<Departure>();
    public DbSet<SeatRequest> Requests => Set<SeatRequest>();
    public DbSet<Booking> Bookings => Set<Booking>();
    public DbSet<TripPing> Pings => Set<TripPing>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<DriverAccount>().HasKey(row => row.Id);
        modelBuilder.Entity<Departure>().HasKey(row => row.Id);
        modelBuilder.Entity<SeatRequest>().HasKey(row => row.Id);
        modelBuilder.Entity<Booking>().HasKey(row => row.Id);
        modelBuilder.Entity<TripPing>().HasKey(row => row.DepartureId);
    }
}
