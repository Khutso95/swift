using Microsoft.EntityFrameworkCore;

namespace Swift.System.Data;

public sealed class ApiException(int status, string code, string message) : Exception(message)
{
    public int Status { get; } = status;
    public string Code { get; } = code;
}

public sealed class PostDepartureInput
{
    public string? DriverId { get; set; }
    public string? DriverName { get; set; }
    public string? DriverPhone { get; set; }
    public string? FromId { get; set; }
    public string? ToId { get; set; }
    public string? Date { get; set; }
    public int DepartMinutes { get; set; }
    public string? Mode { get; set; }
    public string? VehicleType { get; set; }
    public string? VehicleName { get; set; }
    public int SeatsTotal { get; set; }
    public int? Price { get; set; }
    public string? Pickup { get; set; }
    public string? Dropoff { get; set; }
    public string? Note { get; set; }
}

public sealed class SeatInput
{
    public string? DepartureId { get; set; }
    public string? PassengerName { get; set; }
    public string? Phone { get; set; }
    public int Seats { get; set; } = 1;
    public string? Pickup { get; set; }
    public string? Dropoff { get; set; }
    public double? PickupLat { get; set; }
    public double? PickupLng { get; set; }
    public double? DropoffLat { get; set; }
    public double? DropoffLng { get; set; }
    public string? Payment { get; set; }
}

public sealed class PointsInput
{
    public string? Pickup { get; set; }
    public string? Dropoff { get; set; }
    public double? PickupLat { get; set; }
    public double? PickupLng { get; set; }
    public double? DropoffLat { get; set; }
    public double? DropoffLng { get; set; }
}

public sealed class LocationInput
{
    public double Latitude { get; set; }
    public double Longitude { get; set; }
    public double? Heading { get; set; }
    public double? SpeedKph { get; set; }
}

public sealed class SwiftStore(IDbContextFactory<SwiftDb> factory)
{
    private readonly Lock _gate = new();

    public IReadOnlyList<object> Corridors()
    {
        return Cities.Corridors.Select(row =>
        {
            var from = Cities.Find(row.FromId)!;
            var to = Cities.Find(row.ToId)!;
            return (object)new
            {
                fromId = from.Id,
                fromName = from.Name,
                fromProvince = from.Province,
                toId = to.Id,
                toName = to.Name,
                toProvince = to.Province,
                km = Cities.RoadKm(from, to),
                blurb = row.Blurb,
            };
        }).ToArray();
    }

    public object PostDeparture(PostDepartureInput input)
    {
        lock (_gate)
        {
            using var db = factory.CreateDbContext();
            var driverId = Required(input.DriverId, "driver");
            var from = RequireCity(input.FromId);
            var to = RequireCity(input.ToId);
            if (from.Id == to.Id) throw new ApiException(400, "route", "Pick two different cities.");
            var date = Required(input.Date, "date");
            var mode = input.Mode is "private" or "shared" ? input.Mode : "shared";
            var vehicle = input.VehicleType is "sedan" or "suv" or "minibus" or "luxury" ? input.VehicleType : "minibus";
            var capacity = Cities.Capacity(vehicle);
            var seats = input.SeatsTotal <= 0 ? capacity : input.SeatsTotal;
            if (seats > capacity) throw new ApiException(400, "seats", $"A {vehicle} holds {capacity} seats.");

            var driver = db.Drivers.Find(driverId);
            if (driver is null)
            {
                driver = new DriverAccount
                {
                    Id = driverId,
                    Name = Clean(input.DriverName) ?? "Driver",
                    Phone = Clean(input.DriverPhone) ?? "",
                    Rating = 4.9,
                    Trips = 0,
                    Plate = PlateFor(driverId),
                };
                db.Drivers.Add(driver);
            }
            else
            {
                if (Clean(input.DriverName) is { } name) driver.Name = name;
                if (Clean(input.DriverPhone) is { } phone) driver.Phone = phone;
            }

            var km = Cities.RoadKm(from, to);
            var departure = new Departure
            {
                Id = NewId("dep"),
                DriverId = driver.Id,
                FromId = from.Id,
                ToId = to.Id,
                Date = date,
                DepartMinutes = Math.Clamp(input.DepartMinutes, 0, 24 * 60 - 1),
                Mode = mode,
                VehicleType = vehicle,
                VehicleName = Clean(input.VehicleName) ?? Cities.DefaultVehicleName(vehicle),
                Plate = driver.Plate,
                SeatsTotal = seats,
                Price = input.Price is > 0 ? input.Price.Value : Cities.Quote(km, mode, vehicle),
                Pickup = Clean(input.Pickup) ?? from.Points[0],
                Dropoff = Clean(input.Dropoff) ?? to.Points[0],
                Note = Clean(input.Note) ?? "",
                Status = "scheduled",
                CreatedAt = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds(),
            };
            db.Departures.Add(departure);
            db.SaveChanges();
            return ToDeparture(db, departure);
        }
    }

    public IReadOnlyList<object> Search(string? fromId, string? toId, string? date, string? mode, int? seats)
    {
        lock (_gate)
        {
            using var db = factory.CreateDbContext();
            var rows = db.Departures.Where(row => row.Status == "scheduled");
            if (!string.IsNullOrWhiteSpace(fromId)) rows = rows.Where(row => row.FromId == fromId);
            if (!string.IsNullOrWhiteSpace(toId)) rows = rows.Where(row => row.ToId == toId);
            if (!string.IsNullOrWhiteSpace(date)) rows = rows.Where(row => row.Date == date);
            if (mode is "shared" or "private") rows = rows.Where(row => row.Mode == mode);
            var needed = seats.GetValueOrDefault();
            return rows
                .OrderBy(row => row.DepartMinutes)
                .AsEnumerable()
                .Where(row => needed <= 0 || SeatsRemaining(db, row) >= needed)
                .Select(row => (object)ToDeparture(db, row))
                .ToArray();
        }
    }

    public object GetDeparture(string id)
    {
        lock (_gate)
        {
            using var db = factory.CreateDbContext();
            return ToDeparture(db, RequireDeparture(db, id));
        }
    }

    public IReadOnlyList<object> DriverDepartures(string driverId)
    {
        lock (_gate)
        {
            using var db = factory.CreateDbContext();
            return db.Departures
                .Where(row => row.DriverId == driverId)
                .OrderBy(row => row.Date)
                .ThenBy(row => row.DepartMinutes)
                .AsEnumerable()
                .Select(row => (object)ToDeparture(db, row))
                .ToArray();
        }
    }

    public int Earnings(string driverId)
    {
        lock (_gate)
        {
            using var db = factory.CreateDbContext();
            var ids = db.Departures.Where(row => row.DriverId == driverId).Select(row => row.Id);
            return db.Bookings.Where(row => row.Status == "confirmed" && ids.Contains(row.DepartureId)).Sum(row => (int?)row.Total) ?? 0;
        }
    }

    public object CancelDeparture(string id)
    {
        lock (_gate)
        {
            using var db = factory.CreateDbContext();
            var departure = RequireDeparture(db, id);
            departure.Status = "cancelled";
            foreach (var request in db.Requests.Where(row => row.DepartureId == id && row.Status == "pending"))
                request.Status = "declined";
            foreach (var booking in db.Bookings.Where(row => row.DepartureId == id && row.Status == "confirmed"))
                booking.Status = "cancelled";
            db.SaveChanges();
            return ToDeparture(db, departure);
        }
    }

    public object CreateRequest(SeatInput input)
    {
        lock (_gate)
        {
            using var db = factory.CreateDbContext();
            var departure = RequireOpenDeparture(db, Required(input.DepartureId, "departure"));
            var seats = Math.Max(1, input.Seats);
            EnsureSeats(db, departure, seats);
            var request = new SeatRequest
            {
                Id = NewId("req"),
                DepartureId = departure.Id,
                PassengerName = Required(input.PassengerName, "passenger name"),
                Phone = Required(input.Phone, "phone"),
                Seats = seats,
                Status = "pending",
                Pickup = Clean(input.Pickup),
                Dropoff = Clean(input.Dropoff),
                PickupLat = input.PickupLat,
                PickupLng = input.PickupLng,
                DropoffLat = input.DropoffLat,
                DropoffLng = input.DropoffLng,
            };
            db.Requests.Add(request);
            db.SaveChanges();
            return ToRequest(db, request);
        }
    }

    public IReadOnlyList<object> PendingForDriver(string driverId)
    {
        lock (_gate)
        {
            using var db = factory.CreateDbContext();
            var ids = db.Departures.Where(row => row.DriverId == driverId && row.Status == "scheduled").Select(row => row.Id);
            return db.Requests
                .Where(row => row.Status == "pending" && ids.Contains(row.DepartureId))
                .AsEnumerable()
                .Select(row => (object)ToRequest(db, row))
                .ToArray();
        }
    }

    public IReadOnlyList<object> RequestsForDeparture(string departureId)
    {
        lock (_gate)
        {
            using var db = factory.CreateDbContext();
            RequireDeparture(db, departureId);
            return db.Requests
                .Where(row => row.DepartureId == departureId)
                .AsEnumerable()
                .Select(row => (object)ToRequest(db, row))
                .ToArray();
        }
    }

    public object Accept(string id)
    {
        lock (_gate)
        {
            using var db = factory.CreateDbContext();
            var request = db.Requests.Find(id) ?? throw new ApiException(404, "not_found", "That seat request is gone.");
            if (request.Status != "pending") throw new ApiException(409, "status", "That request is no longer pending.");
            var departure = RequireOpenDeparture(db, request.DepartureId);
            EnsureSeats(db, departure, request.Seats);
            var booking = AddBooking(db, departure, request.PassengerName, request.Phone, request.Seats, request.Pickup, request.Dropoff, request.PickupLat, request.PickupLng, request.DropoffLat, request.DropoffLng, "Cash");
            request.Status = "accepted";
            request.BookingId = booking.Id;
            db.SaveChanges();
            return ToRequest(db, request);
        }
    }

    public object Decline(string id)
    {
        lock (_gate)
        {
            using var db = factory.CreateDbContext();
            var request = db.Requests.Find(id) ?? throw new ApiException(404, "not_found", "That seat request is gone.");
            if (request.Status != "pending") throw new ApiException(409, "status", "That request is no longer pending.");
            request.Status = "declined";
            db.SaveChanges();
            return ToRequest(db, request);
        }
    }

    public object CreateBooking(SeatInput input)
    {
        lock (_gate)
        {
            using var db = factory.CreateDbContext();
            var departure = RequireOpenDeparture(db, Required(input.DepartureId, "departure"));
            var seats = Math.Max(1, input.Seats);
            EnsureSeats(db, departure, seats);
            var name = Required(input.PassengerName, "passenger name");
            var phone = Required(input.Phone, "phone");
            var booking = AddBooking(db, departure, name, phone, seats, Clean(input.Pickup), Clean(input.Dropoff), input.PickupLat, input.PickupLng, input.DropoffLat, input.DropoffLng, Clean(input.Payment) ?? "Cash");
            db.Requests.Add(new SeatRequest
            {
                Id = NewId("req"),
                DepartureId = departure.Id,
                PassengerName = name,
                Phone = phone,
                Seats = seats,
                Status = "accepted",
                BookingId = booking.Id,
                Pickup = booking.Pickup,
                Dropoff = booking.Dropoff,
                PickupLat = booking.PickupLat,
                PickupLng = booking.PickupLng,
                DropoffLat = booking.DropoffLat,
                DropoffLng = booking.DropoffLng,
            });
            db.SaveChanges();
            return ToBooking(db, booking, departure);
        }
    }

    public IReadOnlyList<object> ListBookings(string? phone)
    {
        lock (_gate)
        {
            using var db = factory.CreateDbContext();
            var needle = Digits(phone);
            return db.Bookings
                .AsEnumerable()
                .Where(row => string.IsNullOrEmpty(needle) || Digits(row.Phone) == needle)
                .Select(row => (object)ToBooking(db, row, RequireDeparture(db, row.DepartureId)))
                .ToArray();
        }
    }

    public IReadOnlyList<object> BookingsForDeparture(string departureId)
    {
        lock (_gate)
        {
            using var db = factory.CreateDbContext();
            var departure = RequireDeparture(db, departureId);
            return db.Bookings
                .Where(row => row.DepartureId == departureId)
                .AsEnumerable()
                .Select(row => (object)ToBooking(db, row, departure))
                .ToArray();
        }
    }

    public object UpdatePoints(string id, PointsInput input)
    {
        lock (_gate)
        {
            using var db = factory.CreateDbContext();
            var booking = db.Bookings.Find(id) ?? throw new ApiException(404, "not_found", "That booking is gone.");
            if (Clean(input.Pickup) is { } pickup) booking.Pickup = pickup;
            if (Clean(input.Dropoff) is { } dropoff) booking.Dropoff = dropoff;
            booking.PickupLat = input.PickupLat ?? booking.PickupLat;
            booking.PickupLng = input.PickupLng ?? booking.PickupLng;
            booking.DropoffLat = input.DropoffLat ?? booking.DropoffLat;
            booking.DropoffLng = input.DropoffLng ?? booking.DropoffLng;
            var request = db.Requests.FirstOrDefault(row => row.BookingId == booking.Id);
            if (request is not null)
            {
                request.Pickup = booking.Pickup;
                request.Dropoff = booking.Dropoff;
                request.PickupLat = booking.PickupLat;
                request.PickupLng = booking.PickupLng;
                request.DropoffLat = booking.DropoffLat;
                request.DropoffLng = booking.DropoffLng;
            }
            db.SaveChanges();
            return ToBooking(db, booking, RequireDeparture(db, booking.DepartureId));
        }
    }

    public object CancelBooking(string id)
    {
        lock (_gate)
        {
            using var db = factory.CreateDbContext();
            var booking = db.Bookings.Find(id) ?? throw new ApiException(404, "not_found", "That booking is gone.");
            booking.Status = "cancelled";
            var request = db.Requests.FirstOrDefault(row => row.BookingId == booking.Id);
            if (request is not null) request.Status = "declined";
            db.SaveChanges();
            return ToBooking(db, booking, RequireDeparture(db, booking.DepartureId));
        }
    }

    public object PublishLocation(string departureId, LocationInput input)
    {
        lock (_gate)
        {
            using var db = factory.CreateDbContext();
            var departure = RequireDeparture(db, departureId);
            if (departure.Status != "scheduled") throw new ApiException(409, "status", "That departure is not on the road.");
            var ping = db.Pings.Find(departureId);
            if (ping is null)
            {
                ping = new TripPing { DepartureId = departureId };
                db.Pings.Add(ping);
            }
            ping.Latitude = input.Latitude;
            ping.Longitude = input.Longitude;
            ping.Heading = input.Heading;
            ping.SpeedKph = input.SpeedKph;
            ping.UpdatedAt = DateTimeOffset.UtcNow;
            db.SaveChanges();
            return ToLocation(db, departure);
        }
    }

    public object LocationForDeparture(string departureId)
    {
        lock (_gate)
        {
            using var db = factory.CreateDbContext();
            return ToLocation(db, RequireDeparture(db, departureId));
        }
    }

    public object LocationForBooking(string bookingId)
    {
        lock (_gate)
        {
            using var db = factory.CreateDbContext();
            var booking = db.Bookings.Find(bookingId) ?? throw new ApiException(404, "not_found", "That booking is gone.");
            return ToLocation(db, RequireDeparture(db, booking.DepartureId));
        }
    }

    private static Booking AddBooking(
        SwiftDb db,
        Departure departure,
        string name,
        string phone,
        int seats,
        string? pickup,
        string? dropoff,
        double? pickupLat,
        double? pickupLng,
        double? dropoffLat,
        double? dropoffLng,
        string payment)
    {
        var total = departure.Mode == "shared" ? departure.Price * seats : departure.Price;
        var booking = new Booking
        {
            Id = NewId("bkg"),
            DepartureId = departure.Id,
            PassengerName = name,
            Phone = phone,
            Seats = seats,
            Pickup = pickup ?? departure.Pickup,
            Dropoff = dropoff ?? departure.Dropoff,
            PickupLat = pickupLat,
            PickupLng = pickupLng,
            DropoffLat = dropoffLat,
            DropoffLng = dropoffLng,
            Total = total,
            Payment = payment,
            Status = "confirmed",
        };
        db.Bookings.Add(booking);
        var driver = db.Drivers.Find(departure.DriverId);
        if (driver is not null) driver.Trips += 1;
        return booking;
    }

    private static void EnsureSeats(SwiftDb db, Departure departure, int seats)
    {
        var left = SeatsRemaining(db, departure);
        if (seats > left) throw new ApiException(409, "seats", left <= 0 ? "This departure is full." : $"Only {left} seats left.");
    }

    private static int SeatsRemaining(SwiftDb db, Departure departure)
    {
        var held = db.Bookings.Where(row => row.DepartureId == departure.Id && row.Status == "confirmed").Sum(row => (int?)row.Seats) ?? 0;
        if (departure.Mode == "private" && held > 0) return 0;
        return Math.Max(0, departure.SeatsTotal - held);
    }

    private static object ToDeparture(SwiftDb db, Departure departure)
    {
        var from = RequireCity(departure.FromId);
        var to = RequireCity(departure.ToId);
        var driver = db.Drivers.Find(departure.DriverId);
        var km = Cities.RoadKm(from, to);
        var left = SeatsRemaining(db, departure);
        return new
        {
            id = departure.Id,
            driverId = departure.DriverId,
            driverName = driver?.Name ?? "Driver",
            driverRating = driver?.Rating ?? 4.9,
            driverTrips = driver?.Trips ?? 0,
            driverPhone = driver?.Phone ?? "",
            fromId = from.Id,
            fromName = from.Name,
            fromProvince = from.Province,
            toId = to.Id,
            toName = to.Name,
            toProvince = to.Province,
            date = departure.Date,
            departMinutes = departure.DepartMinutes,
            arriveMinutes = departure.DepartMinutes + Cities.DurationMinutes(km),
            km,
            mode = departure.Mode,
            vehicleType = departure.VehicleType,
            vehicleName = departure.VehicleName,
            plate = departure.Plate,
            price = departure.Price,
            seatsTotal = departure.SeatsTotal,
            seatsLeft = left,
            pickup = departure.Pickup,
            dropoff = departure.Dropoff,
            pickupOptions = Options(from.Points, departure.Pickup),
            dropoffOptions = Options(to.Points, departure.Dropoff),
            note = departure.Note,
            stops = Cities.Stops(km),
            status = departure.Status,
        };
    }

    private static object ToRequest(SwiftDb db, SeatRequest request)
    {
        var departure = RequireDeparture(db, request.DepartureId);
        var from = RequireCity(departure.FromId);
        var to = RequireCity(departure.ToId);
        return new
        {
            id = request.Id,
            departureId = request.DepartureId,
            passengerName = request.PassengerName,
            phone = request.Phone,
            seats = request.Seats,
            status = request.Status,
            bookingId = request.BookingId,
            pickup = request.Pickup,
            dropoff = request.Dropoff,
            pickupLat = request.PickupLat,
            pickupLng = request.PickupLng,
            dropoffLat = request.DropoffLat,
            dropoffLng = request.DropoffLng,
            fromName = from.Name,
            toName = to.Name,
            date = departure.Date,
            departMinutes = departure.DepartMinutes,
        };
    }

    private object ToBooking(SwiftDb db, Booking booking, Departure departure)
    {
        var from = RequireCity(departure.FromId);
        var to = RequireCity(departure.ToId);
        var driver = db.Drivers.Find(departure.DriverId);
        var km = Cities.RoadKm(from, to);
        var ping = db.Pings.Find(departure.Id);
        var live = ping is not null && DateTimeOffset.UtcNow - ping.UpdatedAt < TimeSpan.FromSeconds(90);
        var progress = Progress(from, to, km, ping);
        var tripStatus = booking.Status == "cancelled" || departure.Status == "cancelled"
            ? "cancelled"
            : progress >= 0.98 ? "completed"
            : live ? "enroute"
            : "confirmed";
        return new
        {
            id = booking.Id,
            departureId = booking.DepartureId,
            passengerName = booking.PassengerName,
            phone = booking.Phone,
            seats = booking.Seats,
            pickup = booking.Pickup,
            dropoff = booking.Dropoff,
            pickupLat = booking.PickupLat,
            pickupLng = booking.PickupLng,
            dropoffLat = booking.DropoffLat,
            dropoffLng = booking.DropoffLng,
            total = booking.Total,
            payment = booking.Payment,
            status = booking.Status,
            tripStatus,
            date = departure.Date,
            departMinutes = departure.DepartMinutes,
            arriveMinutes = departure.DepartMinutes + Cities.DurationMinutes(km),
            fromId = from.Id,
            fromName = from.Name,
            toId = to.Id,
            toName = to.Name,
            km,
            mode = departure.Mode,
            vehicleType = departure.VehicleType,
            driverName = driver?.Name ?? "Driver",
            driverRating = driver?.Rating ?? 4.9,
            driverTrips = driver?.Trips ?? 0,
            driverPhone = driver?.Phone ?? "",
            vehicleName = departure.VehicleName,
            plate = departure.Plate,
        };
    }

    private static object ToLocation(SwiftDb db, Departure departure)
    {
        var from = RequireCity(departure.FromId);
        var to = RequireCity(departure.ToId);
        var km = Cities.RoadKm(from, to);
        var ping = db.Pings.Find(departure.Id);
        var live = ping is not null && DateTimeOffset.UtcNow - ping.UpdatedAt < TimeSpan.FromSeconds(90);
        var progress = Progress(from, to, km, ping);
        return new
        {
            departureId = departure.Id,
            latitude = ping?.Latitude ?? from.Lat,
            longitude = ping?.Longitude ?? from.Lng,
            updatedAt = (ping?.UpdatedAt ?? DateTimeOffset.FromUnixTimeMilliseconds(departure.CreatedAt)).ToString("O"),
            progress,
            live,
            heading = ping?.Heading,
            speedKph = ping?.SpeedKph,
        };
    }

    private static double Progress(City from, City to, int km, TripPing? ping)
    {
        if (ping is null || km <= 0) return 0;
        var travelled = Cities.HaversineKm(from.Lat, from.Lng, ping.Latitude, ping.Longitude);
        return Math.Clamp(travelled / km, 0, 1);
    }

    private static string[] Options(string[] points, string chosen)
    {
        if (points.Contains(chosen)) return points;
        return [chosen, .. points];
    }

    private static Departure RequireOpenDeparture(SwiftDb db, string id)
    {
        var departure = RequireDeparture(db, id);
        if (departure.Status != "scheduled") throw new ApiException(409, "status", "That departure is not open.");
        return departure;
    }

    private static Departure RequireDeparture(SwiftDb db, string id) =>
        db.Departures.Find(id) ?? throw new ApiException(404, "not_found", "That departure is gone.");

    private static City RequireCity(string? id) =>
        Cities.Find(id) ?? throw new ApiException(400, "city", "Choose a city Swift already knows.");

    private static string Required(string? value, string label)
    {
        var cleaned = Clean(value);
        return cleaned ?? throw new ApiException(400, "missing", $"Add a {label}.");
    }

    private static string? Clean(string? value)
    {
        var trimmed = value?.Trim();
        return string.IsNullOrEmpty(trimmed) ? null : trimmed;
    }

    private static string Digits(string? value) => new((value ?? "").Where(char.IsDigit).ToArray());

    private static string PlateFor(string driverId)
    {
        var salt = Math.Abs(driverId.GetHashCode() % 90) + 10;
        return $"GP {salt} SW GP";
    }

    private static string NewId(string prefix) => $"{prefix}-{Guid.NewGuid().ToString("N")[..8]}";
}
