namespace Swift.System.Data;

public sealed record City(string Id, string Name, string Province, double Lat, double Lng, string[] Points);

public static class Cities
{
    public static readonly City[] All =
    [
        new("jhb", "Johannesburg", "Gauteng", -26.2041, 28.0473, ["Park Station", "Sandton Gautrain", "OR Tambo arrivals"]),
        new("pta", "Pretoria", "Gauteng", -25.7479, 28.2293, ["Pretoria Station", "Hatfield Gautrain", "Menlyn Maine"]),
        new("kmp", "Kempton Park", "Gauteng", -26.1011, 28.2306, ["Kempton Park Station", "Festival Mall"]),
        new("cpt", "Cape Town", "Western Cape", -33.9249, 18.4241, ["Cape Town Station", "Century City", "Cape Town Airport"]),
        new("grg", "George", "Western Cape", -33.964, 22.4617, ["George Airport", "York Street"]),
        new("wrc", "Worcester", "Western Cape", -33.6456, 19.4484, ["Worcester Station", "Mountain Mill"]),
        new("dbn", "Durban", "KwaZulu-Natal", -29.8587, 31.0218, ["Durban Station", "Gateway", "King Shaka Airport"]),
        new("pmb", "Pietermaritzburg", "KwaZulu-Natal", -29.6006, 30.3794, ["Pietermaritzburg Station", "Liberty Mall"]),
        new("rcb", "Richards Bay", "KwaZulu-Natal", -28.7807, 32.0383, ["Richards Bay Airport", "Boardwalk"]),
        new("plz", "Gqeberha", "Eastern Cape", -33.9608, 25.6022, ["Gqeberha Station", "Greenacres", "Chief Dawid Stuurman Airport"]),
        new("els", "East London", "Eastern Cape", -33.0292, 27.8546, ["East London Station", "Hemingways", "King Phalo Airport"]),
        new("mth", "Mthatha", "Eastern Cape", -31.5889, 28.7844, ["Mthatha Airport", "Circus Triangle"]),
        new("bfn", "Bloemfontein", "Free State", -29.0852, 26.1596, ["Bloemfontein Station", "Mimosa Mall", "Bram Fischer Airport"]),
        new("wlk", "Welkom", "Free State", -27.977, 26.735, ["Welkom Station", "Goldfields Mall"]),
        new("bth", "Bethlehem", "Free State", -28.2308, 28.3071, ["Bethlehem Station", "Dihlabeng Mall"]),
        new("plk", "Polokwane", "Limpopo", -23.9045, 29.4689, ["Polokwane Station", "Mall of the North", "Polokwane Airport"]),
        new("thh", "Thohoyandou", "Limpopo", -22.9456, 30.485, ["Thohoyandou CBD", "University of Venda gate"]),
        new("mkp", "Mokopane", "Limpopo", -24.1944, 29.0097, ["Mokopane Station", "Mahwelereng"]),
        new("mbn", "Mbombela", "Mpumalanga", -25.4753, 30.9694, ["Mbombela Station", "Riverside Mall", "Kruger Mpumalanga Airport"]),
        new("ema", "eMalahleni", "Mpumalanga", -25.8738, 29.2089, ["eMalahleni Station", "Highveld Mall"]),
        new("mhk", "Mahikeng", "North West", -25.8652, 25.6442, ["Mahikeng Station", "Megacity"]),
        new("rus", "Rustenburg", "North West", -25.6676, 27.2421, ["Rustenburg Station", "Waterfall Mall"]),
        new("pot", "Potchefstroom", "North West", -26.7145, 27.097, ["Potchefstroom Station", "Mooirivier Mall"]),
        new("kim", "Kimberley", "Northern Cape", -28.7282, 24.7499, ["Kimberley Station", "Diamond Pavilion"]),
        new("upt", "Upington", "Northern Cape", -28.4541, 21.2563, ["Upington Airport", "Central Plaza"]),
        new("sow", "Soweto", "Gauteng", -26.2678, 27.8585, ["Baragwanath Taxi Rank", "Maponya Mall"]),
        new("ctl", "Centurion", "Gauteng", -25.8603, 28.1894, ["Centurion Mall", "Gautrain Centurion"]),
        new("stl", "Stellenbosch", "Western Cape", -33.9321, 18.8602, ["Stellenbosch Station", "Town Centre"]),
        new("paq", "Paarl", "Western Cape", -33.7274, 18.9712, ["Paarl Station", "Main Road"]),
        new("bal", "Ballito", "KwaZulu-Natal", -29.539, 31.2145, ["Ballito Junction", "Compensation Beach"]),
        new("gra", "Grahamstown", "Eastern Cape", -33.3106, 26.5256, ["Makhanda CBD", "Rhodes University gate"]),
        new("kro", "Kroonstad", "Free State", -27.6504, 27.2349, ["Kroonstad Station", "N1 stop"]),
        new("tzb", "Tzaneen", "Limpopo", -23.833, 30.163, ["Tzaneen CBD", "Checkers Centre"]),
        new("sec", "Secunda", "Mpumalanga", -26.55, 29.1667, ["Secunda Mall", "Sasolburg Road"]),
        new("kld", "Klerksdorp", "North West", -26.8521, 26.6667, ["Klerksdorp Station", "Matlosana Mall"]),
        new("spr", "Springbok", "Northern Cape", -29.6643, 17.8865, ["Springbok CBD", "N7 stop"]),
        new("vld", "Vredenburg", "Western Cape", -32.9075, 17.989, ["Vredenburg CBD", "West Coast Mall"]),
        new("hld", "Hluhluwe", "KwaZulu-Natal", -28.018, 32.267, ["Hluhluwe Village", "Park gate"]),
        new("qwn", "Queenstown", "Eastern Cape", -31.8976, 26.8753, ["Komani Station", "Pick n Pay Centre"]),
    ];

    public static readonly (string FromId, string ToId, string Blurb)[] Corridors =
    [
        ("jhb", "cpt", "The long crossing"),
        ("jhb", "dbn", "A daylight run"),
        ("pta", "plk", "North into Limpopo"),
        ("cpt", "plz", "Along the Garden Route"),
        ("dbn", "bfn", "Inland from the coast"),
        ("jhb", "mbn", "Down to the Lowveld"),
    ];

    private static readonly Dictionary<string, City> ById = All.ToDictionary(city => city.Id);

    public static City? Find(string? id) => id is not null && ById.TryGetValue(id, out var city) ? city : null;

    public static int RoadKm(City from, City to)
    {
        const double radius = 6371;
        var dLat = Rad(to.Lat - from.Lat);
        var dLng = Rad(to.Lng - from.Lng);
        var lat1 = Rad(from.Lat);
        var lat2 = Rad(to.Lat);
        var h = Math.Sin(dLat / 2) * Math.Sin(dLat / 2)
            + Math.Cos(lat1) * Math.Cos(lat2) * Math.Sin(dLng / 2) * Math.Sin(dLng / 2);
        var straight = 2 * radius * Math.Asin(Math.Min(1, Math.Sqrt(h)));
        return Math.Max(40, (int)Math.Round(straight * 1.12));
    }

    public static int DurationMinutes(int km)
    {
        var driving = km / 95d * 60;
        var stops = km / 450 * 25;
        return (int)Math.Round(driving + stops);
    }

    public static int Quote(int km, string mode, string vehicleType)
    {
        var rate = mode == "shared"
            ? vehicleType == "suv" ? 1.28 : 0.88
            : vehicleType switch
            {
                "suv" => 4.15,
                "luxury" => 6.5,
                "minibus" => 5.05,
                _ => 3.2,
            };
        var rounded = (int)Math.Round(km * rate / 10d) * 10;
        return Math.Max(mode == "shared" ? 180 : 450, rounded);
    }

    public static int Capacity(string vehicleType) => vehicleType switch
    {
        "suv" => 4,
        "minibus" => 10,
        _ => 3,
    };

    public static string DefaultVehicleName(string vehicleType) => vehicleType switch
    {
        "suv" => "Hyundai Staria",
        "minibus" => "Toyota Quantum",
        "luxury" => "Mercedes E-Class",
        _ => "Toyota Corolla Cross",
    };

    public static string Stops(int km)
    {
        if (km >= 1200) return "Two or three stops. This is a full-day crossing, not a commute.";
        if (km >= 800) return "Two comfort stops. Plan to eat at one of them.";
        if (km >= 350) return "One comfort stop. A stretch, then back on the road.";
        return "Direct, with a fuel stop only if the driver needs it.";
    }

    public static double HaversineKm(double lat1, double lng1, double lat2, double lng2)
    {
        const double radius = 6371;
        var dLat = Rad(lat2 - lat1);
        var dLng = Rad(lng2 - lng1);
        var h = Math.Sin(dLat / 2) * Math.Sin(dLat / 2)
            + Math.Cos(Rad(lat1)) * Math.Cos(Rad(lat2)) * Math.Sin(dLng / 2) * Math.Sin(dLng / 2);
        return 2 * radius * Math.Asin(Math.Min(1, Math.Sqrt(h)));
    }

    private static double Rad(double degrees) => degrees * Math.PI / 180;
}
