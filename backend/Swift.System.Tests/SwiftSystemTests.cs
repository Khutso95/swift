using Swift.Core.Domain;
using Swift.Core.Services;

namespace Swift.Core.Tests;

public class TripMathTests
{
    [Fact]
    public void Shared_seat_johannesburg_to_durban_is_about_490_rand()
    {
        var from = CityCatalog.Find("jhb")!;
        var to = CityCatalog.Find("dbn")!;
        var km = TripMath.RoadKm(from.Latitude, from.Longitude, to.Latitude, to.Longitude);

        Assert.InRange(km, 540, 590);
        Assert.Equal(490, TripMath.Quote(560, RideMode.Shared, VehicleType.Minibus));
    }

    [Fact]
    public void Same_province_cities_are_not_a_crossing()
    {
        Assert.Equal(CityCatalog.Find("jhb")!.Province, CityCatalog.Find("pta")!.Province);
        Assert.NotEqual(CityCatalog.Find("jhb")!.Province, CityCatalog.Find("cpt")!.Province);
    }
}

public class SwiftSystemTests
{
    private static SwiftSystem SystemAtMorning() => new(() => new DateTime(2026, 10, 31, 8, 0, 0));

    [Fact]
    public void Search_refuses_a_trip_inside_one_province()
    {
        var system = SystemAtMorning();
        var result = system.Search("jhb", "pta", new DateOnly(2026, 11, 1), RideMode.Shared, 1);

        Assert.False(result.IsOk);
        Assert.Equal("same_province", result.Error!.Code);
    }

    [Fact]
    public void Search_returns_the_seeded_cape_town_crossing()
    {
        var system = SystemAtMorning();
        var result = system.Search("jhb", "cpt", new DateOnly(2026, 11, 1), RideMode.Shared, 1);

        Assert.True(result.IsOk);
        Assert.Contains(result.Value!, departure => departure.DriverId == "thabo" && departure.SeatsLeft == 10);
    }

    [Fact]
    public void Search_finds_a_driver_post_across_nearby_city_hubs()
    {
        var system = SystemAtMorning();
        var posted = system.Post(new PostDeparture(
            "thabo",
            "sow",
            "bal",
            new DateOnly(2026, 11, 6),
            9 * 60,
            RideMode.Shared,
            VehicleType.Minibus,
            null,
            10,
            null,
            "Maponya Mall",
            "Ballito Junction",
            null));
        Assert.True(posted.IsOk);
        Assert.Equal("sow", posted.Value!.FromId);
        Assert.Equal("bal", posted.Value.ToId);

        // Passenger searched Johannesburg → Durban (same Gauteng → KZN corridor).
        var result = system.Search("jhb", "dbn", new DateOnly(2026, 11, 6), RideMode.Shared, 1);
        Assert.True(result.IsOk);
        Assert.Contains(result.Value!, departure => departure.Id == posted.Value.Id);
        Assert.Contains(result.Value!, departure => departure.Pickup == "Maponya Mall");
    }

    [Fact]
    public void Booking_holds_seats_and_cancel_releases_them()
    {
        var system = SystemAtMorning();
        var posted = system.Post(new PostDeparture("thabo", "jhb", "dbn", new DateOnly(2026, 11, 6), 9 * 60, RideMode.Shared, VehicleType.Minibus, "Toyota Quantum", 3, 400, null, null, null));
        Assert.True(posted.IsOk);

        var unpaid = system.Book(new CreateBooking(posted.Value!.Id, "Amina Jacobs", "060 118 4429", 2, null, null, null));
        Assert.Equal("payment", unpaid.Error!.Code);

        var booked = system.Book(new CreateBooking(posted.Value.Id, "Amina Jacobs", "060 118 4429", 2, null, null, "Card · 4242"));
        Assert.True(booked.IsOk);
        Assert.Equal(800, booked.Value!.Total);
        Assert.Equal("held", booked.Value.PaymentStatus);
        Assert.StartsWith("PAY-", booked.Value.PaymentReference);
        var before = system.Earnings("thabo").Value;
        Assert.Equal(1, system.GetDeparture(posted.Value.Id).Value!.SeatsLeft);

        var request = Assert.Single(system.PendingForDriver("thabo"), item => item.BookingId == booked.Value.Id);
        var accepted = system.Accept(request.Id);
        Assert.True(accepted.IsOk);
        Assert.Equal("released", accepted.Value!.PaymentStatus);
        Assert.Equal(before + 800, system.Earnings("thabo").Value);

        var tooMany = system.Book(new CreateBooking(posted.Value.Id, "Sipho Ncube", "072 880 3314", 2, null, null, "Instant EFT"));
        Assert.Equal("full", tooMany.Error!.Code);

        var cancelled = system.CancelBooking(booked.Value.Id);
        Assert.Equal(TripStatus.Cancelled, cancelled.Value!.TripStatus);
        Assert.Equal("refunded", cancelled.Value.PaymentStatus);
        Assert.Equal(20, cancelled.Value.ServiceFee);
        Assert.Equal(780, cancelled.Value.RefundAmount);
        Assert.Equal(before, system.Earnings("thabo").Value);
        Assert.Equal(3, system.GetDeparture(posted.Value.Id).Value!.SeatsLeft);
    }

    [Fact]
    public void Driver_location_is_live_for_booked_passengers()
    {
        var system = SystemAtMorning();
        var posted = system.Post(new PostDeparture("thabo", "jhb", "dbn", new DateOnly(2026, 11, 6), 9 * 60, RideMode.Shared, VehicleType.Minibus, null, 10, null, null, null, null));
        Assert.True(posted.IsOk);
        var booked = system.Book(new CreateBooking(posted.Value!.Id, "Amina Jacobs", "060 118 4429", 1, null, null, "Card · 4242"));
        Assert.True(booked.IsOk);

        var missing = system.GetBookingLocation(booked.Value!.Id);
        Assert.Equal("not_found", missing.Error!.Code);

        var from = CityCatalog.Find("jhb")!;
        var to = CityCatalog.Find("dbn")!;
        var midLat = (from.Latitude + to.Latitude) / 2;
        var midLng = (from.Longitude + to.Longitude) / 2;
        var published = system.PublishLocation(posted.Value.Id, new PublishLocation(midLat, midLng, 120, 95));
        Assert.True(published.IsOk);
        Assert.True(published.Value!.Live);
        Assert.InRange(published.Value.Progress, 0.4, 0.6);

        var live = system.GetBookingLocation(booked.Value.Id);
        Assert.True(live.IsOk);
        Assert.Equal(midLat, live.Value!.Latitude);
        Assert.True(live.Value.Live);
    }

    [Fact]
    public void Accepting_a_private_car_declines_the_other_request()
    {
        var system = SystemAtMorning();
        var posted = system.Post(new PostDeparture("fatima", "jhb", "cpt", new DateOnly(2026, 11, 8), 10 * 60, RideMode.Private, VehicleType.Luxury, null, 3, null, null, null, null));
        var first = system.Book(new CreateBooking(posted.Value!.Id, "Naledi Motaung", "071 390 2281", 2, null, null, "Card · 4242"));
        var second = system.Ask(new AskForSeats(posted.Value.Id, "Johan Botha", "083 214 6670", 1));
        var request = Assert.Single(system.PendingForDriver("fatima"), item => item.BookingId == first.Value!.Id);

        var accepted = system.Accept(request.Id);
        Assert.True(accepted.IsOk);
        Assert.Equal(posted.Value.Price, accepted.Value!.Total);

        var declined = system.Decline(second.Value!.Id);
        Assert.False(declined.IsOk);
        Assert.DoesNotContain(system.RequestsForDeparture(posted.Value.Id), request => request.Status == RequestStatus.Pending);
    }

    [Fact]
    public void Lerato_has_an_upcoming_durban_booking()
    {
        var system = SystemAtMorning();
        var bookings = system.BookingsFor("Lerato Nkosi");

        Assert.Contains(bookings, booking => booking.Id == "book-lerato-dbn" && booking.TripStatus == TripStatus.Confirmed);
        Assert.Contains(bookings, booking => booking.Id == "book-lerato-past" && booking.TripStatus == TripStatus.Completed);
    }

    [Fact]
    public void A_paid_open_request_connects_when_a_driver_accepts()
    {
        var system = SystemAtMorning();
        var before = system.Earnings("thabo").Value;

        var opened = system.OpenLaneRequest(new OpenLaneInput(
            "jhb", "mbn", new DateOnly(2026, 11, 2), RideMode.Shared, 2,
            "Amina Jacobs", "060 118 4429", "Maponya Mall", "Mbombela Station", "Card · 4242"));
        Assert.True(opened.IsOk);
        Assert.Equal("held", opened.Value!.PaymentStatus);
        Assert.Equal("", opened.Value.DepartureId);
        Assert.Contains(system.OpenRequestsForDriver("thabo"), lane => lane.Id == opened.Value.Id);
        Assert.Contains(system.BookingsFor("Amina Jacobs"), booking => booking.Id == opened.Value.Id && booking.PaymentStatus == "held");

        system.PassOpenRequest(opened.Value.Id, "nomsa");
        Assert.DoesNotContain(system.OpenRequestsForDriver("nomsa"), lane => lane.Id == opened.Value.Id);
        Assert.Contains(system.OpenRequestsForDriver("thabo"), lane => lane.Id == opened.Value.Id);

        var claimed = system.ClaimOpenRequest(opened.Value.Id, new ClaimOpenRequest("thabo", 8 * 60, "Thabo Mokoena", "072 441 9088"));
        Assert.True(claimed.IsOk);
        Assert.Equal("released", claimed.Value!.PaymentStatus);
        Assert.Equal(opened.Value.Id, claimed.Value.Id);
        Assert.Equal(opened.Value.Total, claimed.Value.Total);
        Assert.Equal(before + opened.Value.Total, system.Earnings("thabo").Value);
        Assert.DoesNotContain(system.OpenRequestsForDriver("thabo"), lane => lane.Id == opened.Value.Id);

        var again = system.ClaimOpenRequest(opened.Value.Id, new ClaimOpenRequest("fatima", 9 * 60));
        Assert.False(again.IsOk);
    }

    [Fact]
    public void Cancelling_an_open_request_keeps_the_small_fee()
    {
        var system = SystemAtMorning();
        var opened = system.OpenLaneRequest(new OpenLaneInput(
            "jhb", "cpt", new DateOnly(2026, 11, 3), RideMode.Private, 2,
            "Sipho Ncube", "072 880 3314", "Sandton Gautrain", "Cape Town Station", "Instant EFT"));
        Assert.True(opened.IsOk);

        var cancelled = system.CancelBooking(opened.Value!.Id);
        Assert.True(cancelled.IsOk);
        Assert.Equal("refunded", cancelled.Value!.PaymentStatus);
        Assert.Equal(20, cancelled.Value.ServiceFee);
        Assert.Equal(opened.Value.Total - 20, cancelled.Value.RefundAmount);
        Assert.DoesNotContain(system.OpenRequestsForDriver("thabo"), lane => lane.Id == opened.Value.Id);
    }
}
