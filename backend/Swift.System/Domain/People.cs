namespace Swift.Core.Domain;

public sealed record Driver(
    string Id,
    string Name,
    decimal Rating,
    int Trips,
    string Phone,
    string VehicleName,
    string Plate,
    VehicleType VehicleType,
    string Province);

public static class People
{
    public const string PassengerId = "lerato";
    public const string PassengerName = "Lerato Nkosi";
    public const string PassengerPhone = "082 555 0148";
    public const string DriverId = "thabo";

    public static readonly IReadOnlyList<Driver> Drivers =
    [
        new("thabo", "Thabo Mokoena", 4.9m, 326, "072 441 9088", "Toyota Quantum", "GP 44 TK GP", VehicleType.Minibus, "Gauteng"),
        new("nomsa", "Nomsa Dlamini", 4.9m, 410, "083 220 1764", "Toyota HiAce", "ND 128 334", VehicleType.Minibus, "KwaZulu-Natal"),
        new("zanele", "Zanele Khumalo", 5.0m, 273, "071 665 0188", "Mercedes Sprinter", "EC 77 ZK EC", VehicleType.Minibus, "Eastern Cape"),
        new("hendrik", "Hendrik October", 4.7m, 154, "082 901 3345", "Toyota Quantum", "NC 18 HO NC", VehicleType.Minibus, "Northern Cape"),
        new("boitumelo", "Boitumelo Segoe", 4.8m, 201, "063 441 8820", "Toyota Quantum", "NW 12 BS NW", VehicleType.Minibus, "North West"),
        new("ayesha", "Ayesha Patel", 4.9m, 188, "084 118 7734", "Hyundai Staria", "GP 19 AP GP", VehicleType.Suv, "Gauteng"),
        new("siphiwe", "Siphiwe Mthembu", 4.8m, 166, "072 300 2291", "Kia Carnival", "MP 22 SM MP", VehicleType.Suv, "Mpumalanga"),
        new("yusuf", "Yusuf Abrahams", 4.8m, 143, "076 552 1904", "Toyota Fortuner", "CA 778 014", VehicleType.Suv, "Western Cape"),
        new("liam", "Liam Fourie", 4.7m, 142, "082 667 2901", "VW Polo", "CA 552 190", VehicleType.Sedan, "Western Cape"),
        new("karabo", "Karabo Ndlovu", 4.8m, 163, "071 482 1190", "Toyota Corolla Cross", "LP 63 442", VehicleType.Sedan, "Limpopo"),
        new("lerato-m", "Lerato Molefe", 4.9m, 121, "083 214 0194", "Hyundai Creta", "FS 41 LM FS", VehicleType.Sedan, "Free State"),
        new("pieter", "Pieter van Wyk", 4.8m, 96, "082 441 7760", "BMW 5 Series", "CAA 44126", VehicleType.Luxury, "Western Cape"),
        new("fatima", "Fatima Essop", 5.0m, 207, "084 220 9081", "Mercedes E-Class", "GP 7 FE GP", VehicleType.Luxury, "Gauteng"),
    ];
}
