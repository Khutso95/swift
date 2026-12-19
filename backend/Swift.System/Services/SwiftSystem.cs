using Swift.Core.Domain;

namespace Swift.Core.Services;

public sealed record Failure(string Code, string Message);

public sealed class Outcome<T>
{
    private Outcome(T? value, Failure? error)
    {
        Value = value;
        Error = error;
    }

    public T? Value { get; }
    public Failure? Error { get; }
    public bool IsOk => Error is null;

    public static Outcome<T> Ok(T value) => new(value, null);
    public static Outcome<T> Fail(string code, string message) => new(default, new Failure(code, message));
}

public sealed record DepartureView(
    string Id,
    string DriverId,
    string DriverName,
    decimal DriverRating,
    int DriverTrips,
    string DriverPhone,
    string FromId,
    string FromName,
    string FromProvince,
    string ToId,
    string ToName,
    string ToProvince,
    DateOnly Date,
    int DepartMinutes,
    int ArriveMinutes,
    int Km,
    RideMode Mode,
    VehicleType VehicleType,
    string VehicleName,
    string Plate,
    decimal Price,
    int SeatsTotal,
    int SeatsLeft,
    string Pickup,
    string Dropoff,
    IReadOnlyList<string> PickupOptions,
    IReadOnlyList<string> DropoffOptions,
    string Note,
    string Stops,
    DepartureStatus Status);

public sealed record BookingView(
    string Id,
    string DepartureId,
    string PassengerName,
    string Phone,
    int Seats,
    string Pickup,
    string Dropoff,
    double? PickupLat,
    double? PickupLng,
    double? DropoffLat,
    double? DropoffLng,
    decimal Total,
    string Payment,
    BookingStatus Status,
    TripStatus TripStatus,
    DateOnly Date,
    int DepartMinutes,
    int ArriveMinutes,
    string FromId,
    string FromName,
    string ToId,
    string ToName,
    int Km,
    RideMode Mode,
    VehicleType VehicleType,
    string DriverName,
    decimal DriverRating,
    int DriverTrips,
    string DriverPhone,
    string VehicleName,
    string Plate,
    string PaymentReference = "",
    string PaymentStatus = "unpaid",
    decimal RefundAmount = 0,
    decimal ServiceFee = 0);

public sealed record RequestView(
    string Id,
    string DepartureId,
    string PassengerName,
    string Phone,
    int Seats,
    RequestStatus Status,
    string? BookingId,
    string? Pickup,
    string? Dropoff,
    double? PickupLat,
    double? PickupLng,
    double? DropoffLat,
    double? DropoffLng,
    string FromName,
    string ToName,
    DateOnly Date,
    int DepartMinutes,
    decimal Fare = 0);

public sealed record PostDeparture(
    string DriverId,
    string FromId,
    string ToId,
    DateOnly Date,
    int DepartMinutes,
    RideMode Mode,
    VehicleType VehicleType,
    string? VehicleName,
    int SeatsTotal,
    decimal? Price,
    string? Pickup,
    string? Dropoff,
    string? Note,
    string? DriverName = null,
    string? DriverPhone = null);

public sealed record CreateBooking(
    string DepartureId,
    string PassengerName,
    string Phone,
    int Seats,
    string? Pickup,
    string? Dropoff,
    string? Payment,
    double? PickupLat = null,
    double? PickupLng = null,
    double? DropoffLat = null,
    double? DropoffLng = null);

public sealed record UpdateBookingPoints(
    string? Pickup,
    string? Dropoff,
    double? PickupLat,
    double? PickupLng,
    double? DropoffLat,
    double? DropoffLng);

public sealed record AskForSeats(
    string DepartureId,
    string PassengerName,
    string Phone,
    int Seats);

public sealed record OpenLaneInput(
    string FromId,
    string ToId,
    DateOnly Date,
    RideMode Mode,
    int Seats,
    string PassengerName,
    string Phone,
    string? Pickup,
    string? Dropoff,
    string? Payment,
    double? PickupLat = null,
    double? PickupLng = null,
    double? DropoffLat = null,
    double? DropoffLng = null);

public sealed record ClaimOpenRequest(
    string DriverId,
    int DepartMinutes,
    string? DriverName = null,
    string? DriverPhone = null);

public sealed record PassOpenRequest(string DriverId);

public sealed record OpenRequestView(
    string Id,
    string FromId,
    string FromName,
    string FromProvince,
    string ToId,
    string ToName,
    string ToProvince,
    DateOnly Date,
    RideMode Mode,
    int Seats,
    string PassengerName,
    string Phone,
    string Pickup,
    string Dropoff,
    double? PickupLat,
    double? PickupLng,
    double? DropoffLat,
    double? DropoffLng,
    decimal Total,
    int Km);

public sealed record PublishLocation(
    double Latitude,
    double Longitude,
    double? Heading,
    double? SpeedKph);

public sealed record LocationView(
    string DepartureId,
    double Latitude,
    double Longitude,
    DateTimeOffset UpdatedAt,
    double Progress,
    bool Live,
    double? Heading,
    double? SpeedKph);

public sealed class SwiftSystem
{
    private static readonly TimeSpan LiveTtl = TimeSpan.FromSeconds(90);

    private readonly Func<DateTime> _clock;
    private readonly Lock _gate = new();
    private readonly Dictionary<string, Driver> _drivers = People.Drivers.ToDictionary(driver => driver.Id);
    private readonly List<Departure> _departures = [];
    private readonly List<Booking> _bookings = [];
    private readonly List<SeatRequest> _requests = [];
    private readonly List<OpenLane> _lanes = [];
    private readonly Dictionary<string, LocationFix> _locations = [];

    public SwiftSystem(Func<DateTime>? clock = null)
    {
        _clock = clock ?? (() => DateTime.Now);
        Seed();
    }

    public DateOnly Today => DateOnly.FromDateTime(_clock());

    public IReadOnlyList<City> Cities => CityCatalog.Cities;

    public IReadOnlyList<Driver> Drivers => _drivers.Values.OrderBy(driver => driver.Name).ToArray();

    public Outcome<IReadOnlyList<DepartureView>> Search(string fromId, string toId, DateOnly date, RideMode mode, int seats)
    {
        var route = CheckRoute(fromId, toId);
        if (route.Error is not null) return Outcome<IReadOnlyList<DepartureView>>.Fail(route.Error.Code, route.Error.Message);
        if (seats < 1 || seats > 6) return Outcome<IReadOnlyList<DepartureView>>.Fail("invalid", "Party size is between 1 and 6.");

        var (from, to) = route.Value!;
        lock (_gate)
        {
            var now = _clock();
            // Match the interprovincial corridor (province → province), not only the exact hub
            // city. Address search snaps OR Tambo / Soweto / Ballito to different catalog ids
            // than "Johannesburg" / "Durban", so exact-id search hid real driver posts.
            var views = _departures
                .Where(departure =>
                {
                    if (departure.Status != DepartureStatus.Scheduled
                        || departure.Date != date
                        || departure.Mode != mode
                        || Room(departure) < seats
                        || LeftAlready(departure, now))
                    {
                        return false;
                    }

                    var depFrom = CityCatalog.Find(departure.FromCityId);
                    var depTo = CityCatalog.Find(departure.ToCityId);
                    return depFrom is not null
                        && depTo is not null
                        && depFrom.Province == from.Province
                        && depTo.Province == to.Province;
                })
                .OrderBy(departure => departure.DepartMinutes)
                .Select(ToView)
                .ToArray();
            return Outcome<IReadOnlyList<DepartureView>>.Ok(views);
        }
    }

    public Outcome<DepartureView> GetDeparture(string id)
    {
        lock (_gate)
        {
            var departure = FindDeparture(id);
            return departure is null
                ? Outcome<DepartureView>.Fail("not_found", "That departure is not listed.")
                : Outcome<DepartureView>.Ok(ToView(departure));
        }
    }

    public Outcome<DepartureView> Post(PostDeparture input)
    {
        var route = CheckRoute(input.FromId, input.ToId);
        if (route.Error is not null) return Outcome<DepartureView>.Fail(route.Error.Code, route.Error.Message);
        var driverId = (input.DriverId ?? "").Trim().ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(driverId)) return Outcome<DepartureView>.Fail("invalid", "Driver id is required.");
        if (!Vehicles.AllowedForPost(input.Mode, input.VehicleType))
            return Outcome<DepartureView>.Fail("invalid", "Shared departures use a minibus or an SUV.");
        var capacity = Vehicles.Capacity(input.VehicleType);
        if (input.SeatsTotal < 1 || input.SeatsTotal > capacity)
            return Outcome<DepartureView>.Fail("invalid", $"This vehicle sells between 1 and {capacity} seats.");
        if (input.DepartMinutes is < 0 or > 1439) return Outcome<DepartureView>.Fail("invalid", "Departure time is invalid.");
        if (input.Date < Today) return Outcome<DepartureView>.Fail("invalid", "The departure date has passed.");
        if (input.Date == Today)
        {
            var nowMinutes = _clock().Hour * 60 + _clock().Minute;
            if (input.DepartMinutes <= nowMinutes)
                return Outcome<DepartureView>.Fail("invalid", "Pick a leave time later today, or post for tomorrow.");
        }

        var (from, to) = route.Value!;
        var km = TripMath.RoadKm(from.Latitude, from.Longitude, to.Latitude, to.Longitude);
        var price = input.Price ?? TripMath.Quote(km, input.Mode, input.VehicleType);
        if (price <= 0) return Outcome<DepartureView>.Fail("invalid", "Set a price above zero.");
        var pickup = string.IsNullOrWhiteSpace(input.Pickup) ? from.Points[0] : input.Pickup.Trim();
        var dropoff = string.IsNullOrWhiteSpace(input.Dropoff) ? to.Points[0] : input.Dropoff.Trim();

        lock (_gate)
        {
            EnsureDriver(driverId, input.DriverName, input.DriverPhone, from.Province);
            var driver = _drivers[driverId];
            var departure = new Departure
            {
                Id = NewId("POST"),
                DriverId = driver.Id,
                FromCityId = from.Id,
                ToCityId = to.Id,
                Date = input.Date,
                DepartMinutes = input.DepartMinutes,
                ArriveMinutes = input.DepartMinutes + TripMath.DurationMinutes(km),
                Km = km,
                Mode = input.Mode,
                VehicleType = input.VehicleType,
                VehicleName = string.IsNullOrWhiteSpace(input.VehicleName) ? driver.VehicleName : input.VehicleName.Trim(),
                Plate = driver.Plate,
                SeatsTotal = input.SeatsTotal,
                Price = price,
                Pickup = pickup,
                Dropoff = dropoff,
                Note = input.Note?.Trim() ?? "",
                Status = DepartureStatus.Scheduled,
            };
            _departures.Add(departure);
            return Outcome<DepartureView>.Ok(ToView(departure));
        }
    }

    public Outcome<BookingView> Book(CreateBooking input)
    {
        if (string.IsNullOrWhiteSpace(input.PassengerName) || string.IsNullOrWhiteSpace(input.Phone))
            return Outcome<BookingView>.Fail("invalid", "Name and phone are required.");

        lock (_gate)
        {
            var departure = FindDeparture(input.DepartureId);
            if (departure is null) return Outcome<BookingView>.Fail("not_found", "That departure is not listed.");
            var total = TripMath.Total(departure.Price, departure.Mode, input.Seats);
            var charge = Charge(input.Payment, total);
            if (charge is not null) return Outcome<BookingView>.Fail(charge.Code, charge.Message);
            var failure = HoldSeats(departure, input.Seats, input.Pickup, input.Dropoff, input.PickupLat, input.PickupLng, input.DropoffLat, input.DropoffLng);
            if (failure is not null) return Outcome<BookingView>.Fail(failure.Code, failure.Message);
            var booking = AddBooking(
                departure,
                input.PassengerName.Trim(),
                input.Phone.Trim(),
                input.Seats,
                input.Pickup,
                input.Dropoff,
                input.Payment,
                null,
                input.PickupLat,
                input.PickupLng,
                input.DropoffLat,
                input.DropoffLng,
                "held");
            _requests.Add(new SeatRequest
            {
                Id = NewId("REQ"),
                DepartureId = departure.Id,
                PassengerName = booking.PassengerName,
                Phone = booking.Phone,
                Seats = booking.Seats,
                Status = RequestStatus.Pending,
                BookingId = booking.Id,
            });
            return Outcome<BookingView>.Ok(ToBooking(booking, departure));
        }
    }

    public Outcome<BookingView> OpenLaneRequest(OpenLaneInput input)
    {
        if (string.IsNullOrWhiteSpace(input.PassengerName) || string.IsNullOrWhiteSpace(input.Phone))
            return Outcome<BookingView>.Fail("invalid", "Name and phone are required.");
        if (input.Seats < 1 || input.Seats > 6)
            return Outcome<BookingView>.Fail("invalid", "Party size is between 1 and 6.");
        if (input.Date < Today)
            return Outcome<BookingView>.Fail("invalid", "That travel day has passed.");
        var route = CheckRoute(input.FromId, input.ToId);
        if (route.Error is not null) return Outcome<BookingView>.Fail(route.Error.Code, route.Error.Message);

        var (from, to) = route.Value!;
        var km = TripMath.RoadKm(from.Latitude, from.Longitude, to.Latitude, to.Longitude);
        var vehicle = QuotedVehicle(input.Mode, input.Seats);
        var price = TripMath.Quote(km, input.Mode, vehicle);
        var total = TripMath.Total(price, input.Mode, input.Seats);
        var charge = Charge(input.Payment, total);
        if (charge is not null) return Outcome<BookingView>.Fail(charge.Code, charge.Message);

        var pickup = string.IsNullOrWhiteSpace(input.Pickup) ? from.Points[0] : input.Pickup.Trim();
        var dropoff = string.IsNullOrWhiteSpace(input.Dropoff) ? to.Points[0] : input.Dropoff.Trim();

        lock (_gate)
        {
            var name = input.PassengerName.Trim();
            var already = _lanes.Any(lane =>
                lane.Status == "open"
                && lane.PassengerName.Equals(name, StringComparison.OrdinalIgnoreCase)
                && lane.FromId == from.Id
                && lane.ToId == to.Id
                && lane.Date == input.Date
                && lane.Mode == input.Mode);
            if (already)
                return Outcome<BookingView>.Fail("duplicate", "You are already looking for a driver on this corridor.");

            var lane = new OpenLane
            {
                Id = NewId("SW"),
                FromId = from.Id,
                ToId = to.Id,
                Date = input.Date,
                Mode = input.Mode,
                Seats = input.Seats,
                PassengerName = name,
                Phone = input.Phone.Trim(),
                Pickup = pickup,
                Dropoff = dropoff,
                PickupLat = input.PickupLat,
                PickupLng = input.PickupLng,
                DropoffLat = input.DropoffLat,
                DropoffLng = input.DropoffLng,
                UnitPrice = price,
                Total = total,
                Payment = input.Payment!.Trim(),
                PaymentReference = NewId("PAY"),
                PaymentStatus = "held",
                Status = "open",
            };
            _lanes.Add(lane);
            return Outcome<BookingView>.Ok(ToOpenBooking(lane));
        }
    }

    public IReadOnlyList<OpenRequestView> OpenRequestsForDriver(string driverId)
    {
        lock (_gate)
        {
            var id = (driverId ?? "").Trim().ToLowerInvariant();
            var home = _drivers.TryGetValue(id, out var driver) ? driver.Province : "";
            return _lanes
                .Where(lane => lane.Status == "open" && lane.PaymentStatus == "held" && lane.Date >= Today && !lane.PassedBy.Contains(id))
                .OrderBy(lane =>
                {
                    var from = CityCatalog.Find(lane.FromId);
                    return from is not null && from.Province == home ? 0 : 1;
                })
                .ThenBy(lane => lane.Date)
                .Select(ToOpenRequest)
                .ToArray();
        }
    }

    public Outcome<BookingView> ClaimOpenRequest(string id, ClaimOpenRequest input)
    {
        var driverId = (input.DriverId ?? "").Trim().ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(driverId))
            return Outcome<BookingView>.Fail("invalid", "Driver id is required.");
        if (input.DepartMinutes is < 0 or > 1439)
            return Outcome<BookingView>.Fail("invalid", "Departure time is invalid.");

        lock (_gate)
        {
            var lane = _lanes.FirstOrDefault(item => item.Id == id);
            if (lane is null || lane.Status != "open" || lane.PaymentStatus != "held")
                return Outcome<BookingView>.Fail("not_found", "That passenger is no longer waiting.");
            if (lane.Date < Today)
                return Outcome<BookingView>.Fail("closed", "That travel day has passed.");
            if (lane.Date == Today)
            {
                var nowMinutes = _clock().Hour * 60 + _clock().Minute;
                if (input.DepartMinutes <= nowMinutes)
                    return Outcome<BookingView>.Fail("invalid", "Pick a leave time later today.");
            }

            var from = CityCatalog.Find(lane.FromId)!;
            var to = CityCatalog.Find(lane.ToId)!;
            EnsureDriver(driverId, input.DriverName, input.DriverPhone, from.Province);
            var driver = _drivers[driverId];
            var vehicle = QuotedVehicle(lane.Mode, lane.Seats);
            var departure = new Departure
            {
                Id = NewId("POST"),
                DriverId = driver.Id,
                FromCityId = from.Id,
                ToCityId = to.Id,
                Date = lane.Date,
                DepartMinutes = input.DepartMinutes,
                ArriveMinutes = input.DepartMinutes + TripMath.DurationMinutes(TripMath.RoadKm(from.Latitude, from.Longitude, to.Latitude, to.Longitude)),
                Km = TripMath.RoadKm(from.Latitude, from.Longitude, to.Latitude, to.Longitude),
                Mode = lane.Mode,
                VehicleType = vehicle,
                VehicleName = Vehicles.DefaultName(vehicle),
                Plate = driver.Plate,
                SeatsTotal = Vehicles.Capacity(vehicle),
                Price = lane.UnitPrice,
                Pickup = lane.Pickup,
                Dropoff = lane.Dropoff,
                Note = "Opened from a paid passenger request.",
                Status = DepartureStatus.Scheduled,
            };
            _departures.Add(departure);
            var booking = AddBooking(
                departure,
                lane.PassengerName,
                lane.Phone,
                lane.Seats,
                lane.Pickup,
                lane.Dropoff,
                lane.Payment,
                lane.Id,
                lane.PickupLat,
                lane.PickupLng,
                lane.DropoffLat,
                lane.DropoffLng,
                "released");
            _requests.Add(new SeatRequest
            {
                Id = NewId("REQ"),
                DepartureId = departure.Id,
                PassengerName = lane.PassengerName,
                Phone = lane.Phone,
                Seats = lane.Seats,
                Status = RequestStatus.Accepted,
                BookingId = booking.Id,
            });
            lane.Status = "claimed";
            lane.PaymentStatus = "released";
            return Outcome<BookingView>.Ok(ToBooking(booking, departure));
        }
    }

    public Outcome<OpenRequestView> PassOpenRequest(string id, string driverId)
    {
        var key = (driverId ?? "").Trim().ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(key))
            return Outcome<OpenRequestView>.Fail("invalid", "Driver id is required.");
        lock (_gate)
        {
            var lane = _lanes.FirstOrDefault(item => item.Id == id && item.Status == "open");
            if (lane is null) return Outcome<OpenRequestView>.Fail("not_found", "That passenger is no longer waiting.");
            lane.PassedBy.Add(key);
            return Outcome<OpenRequestView>.Ok(ToOpenRequest(lane));
        }
    }

    public IReadOnlyList<BookingView> BookingsFor(string passengerName)
    {
        lock (_gate)
        {
            var booked = _bookings
                .Where(booking => booking.PassengerName.Equals(passengerName, StringComparison.OrdinalIgnoreCase))
                .Select(booking => ToBooking(booking, FindDeparture(booking.DepartureId)!))
                .ToList();
            var known = booked.Select(booking => booking.Id).ToHashSet();
            booked.AddRange(_lanes
                .Where(lane => lane.Status == "open" && lane.PassengerName.Equals(passengerName, StringComparison.OrdinalIgnoreCase) && !known.Contains(lane.Id))
                .Select(ToOpenBooking));
            return booked
                .OrderBy(booking => booking.Date)
                .ThenBy(booking => booking.DepartMinutes)
                .ToArray();
        }
    }

    public IReadOnlyList<BookingView> BookingsForDeparture(string departureId)
    {
        lock (_gate)
        {
            return _bookings
                .Where(booking => booking.DepartureId == departureId && booking.Status != BookingStatus.Cancelled)
                .Select(booking => ToBooking(booking, FindDeparture(booking.DepartureId)!))
                .OrderBy(booking => booking.PassengerName)
                .ToArray();
        }
    }

    public Outcome<BookingView> CancelBooking(string id)
    {
        lock (_gate)
        {
            var booking = _bookings.FirstOrDefault(item => item.Id == id);
            if (booking is null)
            {
                var lane = _lanes.FirstOrDefault(item => item.Id == id);
                if (lane is null || lane.Status != "open")
                    return Outcome<BookingView>.Fail("not_found", "That booking is not on the system.");
                RefundLane(lane);
                return Outcome<BookingView>.Ok(ToOpenBooking(lane));
            }
            var departure = FindDeparture(booking.DepartureId)!;
            var shown = TripMath.Display(booking.Status, departure.Date, Today);
            if (shown is TripStatus.Cancelled or TripStatus.Completed)
                return Outcome<BookingView>.Fail("closed", "This trip can no longer be cancelled.");
            Refund(booking);
            var request = _requests.FirstOrDefault(item => item.BookingId == booking.Id && item.Status == RequestStatus.Pending);
            if (request is not null) request.Status = RequestStatus.Declined;
            return Outcome<BookingView>.Ok(ToBooking(booking, departure));
        }
    }

    public Outcome<BookingView> UpdatePoints(string bookingId, UpdateBookingPoints input)
    {
        lock (_gate)
        {
            var booking = _bookings.FirstOrDefault(item => item.Id == bookingId);
            if (booking is null) return Outcome<BookingView>.Fail("not_found", "That booking is not on the system.");
            var departure = FindDeparture(booking.DepartureId)!;
            var shown = TripMath.Display(booking.Status, departure.Date, Today);
            if (shown is TripStatus.Cancelled or TripStatus.Completed)
                return Outcome<BookingView>.Fail("closed", "This trip can no longer be edited.");

            var pickup = input.Pickup?.Trim() ?? booking.Pickup;
            var dropoff = input.Dropoff?.Trim() ?? booking.Dropoff;
            var pickupLat = input.Pickup is not null ? input.PickupLat : booking.PickupLat;
            var pickupLng = input.Pickup is not null ? input.PickupLng : booking.PickupLng;
            var dropoffLat = input.Dropoff is not null ? input.DropoffLat : booking.DropoffLat;
            var dropoffLng = input.Dropoff is not null ? input.DropoffLng : booking.DropoffLng;
            var failure = ValidateMeetingPoints(departure, pickup, dropoff, pickupLat, pickupLng, dropoffLat, dropoffLng);
            if (failure is not null) return Outcome<BookingView>.Fail(failure.Code, failure.Message);

            booking.Pickup = pickup;
            booking.Dropoff = dropoff;
            booking.PickupLat = pickupLat;
            booking.PickupLng = pickupLng;
            booking.DropoffLat = dropoffLat;
            booking.DropoffLng = dropoffLng;
            return Outcome<BookingView>.Ok(ToBooking(booking, departure));
        }
    }

    public Outcome<LocationView> PublishLocation(string departureId, PublishLocation input)
    {
        if (input.Latitude is < -90 or > 90 || input.Longitude is < -180 or > 180)
            return Outcome<LocationView>.Fail("invalid", "Coordinates are out of range.");

        lock (_gate)
        {
            var departure = FindDeparture(departureId);
            if (departure is null) return Outcome<LocationView>.Fail("not_found", "That departure is not listed.");
            if (departure.Status != DepartureStatus.Scheduled)
                return Outcome<LocationView>.Fail("closed", "This departure is cancelled.");

            var from = CityCatalog.Find(departure.FromCityId)!;
            var to = CityCatalog.Find(departure.ToCityId)!;
            var now = DateTimeOffset.Now;
            var fix = new LocationFix(input.Latitude, input.Longitude, now, input.Heading, input.SpeedKph);
            _locations[departureId] = fix;
            return Outcome<LocationView>.Ok(ToLocation(departureId, from, to, fix, live: true));
        }
    }

    public Outcome<LocationView> GetLocation(string departureId)
    {
        lock (_gate) return GetLocationUnlocked(departureId);
    }

    public Outcome<LocationView> GetBookingLocation(string bookingId)
    {
        lock (_gate)
        {
            var booking = _bookings.FirstOrDefault(item => item.Id == bookingId);
            if (booking is null) return Outcome<LocationView>.Fail("not_found", "That booking is not on the system.");
            return GetLocationUnlocked(booking.DepartureId);
        }
    }

    public Outcome<RequestView> Ask(AskForSeats input)
    {
        if (string.IsNullOrWhiteSpace(input.PassengerName))
            return Outcome<RequestView>.Fail("invalid", "A passenger name is required.");

        lock (_gate)
        {
            var departure = FindDeparture(input.DepartureId);
            if (departure is null) return Outcome<RequestView>.Fail("not_found", "That departure is not listed.");
            if (departure.Status != DepartureStatus.Scheduled)
                return Outcome<RequestView>.Fail("closed", "This departure is not taking riders.");
            if (input.Seats < 1 || input.Seats > departure.SeatsTotal)
                return Outcome<RequestView>.Fail("invalid", "Ask for a seat count the vehicle can hold.");
            var request = new SeatRequest
            {
                Id = NewId("REQ"),
                DepartureId = departure.Id,
                PassengerName = input.PassengerName.Trim(),
                Phone = input.Phone.Trim(),
                Seats = input.Seats,
                Status = RequestStatus.Pending,
            };
            _requests.Add(request);
            return Outcome<RequestView>.Ok(ToRequest(request, departure));
        }
    }

    public IReadOnlyList<RequestView> RequestsForDeparture(string departureId)
    {
        lock (_gate)
        {
            var departure = FindDeparture(departureId);
            if (departure is null) return [];
            return _requests
                .Where(request => request.DepartureId == departureId && request.Status != RequestStatus.Declined)
                .Select(request => ToRequest(request, departure))
                .ToArray();
        }
    }

    public IReadOnlyList<RequestView> PendingForDriver(string driverId)
    {
        lock (_gate)
        {
            return _requests
                .Where(request => request.Status == RequestStatus.Pending)
                .Select(request => (request, departure: FindDeparture(request.DepartureId)))
                .Where(pair => pair.departure is { Status: DepartureStatus.Scheduled, DriverId: var id } && id == driverId)
                .Select(pair => ToRequest(pair.request, pair.departure!))
                .ToArray();
        }
    }

    public Outcome<BookingView> Accept(string requestId)
    {
        lock (_gate)
        {
            var request = _requests.FirstOrDefault(item => item.Id == requestId);
            if (request is null || request.Status != RequestStatus.Pending)
                return Outcome<BookingView>.Fail("not_found", "That request is not waiting.");
            var departure = FindDeparture(request.DepartureId)!;
            if (request.BookingId is not string bookingId)
                return Outcome<BookingView>.Fail("payment", "This passenger has not paid, so they are not connected yet.");
            var booking = _bookings.FirstOrDefault(item => item.Id == bookingId);
            if (booking is null || booking.PaymentStatus != "held")
                return Outcome<BookingView>.Fail("payment", "This fare is not waiting to be paid to you.");
            booking.PaymentStatus = "released";
            request.Status = RequestStatus.Accepted;
            if (departure.Mode == RideMode.Private)
            {
                foreach (var other in _requests.Where(item => item.DepartureId == departure.Id && item.Id != request.Id && item.Status == RequestStatus.Pending).ToArray())
                    DeclineUnlocked(other);
            }
            return Outcome<BookingView>.Ok(ToBooking(booking, departure));
        }
    }

    public Outcome<RequestView> Decline(string requestId)
    {
        lock (_gate)
        {
            var request = _requests.FirstOrDefault(item => item.Id == requestId);
            if (request is null || request.Status != RequestStatus.Pending)
                return Outcome<RequestView>.Fail("not_found", "That request is not waiting.");
            DeclineUnlocked(request);
            return Outcome<RequestView>.Ok(ToRequest(request, FindDeparture(request.DepartureId)!));
        }
    }

    public IReadOnlyList<DepartureView> DeparturesForDriver(string driverId)
    {
        lock (_gate)
        {
            return _departures
                .Where(departure => departure.DriverId == driverId)
                .OrderBy(departure => departure.Date)
                .ThenBy(departure => departure.DepartMinutes)
                .Select(ToView)
                .ToArray();
        }
    }

    public Outcome<decimal> Earnings(string driverId)
    {
        lock (_gate)
        {
            var total = _bookings
                .Where(booking => booking.Status == BookingStatus.Confirmed && booking.PaymentStatus == "released")
                .Where(booking => FindDeparture(booking.DepartureId)?.DriverId == driverId)
                .Sum(booking => booking.Total);
            return Outcome<decimal>.Ok(total);
        }
    }

    private void EnsureDriver(string driverId, string? name, string? phone, string province)
    {
        if (_drivers.ContainsKey(driverId)) return;
        var display = string.IsNullOrWhiteSpace(name)
            ? char.ToUpperInvariant(driverId[0]) + driverId[1..]
            : name.Trim();
        var contact = string.IsNullOrWhiteSpace(phone) ? "000 000 0000" : phone.Trim();
        _drivers[driverId] = new Driver(
            driverId,
            display,
            5.0m,
            0,
            contact,
            "Private car",
            "TBD",
            VehicleType.Sedan,
            province);
    }

    public Outcome<DepartureView> CancelDeparture(string id)
    {
        lock (_gate)
        {
            var departure = FindDeparture(id);
            if (departure is null) return Outcome<DepartureView>.Fail("not_found", "That departure is not listed.");
            if (departure.Status == DepartureStatus.Cancelled)
                return Outcome<DepartureView>.Fail("closed", "This departure is already cancelled.");
            departure.Status = DepartureStatus.Cancelled;
            foreach (var booking in _bookings.Where(item => item.DepartureId == id && item.Status == BookingStatus.Confirmed).ToArray())
                Refund(booking);
            foreach (var request in _requests.Where(item => item.DepartureId == id && item.Status == RequestStatus.Pending).ToArray())
                request.Status = RequestStatus.Declined;
            return Outcome<DepartureView>.Ok(ToView(departure));
        }
    }

    private void Seed()
    {
        var today = Today;
        AddSeed("dep-nomsa-dbn", "nomsa", "jhb", "dbn", today.AddDays(3), 6 * 60 + 20, RideMode.Shared, null, 10, null, null, "");
        AddBooking(FindDeparture("dep-nomsa-dbn")!, People.PassengerName, People.PassengerPhone, 1, "Park Station", "Durban Station", "Card · 4242", "book-lerato-dbn");

        AddSeed("dep-liam-past", "liam", "cpt", "jhb", today.AddDays(-16), 6 * 60, RideMode.Private, null, 3, null, null, "");
        AddBooking(FindDeparture("dep-liam-past")!, People.PassengerName, People.PassengerPhone, 1, "Cape Town Station", "Park Station", "Cash at pickup", "book-lerato-past");

        AddSeed("dep-thabo-plk", "thabo", "pta", "plk", today.AddDays(2), 6 * 60, RideMode.Shared, "Toyota Quantum", 10, "Pretoria Station", "Polokwane Station", "Leaves on time. One stop in Bela-Bela.");
        var johan = AddBooking(FindDeparture("dep-thabo-plk")!, "Johan Botha", "083 214 6670", 1, null, null, "Cash at pickup", "book-johan-plk");
        _requests.Add(new SeatRequest { Id = "req-johan", DepartureId = "dep-thabo-plk", PassengerName = "Johan Botha", Phone = "083 214 6670", Seats = 1, Status = RequestStatus.Accepted, BookingId = johan.Id });
        _requests.Add(new SeatRequest { Id = "req-naledi", DepartureId = "dep-thabo-plk", PassengerName = "Naledi Motaung", Phone = "071 390 2281", Seats = 2, Status = RequestStatus.Pending });

        AddSeed("dep-thabo-dbn", "thabo", "jhb", "dbn", today.AddDays(4), 5 * 60 + 15, RideMode.Shared, "Toyota Quantum", 10, "Park Station", "Durban Station", "One comfort stop. Two bags per person.");
        _requests.Add(new SeatRequest { Id = "req-amina", DepartureId = "dep-thabo-dbn", PassengerName = "Amina Jacobs", Phone = "060 118 4429", Seats = 1, Status = RequestStatus.Pending });

        AddSeed("dep-thabo-cpt", "thabo", "jhb", "cpt", today.AddDays(1), 5 * 60, RideMode.Shared, null, 10, null, null, "");
        AddSeed("dep-fatima-cpt", "fatima", "jhb", "cpt", today.AddDays(1), 8 * 60 + 30, RideMode.Private, null, 3, null, null, "");
        AddSeed("dep-yusuf-plz", "yusuf", "cpt", "plz", today.AddDays(1), 7 * 60, RideMode.Shared, null, 4, null, null, "");
        AddSeed("dep-zanele-bfn", "zanele", "dbn", "bfn", today.AddDays(2), 6 * 60, RideMode.Shared, null, 10, null, null, "");
    }

    private Failure? HoldSeats(
        Departure departure,
        int seats,
        string? pickup,
        string? dropoff,
        double? pickupLat = null,
        double? pickupLng = null,
        double? dropoffLat = null,
        double? dropoffLng = null)
    {
        if (departure.Status != DepartureStatus.Scheduled)
            return new Failure("closed", "This departure is not taking riders.");
        if (LeftAlready(departure, _clock()))
            return new Failure("closed", "This departure has already left.");
        if (seats < 1 || seats > departure.SeatsTotal)
            return new Failure("invalid", "That party does not fit this vehicle.");
        if (seats > Room(departure))
            return new Failure("full", "There are not enough seats left.");
        return ValidateMeetingPoints(departure, pickup, dropoff, pickupLat, pickupLng, dropoffLat, dropoffLng);
    }

    private static Failure? ValidateMeetingPoints(
        Departure departure,
        string? pickup,
        string? dropoff,
        double? pickupLat,
        double? pickupLng,
        double? dropoffLat,
        double? dropoffLng)
    {
        var from = CityCatalog.Find(departure.FromCityId)!;
        var to = CityCatalog.Find(departure.ToCityId)!;
        if (pickup is not null)
        {
            var label = pickup.Trim();
            if (label.Length is < 3 or > 200)
                return new Failure("invalid", "Pickup needs an address the driver can find (3–200 characters).");
            // Catalog stops, street addresses, or map pins are all allowed.
            if (!from.Points.Contains(label) && pickupLat is null && label.Length < 8)
                return new Failure("invalid", "Enter a full street address or drop a map pin so the driver can fetch you.");
        }
        if (dropoff is not null)
        {
            var label = dropoff.Trim();
            if (label.Length is < 3 or > 200)
                return new Failure("invalid", "Drop-off needs an address the driver can find (3–200 characters).");
            if (!to.Points.Contains(label) && dropoffLat is null && label.Length < 8)
                return new Failure("invalid", "Enter a full drop-off address or drop a map pin.");
        }
        if (!ValidCoord(pickupLat, pickupLng))
            return new Failure("invalid", "Pickup coordinates are out of range.");
        if (!ValidCoord(dropoffLat, dropoffLng))
            return new Failure("invalid", "Drop-off coordinates are out of range.");
        return null;
    }

    private static bool ValidCoord(double? lat, double? lng)
    {
        if (lat is null && lng is null) return true;
        if (lat is null || lng is null) return false;
        return lat is >= -90 and <= 90 && lng is >= -180 and <= 180;
    }

    private Booking AddBooking(
        Departure departure,
        string name,
        string phone,
        int seats,
        string? pickup,
        string? dropoff,
        string? payment,
        string? id = null,
        double? pickupLat = null,
        double? pickupLng = null,
        double? dropoffLat = null,
        double? dropoffLng = null,
        string paymentStatus = "released")
    {
        var booking = new Booking
        {
            Id = id ?? NewId("SW"),
            DepartureId = departure.Id,
            PassengerName = name,
            Phone = phone,
            Seats = seats,
            Pickup = string.IsNullOrWhiteSpace(pickup) ? departure.Pickup : pickup.Trim(),
            Dropoff = string.IsNullOrWhiteSpace(dropoff) ? departure.Dropoff : dropoff.Trim(),
            PickupLat = pickupLat,
            PickupLng = pickupLng,
            DropoffLat = dropoffLat,
            DropoffLng = dropoffLng,
            Total = TripMath.Total(departure.Price, departure.Mode, seats),
            Payment = string.IsNullOrWhiteSpace(payment) ? "Card · 4242" : payment.Trim(),
            PaymentReference = NewId("PAY"),
            PaymentStatus = paymentStatus,
            Status = BookingStatus.Confirmed,
        };
        _bookings.Add(booking);
        return booking;
    }

    private void AddSeed(string id, string driverId, string fromId, string toId, DateOnly date, int departMinutes, RideMode mode, string? vehicleName, int seats, string? pickup, string? dropoff, string note)
    {
        var driver = _drivers[driverId];
        var from = CityCatalog.Find(fromId)!;
        var to = CityCatalog.Find(toId)!;
        var km = TripMath.RoadKm(from.Latitude, from.Longitude, to.Latitude, to.Longitude);
        _departures.Add(new Departure
        {
            Id = id,
            DriverId = driver.Id,
            FromCityId = from.Id,
            ToCityId = to.Id,
            Date = date,
            DepartMinutes = departMinutes,
            ArriveMinutes = departMinutes + TripMath.DurationMinutes(km),
            Km = km,
            Mode = mode,
            VehicleType = driver.VehicleType,
            VehicleName = vehicleName ?? driver.VehicleName,
            Plate = driver.Plate,
            SeatsTotal = seats,
            Price = TripMath.Quote(km, mode, driver.VehicleType),
            Pickup = pickup ?? from.Points[0],
            Dropoff = dropoff ?? to.Points[0],
            Note = note,
            Status = DepartureStatus.Scheduled,
        });
    }

    private Outcome<(City From, City To)> CheckRoute(string fromId, string toId)
    {
        var from = CityCatalog.Resolve(fromId);
        var to = CityCatalog.Resolve(toId);
        if (from is null || to is null)
            return Outcome<(City, City)>.Fail(
                "not_found",
                "Swift could not match those places. Use a South African city or street address.");
        if (from.Province == to.Province)
            return Outcome<(City, City)>.Fail("same_province", $"Both cities are in {from.Province}. Swift only runs between provinces.");
        return Outcome<(City, City)>.Ok((from, to));
    }

    private int Room(Departure departure)
    {
        if (departure.Status != DepartureStatus.Scheduled) return 0;
        var held = _bookings.Where(booking => booking.DepartureId == departure.Id && booking.Status == BookingStatus.Confirmed).Sum(booking => booking.Seats);
        if (departure.Mode == RideMode.Private) return held > 0 ? 0 : departure.SeatsTotal;
        return Math.Max(0, departure.SeatsTotal - held);
    }

    private bool LeftAlready(Departure departure, DateTime now)
    {
        var today = DateOnly.FromDateTime(now);
        // Past calendar days are gone. Same-day departures stay searchable/bookable
        // until midnight so morning posts (and demo clocks) still appear for passengers.
        return departure.Date < today;
    }

    private Departure? FindDeparture(string id) => _departures.FirstOrDefault(departure => departure.Id == id);

    private DepartureView ToView(Departure departure)
    {
        var driver = _drivers[departure.DriverId];
        var from = CityCatalog.Find(departure.FromCityId)!;
        var to = CityCatalog.Find(departure.ToCityId)!;
        return new DepartureView(
            departure.Id,
            driver.Id,
            driver.Name,
            driver.Rating,
            driver.Trips,
            driver.Phone,
            from.Id,
            from.Name,
            from.Province,
            to.Id,
            to.Name,
            to.Province,
            departure.Date,
            departure.DepartMinutes,
            departure.ArriveMinutes,
            departure.Km,
            departure.Mode,
            departure.VehicleType,
            departure.VehicleName,
            departure.Plate,
            departure.Price,
            departure.SeatsTotal,
            Room(departure),
            departure.Pickup,
            departure.Dropoff,
            from.Points,
            to.Points,
            departure.Note,
            TripMath.Stops(departure.Km),
            departure.Status);
    }

    private Outcome<LocationView> GetLocationUnlocked(string departureId)
    {
        var departure = FindDeparture(departureId);
        if (departure is null) return Outcome<LocationView>.Fail("not_found", "That departure is not listed.");
        if (!_locations.TryGetValue(departureId, out var fix))
            return Outcome<LocationView>.Fail("not_found", "No live location for this departure yet.");

        var from = CityCatalog.Find(departure.FromCityId)!;
        var to = CityCatalog.Find(departure.ToCityId)!;
        var age = DateTimeOffset.Now - fix.UpdatedAt;
        var live = age <= LiveTtl;
        return Outcome<LocationView>.Ok(ToLocation(departureId, from, to, fix, live));
    }

    private static LocationView ToLocation(string departureId, City from, City to, LocationFix fix, bool live)
    {
        var progress = TripMath.ProgressAlongRoute(
            from.Latitude,
            from.Longitude,
            to.Latitude,
            to.Longitude,
            fix.Latitude,
            fix.Longitude);
        return new LocationView(
            departureId,
            fix.Latitude,
            fix.Longitude,
            fix.UpdatedAt,
            Math.Round(progress, 4),
            live,
            fix.Heading,
            fix.SpeedKph);
    }

    private BookingView ToBooking(Booking booking, Departure departure)
    {
        var from = CityCatalog.Find(departure.FromCityId)!;
        var to = CityCatalog.Find(departure.ToCityId)!;
        var driver = _drivers[departure.DriverId];
        return new BookingView(
            booking.Id,
            booking.DepartureId,
            booking.PassengerName,
            booking.Phone,
            booking.Seats,
            booking.Pickup,
            booking.Dropoff,
            booking.PickupLat,
            booking.PickupLng,
            booking.DropoffLat,
            booking.DropoffLng,
            booking.Total,
            booking.Payment,
            booking.Status,
            TripMath.Display(booking.Status, departure.Date, Today),
            departure.Date,
            departure.DepartMinutes,
            departure.ArriveMinutes,
            from.Id,
            from.Name,
            to.Id,
            to.Name,
            departure.Km,
            departure.Mode,
            departure.VehicleType,
            driver.Name,
            driver.Rating,
            driver.Trips,
            driver.Phone,
            departure.VehicleName,
            departure.Plate,
            booking.PaymentReference,
            booking.PaymentStatus,
            booking.RefundAmount,
            booking.ServiceFee);
    }

    private RequestView ToRequest(SeatRequest request, Departure departure)
    {
        var from = CityCatalog.Find(departure.FromCityId)!;
        var to = CityCatalog.Find(departure.ToCityId)!;
        var booking = request.BookingId is null
            ? null
            : _bookings.FirstOrDefault(item => item.Id == request.BookingId);
        return new RequestView(
            request.Id,
            request.DepartureId,
            request.PassengerName,
            request.Phone,
            request.Seats,
            request.Status,
            request.BookingId,
            booking?.Pickup,
            booking?.Dropoff,
            booking?.PickupLat,
            booking?.PickupLng,
            booking?.DropoffLat,
            booking?.DropoffLng,
            from.Name,
            to.Name,
            departure.Date,
            departure.DepartMinutes,
            booking?.Total ?? 0);
    }

    private static string NewId(string prefix) => $"{prefix}-{Guid.NewGuid().ToString("N")[..8].ToUpperInvariant()}";

    private sealed class Departure
    {
        public required string Id { get; init; }
        public required string DriverId { get; init; }
        public required string FromCityId { get; init; }
        public required string ToCityId { get; init; }
        public required DateOnly Date { get; init; }
        public required int DepartMinutes { get; init; }
        public required int ArriveMinutes { get; init; }
        public required int Km { get; init; }
        public required RideMode Mode { get; init; }
        public required VehicleType VehicleType { get; init; }
        public required string VehicleName { get; init; }
        public required string Plate { get; init; }
        public required int SeatsTotal { get; init; }
        public required decimal Price { get; init; }
        public required string Pickup { get; init; }
        public required string Dropoff { get; init; }
        public required string Note { get; init; }
        public required DepartureStatus Status { get; set; }
    }

    private sealed class Booking
    {
        public required string Id { get; init; }
        public required string DepartureId { get; init; }
        public required string PassengerName { get; init; }
        public required string Phone { get; init; }
        public required int Seats { get; init; }
        public required string Pickup { get; set; }
        public required string Dropoff { get; set; }
        public double? PickupLat { get; set; }
        public double? PickupLng { get; set; }
        public double? DropoffLat { get; set; }
        public double? DropoffLng { get; set; }
        public required decimal Total { get; init; }
        public required string Payment { get; init; }
        public required string PaymentReference { get; init; }
        public required string PaymentStatus { get; set; }
        public decimal RefundAmount { get; set; }
        public decimal ServiceFee { get; set; }
        public required BookingStatus Status { get; set; }
    }

    private const decimal KeepFee = 20m;

    private static VehicleType QuotedVehicle(RideMode mode, int seats)
    {
        if (mode == RideMode.Shared) return VehicleType.Minibus;
        if (seats <= 3) return VehicleType.Sedan;
        if (seats == 4) return VehicleType.Suv;
        return VehicleType.Minibus;
    }

    private BookingView ToOpenBooking(OpenLane lane)
    {
        var from = CityCatalog.Find(lane.FromId)!;
        var to = CityCatalog.Find(lane.ToId)!;
        var km = TripMath.RoadKm(from.Latitude, from.Longitude, to.Latitude, to.Longitude);
        var vehicle = QuotedVehicle(lane.Mode, lane.Seats);
        var status = lane.Status == "cancelled" ? BookingStatus.Cancelled : BookingStatus.Confirmed;
        return new BookingView(
            lane.Id,
            "",
            lane.PassengerName,
            lane.Phone,
            lane.Seats,
            lane.Pickup,
            lane.Dropoff,
            lane.PickupLat,
            lane.PickupLng,
            lane.DropoffLat,
            lane.DropoffLng,
            lane.Total,
            lane.Payment,
            status,
            TripMath.Display(status, lane.Date, Today),
            lane.Date,
            0,
            TripMath.DurationMinutes(km),
            from.Id,
            from.Name,
            to.Id,
            to.Name,
            km,
            lane.Mode,
            vehicle,
            "Looking for a driver",
            0,
            0,
            "",
            Vehicles.DefaultName(vehicle),
            "",
            lane.PaymentReference,
            lane.PaymentStatus,
            lane.RefundAmount,
            lane.ServiceFee);
    }

    private OpenRequestView ToOpenRequest(OpenLane lane)
    {
        var from = CityCatalog.Find(lane.FromId)!;
        var to = CityCatalog.Find(lane.ToId)!;
        return new OpenRequestView(
            lane.Id,
            from.Id,
            from.Name,
            from.Province,
            to.Id,
            to.Name,
            to.Province,
            lane.Date,
            lane.Mode,
            lane.Seats,
            lane.PassengerName,
            lane.Phone,
            lane.Pickup,
            lane.Dropoff,
            lane.PickupLat,
            lane.PickupLng,
            lane.DropoffLat,
            lane.DropoffLng,
            lane.Total,
            TripMath.RoadKm(from.Latitude, from.Longitude, to.Latitude, to.Longitude));
    }

    private void RefundLane(OpenLane lane)
    {
        if (lane.PaymentStatus == "refunded") return;
        var fee = Math.Min(KeepFee, lane.Total);
        lane.ServiceFee = fee;
        lane.RefundAmount = lane.Total - fee;
        lane.PaymentStatus = "refunded";
        lane.Status = "cancelled";
    }

    private void Refund(Booking booking)
    {
        if (booking.PaymentStatus == "refunded") return;
        var fee = Math.Min(KeepFee, booking.Total);
        booking.ServiceFee = fee;
        booking.RefundAmount = booking.Total - fee;
        booking.PaymentStatus = "refunded";
        booking.Status = BookingStatus.Cancelled;
    }

    private void DeclineUnlocked(SeatRequest request)
    {
        request.Status = RequestStatus.Declined;
        if (request.BookingId is not string bookingId) return;
        var booking = _bookings.FirstOrDefault(item => item.Id == bookingId);
        if (booking is { Status: BookingStatus.Confirmed }) Refund(booking);
    }

    private static Failure? Charge(string? payment, decimal total)
    {
        if (total <= 0) return new Failure("payment", "This trip has nothing to charge.");
        var method = payment?.Trim() ?? "";
        var card = method.StartsWith("Card", StringComparison.OrdinalIgnoreCase);
        var eft = method.Equals("Instant EFT", StringComparison.OrdinalIgnoreCase);
        if (card || eft) return null;
        return new Failure("payment", "Pay by card or Instant EFT when you request the seat.");
    }

    private sealed class OpenLane
    {
        public required string Id { get; init; }
        public required string FromId { get; init; }
        public required string ToId { get; init; }
        public required DateOnly Date { get; init; }
        public required RideMode Mode { get; init; }
        public required int Seats { get; init; }
        public required string PassengerName { get; init; }
        public required string Phone { get; init; }
        public required string Pickup { get; set; }
        public required string Dropoff { get; set; }
        public double? PickupLat { get; set; }
        public double? PickupLng { get; set; }
        public double? DropoffLat { get; set; }
        public double? DropoffLng { get; set; }
        public required decimal UnitPrice { get; init; }
        public required decimal Total { get; set; }
        public required string Payment { get; init; }
        public required string PaymentReference { get; set; }
        public required string PaymentStatus { get; set; }
        public decimal RefundAmount { get; set; }
        public decimal ServiceFee { get; set; }
        public required string Status { get; set; }
        public HashSet<string> PassedBy { get; } = new(StringComparer.OrdinalIgnoreCase);
    }

    private sealed class SeatRequest
    {
        public required string Id { get; init; }
        public required string DepartureId { get; init; }
        public required string PassengerName { get; init; }
        public required string Phone { get; init; }
        public required int Seats { get; init; }
        public required RequestStatus Status { get; set; }
        public string? BookingId { get; set; }
    }

    private sealed record LocationFix(
        double Latitude,
        double Longitude,
        DateTimeOffset UpdatedAt,
        double? Heading,
        double? SpeedKph);
}
