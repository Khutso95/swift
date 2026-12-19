namespace Swift.Core.Domain;

public enum RideMode
{
    Shared,
    Private,
}

public enum VehicleType
{
    Sedan,
    Suv,
    Minibus,
    Luxury,
}

public enum DepartureStatus
{
    Scheduled,
    Cancelled,
}

public enum BookingStatus
{
    Confirmed,
    Cancelled,
}

public enum RequestStatus
{
    Pending,
    Accepted,
    Declined,
}

public enum TripStatus
{
    Confirmed,
    Enroute,
    Completed,
    Cancelled,
}

public static class Vehicles
{
    public static int Capacity(VehicleType type) => type switch
    {
        VehicleType.Sedan => 3,
        VehicleType.Suv => 4,
        VehicleType.Minibus => 10,
        VehicleType.Luxury => 3,
        _ => 0,
    };

    public static string DefaultName(VehicleType type) => type switch
    {
        VehicleType.Sedan => "Toyota Corolla Cross",
        VehicleType.Suv => "Hyundai Staria",
        VehicleType.Minibus => "Toyota Quantum",
        VehicleType.Luxury => "Mercedes E-Class",
        _ => "Vehicle",
    };

    public static bool AllowedForPost(RideMode mode, VehicleType type) =>
        mode == RideMode.Shared
            ? type is VehicleType.Minibus or VehicleType.Suv
            : true;
}

public static class TripMath
{
    public static int RoadKm(double lat1, double lng1, double lat2, double lng2)
    {
        var dLat = ToRad(lat2 - lat1);
        var dLng = ToRad(lng2 - lng1);
        var a = Math.Sin(dLat / 2) * Math.Sin(dLat / 2)
            + Math.Cos(ToRad(lat1)) * Math.Cos(ToRad(lat2)) * Math.Sin(dLng / 2) * Math.Sin(dLng / 2);
        var straight = 2 * 6371 * Math.Asin(Math.Min(1, Math.Sqrt(a)));
        return Math.Max(40, (int)Math.Round(straight * 1.12, MidpointRounding.AwayFromZero));
    }

    public static int DurationMinutes(int km)
    {
        var driving = km / 95d * 60d;
        var stops = km / 450 * 25;
        return (int)Math.Round(driving + stops, MidpointRounding.AwayFromZero);
    }

    public static decimal Quote(int km, RideMode mode, VehicleType type)
    {
        var rate = mode == RideMode.Shared
            ? type == VehicleType.Suv ? 1.28m : 0.88m
            : type switch
            {
                VehicleType.Sedan => 3.2m,
                VehicleType.Suv => 4.15m,
                VehicleType.Luxury => 6.5m,
                _ => 5.05m,
            };
        var rounded = Math.Round(km * rate / 10m, MidpointRounding.AwayFromZero) * 10m;
        var minimum = mode == RideMode.Shared ? 180m : 450m;
        return Math.Max(minimum, rounded);
    }

    public static decimal Total(decimal price, RideMode mode, int seats) =>
        mode == RideMode.Shared ? price * seats : price;

    public static string Stops(int km)
    {
        if (km < 350) return "Direct, with a fuel stop only if the driver needs it.";
        if (km < 800) return "One comfort stop. A stretch, then back on the road.";
        if (km < 1200) return "Two comfort stops. Plan to eat at one of them.";
        return "Two or three stops. This is a full-day crossing, not a commute.";
    }

    public static TripStatus Display(BookingStatus status, DateOnly tripDate, DateOnly today)
    {
        if (status == BookingStatus.Cancelled) return TripStatus.Cancelled;
        if (tripDate < today) return TripStatus.Completed;
        if (tripDate == today) return TripStatus.Enroute;
        return TripStatus.Confirmed;
    }

    /// <summary>0 at origin city, 1 at destination — projection onto the corridor chord.</summary>
    public static double ProgressAlongRoute(
        double fromLat,
        double fromLng,
        double toLat,
        double toLng,
        double lat,
        double lng)
    {
        var abLat = toLat - fromLat;
        var abLng = toLng - fromLng;
        var ab2 = abLat * abLat + abLng * abLng;
        if (ab2 < 1e-12) return 0;
        var t = ((lat - fromLat) * abLat + (lng - fromLng) * abLng) / ab2;
        return Math.Clamp(t, 0, 1);
    }

    private static double ToRad(double degrees) => degrees * Math.PI / 180d;
}
