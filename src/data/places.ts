export const provinces = [
  "Gauteng",
  "Western Cape",
  "KwaZulu-Natal",
  "Eastern Cape",
  "Free State",
  "Limpopo",
  "Mpumalanga",
  "North West",
  "Northern Cape",
] as const;

export type Province = (typeof provinces)[number];

export type City = {
  id: string;
  name: string;
  aka?: string;
  province: Province;
  lat: number;
  lng: number;
  points: string[];
};

export const cities: City[] = [
  {
    id: "jhb",
    name: "Johannesburg",
    province: "Gauteng",
    lat: -26.2041,
    lng: 28.0473,
    points: ["Park Station", "Sandton Gautrain", "OR Tambo arrivals"],
  },
  {
    id: "pta",
    name: "Pretoria",
    province: "Gauteng",
    lat: -25.7479,
    lng: 28.2293,
    points: ["Pretoria Station", "Hatfield Gautrain", "Menlyn Maine"],
  },
  {
    id: "kmp",
    name: "Kempton Park",
    province: "Gauteng",
    lat: -26.1011,
    lng: 28.2306,
    points: ["Kempton Park Station", "Festival Mall"],
  },
  {
    id: "cpt",
    name: "Cape Town",
    province: "Western Cape",
    lat: -33.9249,
    lng: 18.4241,
    points: ["Cape Town Station", "Century City", "Cape Town Airport"],
  },
  {
    id: "grg",
    name: "George",
    province: "Western Cape",
    lat: -33.964,
    lng: 22.4617,
    points: ["George Airport", "York Street"],
  },
  {
    id: "wrc",
    name: "Worcester",
    province: "Western Cape",
    lat: -33.6456,
    lng: 19.4484,
    points: ["Worcester Station", "Mountain Mill"],
  },
  {
    id: "dbn",
    name: "Durban",
    province: "KwaZulu-Natal",
    lat: -29.8587,
    lng: 31.0218,
    points: ["Durban Station", "Gateway", "King Shaka Airport"],
  },
  {
    id: "pmb",
    name: "Pietermaritzburg",
    province: "KwaZulu-Natal",
    lat: -29.6006,
    lng: 30.3794,
    points: ["Pietermaritzburg Station", "Liberty Mall"],
  },
  {
    id: "rcb",
    name: "Richards Bay",
    province: "KwaZulu-Natal",
    lat: -28.7807,
    lng: 32.0383,
    points: ["Richards Bay Airport", "Boardwalk"],
  },
  {
    id: "plz",
    name: "Gqeberha",
    aka: "Port Elizabeth",
    province: "Eastern Cape",
    lat: -33.9608,
    lng: 25.6022,
    points: ["Gqeberha Station", "Greenacres", "Chief Dawid Stuurman Airport"],
  },
  {
    id: "els",
    name: "East London",
    province: "Eastern Cape",
    lat: -33.0292,
    lng: 27.8546,
    points: ["East London Station", "Hemingways", "King Phalo Airport"],
  },
  {
    id: "mth",
    name: "Mthatha",
    province: "Eastern Cape",
    lat: -31.5889,
    lng: 28.7844,
    points: ["Mthatha Airport", "Circus Triangle"],
  },
  {
    id: "bfn",
    name: "Bloemfontein",
    province: "Free State",
    lat: -29.0852,
    lng: 26.1596,
    points: ["Bloemfontein Station", "Mimosa Mall", "Bram Fischer Airport"],
  },
  {
    id: "wlk",
    name: "Welkom",
    province: "Free State",
    lat: -27.977,
    lng: 26.735,
    points: ["Welkom Station", "Goldfields Mall"],
  },
  {
    id: "bth",
    name: "Bethlehem",
    province: "Free State",
    lat: -28.2308,
    lng: 28.3071,
    points: ["Bethlehem Station", "Dihlabeng Mall"],
  },
  {
    id: "plk",
    name: "Polokwane",
    province: "Limpopo",
    lat: -23.9045,
    lng: 29.4689,
    points: ["Polokwane Station", "Mall of the North", "Polokwane Airport"],
  },
  {
    id: "thh",
    name: "Thohoyandou",
    province: "Limpopo",
    lat: -22.9456,
    lng: 30.485,
    points: ["Thohoyandou CBD", "University of Venda gate"],
  },
  {
    id: "mkp",
    name: "Mokopane",
    province: "Limpopo",
    lat: -24.1944,
    lng: 29.0097,
    points: ["Mokopane Station", "Mahwelereng"],
  },
  {
    id: "mbn",
    name: "Mbombela",
    aka: "Nelspruit",
    province: "Mpumalanga",
    lat: -25.4753,
    lng: 30.9694,
    points: ["Mbombela Station", "Riverside Mall", "Kruger Mpumalanga Airport"],
  },
  {
    id: "ema",
    name: "eMalahleni",
    aka: "Witbank",
    province: "Mpumalanga",
    lat: -25.8738,
    lng: 29.2089,
    points: ["eMalahleni Station", "Highveld Mall"],
  },
  {
    id: "mhk",
    name: "Mahikeng",
    province: "North West",
    lat: -25.8652,
    lng: 25.6442,
    points: ["Mahikeng Station", "Megacity"],
  },
  {
    id: "rus",
    name: "Rustenburg",
    province: "North West",
    lat: -25.6676,
    lng: 27.2421,
    points: ["Rustenburg Station", "Waterfall Mall"],
  },
  {
    id: "pot",
    name: "Potchefstroom",
    province: "North West",
    lat: -26.7145,
    lng: 27.097,
    points: ["Potchefstroom Station", "Mooirivier Mall"],
  },
  {
    id: "kim",
    name: "Kimberley",
    province: "Northern Cape",
    lat: -28.7282,
    lng: 24.7499,
    points: ["Kimberley Station", "Diamond Pavilion"],
  },
  {
    id: "upt",
    name: "Upington",
    province: "Northern Cape",
    lat: -28.4541,
    lng: 21.2563,
    points: ["Upington Airport", "Central Plaza"],
  },
  {
    id: "sow",
    name: "Soweto",
    province: "Gauteng",
    lat: -26.2678,
    lng: 27.8585,
    points: ["Baragwanath Taxi Rank", "Maponya Mall"],
  },
  {
    id: "ctl",
    name: "Centurion",
    province: "Gauteng",
    lat: -25.8603,
    lng: 28.1894,
    points: ["Centurion Mall", "Gautrain Centurion"],
  },
  {
    id: "stl",
    name: "Stellenbosch",
    province: "Western Cape",
    lat: -33.9321,
    lng: 18.8602,
    points: ["Stellenbosch Station", "Town Centre"],
  },
  {
    id: "paq",
    name: "Paarl",
    province: "Western Cape",
    lat: -33.7274,
    lng: 18.9712,
    points: ["Paarl Station", "Main Road"],
  },
  {
    id: "bal",
    name: "Ballito",
    province: "KwaZulu-Natal",
    lat: -29.539,
    lng: 31.2145,
    points: ["Ballito Junction", "Compensation Beach"],
  },
  {
    id: "gra",
    name: "Grahamstown",
    aka: "Makhanda",
    province: "Eastern Cape",
    lat: -33.3106,
    lng: 26.5256,
    points: ["Makhanda CBD", "Rhodes University gate"],
  },
  {
    id: "kro",
    name: "Kroonstad",
    province: "Free State",
    lat: -27.6504,
    lng: 27.2349,
    points: ["Kroonstad Station", "N1 stop"],
  },
  {
    id: "tzb",
    name: "Tzaneen",
    province: "Limpopo",
    lat: -23.833,
    lng: 30.163,
    points: ["Tzaneen CBD", "Checkers Centre"],
  },
  {
    id: "sec",
    name: "Secunda",
    province: "Mpumalanga",
    lat: -26.55,
    lng: 29.1667,
    points: ["Secunda Mall", "Sasolburg Road"],
  },
  {
    id: "kld",
    name: "Klerksdorp",
    province: "North West",
    lat: -26.8521,
    lng: 26.6667,
    points: ["Klerksdorp Station", "Matlosana Mall"],
  },
  {
    id: "spr",
    name: "Springbok",
    province: "Northern Cape",
    lat: -29.6643,
    lng: 17.8865,
    points: ["Springbok CBD", "N7 stop"],
  },
  {
    id: "vld",
    name: "Vredenburg",
    province: "Western Cape",
    lat: -32.9075,
    lng: 17.989,
    points: ["Vredenburg CBD", "West Coast Mall"],
  },
  {
    id: "hld",
    name: "Hluhluwe",
    province: "KwaZulu-Natal",
    lat: -28.018,
    lng: 32.267,
    points: ["Hluhluwe Village", "Park gate"],
  },
  {
    id: "qwn",
    name: "Queenstown",
    aka: "Komani",
    province: "Eastern Cape",
    lat: -31.8976,
    lng: 26.8753,
    points: ["Komani Station", "Pick n Pay Centre"],
  },
];

const cityById = new Map(cities.map((city) => [city.id, city]));

export function getCity(id: string) {
  return cityById.get(id);
}

export function requireCity(id: string) {
  const city = getCity(id);
  if (!city) throw new Error(`Unknown city: ${id}`);
  return city;
}

export function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const toRad = (degrees: number) => (degrees * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Snap a live map coordinate to the nearest Swift city in South Africa. */
export function nearestCity(lat: number, lng: number) {
  let best = cities[0];
  let bestKm = Number.POSITIVE_INFINITY;
  for (const city of cities) {
    const distance = haversineKm({ lat, lng }, city);
    if (distance < bestKm) {
      best = city;
      bestKm = distance;
    }
  }
  return best;
}

export function groupedCities(query: string) {
  const needle = query.trim().toLowerCase();
  return provinces
    .map((province) => ({
      province,
      cities: cities.filter((city) => {
        if (city.province !== province) return false;
        if (!needle) return true;
        return `${city.name} ${city.aka ?? ""} ${city.province}`.toLowerCase().includes(needle);
      }),
    }))
    .filter((group) => group.cities.length > 0);
}

export const corridors: { fromId: string; toId: string; blurb: string }[] = [
  { fromId: "jhb", toId: "cpt", blurb: "The long crossing" },
  { fromId: "jhb", toId: "dbn", blurb: "A daylight run" },
  { fromId: "pta", toId: "plk", blurb: "North into Limpopo" },
  { fromId: "cpt", toId: "plz", blurb: "Along the Garden Route" },
  { fromId: "dbn", toId: "bfn", blurb: "Inland from the coast" },
  { fromId: "jhb", toId: "mbn", blurb: "Down to the Lowveld" },
];
