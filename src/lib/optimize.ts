import { distanceKm } from "./geocode";

export interface Person {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  canDrive: boolean;
  seats: number;
}

export interface Carpool {
  driver: Person;
  passengers: Person[];
  totalDetourKm: number;
}

export interface OptimizeResult {
  carpools: Carpool[];
  unassigned: Person[];
}

export function optimizeCarpools(
  participants: Person[],
  destLat: number,
  destLng: number
): OptimizeResult {
  const drivers = participants.filter((p) => p.canDrive && p.seats > 0);
  const riders = participants.filter((p) => !p.canDrive);

  if (drivers.length === 0) {
    return { carpools: [], unassigned: riders };
  }

  // Sort drivers by distance to destination (closest first — they have least detour capacity)
  const sortedDrivers = [...drivers].sort(
    (a, b) =>
      distanceKm(a.lat, a.lng, destLat, destLng) -
      distanceKm(b.lat, b.lng, destLat, destLng)
  );

  const unassignedRiders = new Set(riders.map((r) => r.id));
  const carpools: Carpool[] = sortedDrivers.map((d) => ({
    driver: d,
    passengers: [],
    totalDetourKm: 0,
  }));

  // Greedy assignment: for each unassigned rider, find driver with smallest detour
  const riderMap = new Map(riders.map((r) => [r.id, r]));

  for (const riderId of unassignedRiders) {
    const rider = riderMap.get(riderId)!;
    let bestCarpool: Carpool | null = null;
    let bestDetour = Infinity;

    for (const carpool of carpools) {
      if (carpool.passengers.length >= carpool.driver.seats) continue;

      // Detour = extra km compared to direct route
      const directKm = distanceKm(
        carpool.driver.lat,
        carpool.driver.lng,
        destLat,
        destLng
      );

      // Route via rider pickup
      const viaRiderKm =
        distanceKm(carpool.driver.lat, carpool.driver.lng, rider.lat, rider.lng) +
        distanceKm(rider.lat, rider.lng, destLat, destLng);

      const detour = viaRiderKm - directKm;

      if (detour < bestDetour) {
        bestDetour = detour;
        bestCarpool = carpool;
      }
    }

    if (bestCarpool) {
      bestCarpool.passengers.push(rider);
      bestCarpool.totalDetourKm += bestDetour;
      unassignedRiders.delete(riderId);
    }
  }

  const unassigned = [...unassignedRiders].map((id) => riderMap.get(id)!);

  // Drivers who drive alone (no passengers) still get a carpool entry
  return { carpools, unassigned };
}
