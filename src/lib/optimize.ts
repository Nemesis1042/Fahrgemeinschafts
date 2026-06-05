import { distanceKm } from "./geocode";

export interface Person {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  canDrive: boolean;
  seats: number;
  wantsReturn: boolean;
}

export interface Stop {
  person: Person;
  distFromPrev: number;
}

export interface Carpool {
  driver: Person;
  /** Passengers in optimal pickup order */
  stops: Stop[];
  totalRouteKm: number;
  detourKm: number;
  costPerPerson: number;
}

export interface OptimizeResult {
  carpools: Carpool[];
  unassigned: Person[];
}

/** Nearest-neighbour TSP: starting at driver, visit all passengers, end at destination */
function optimalPickupOrder(
  driver: Person,
  passengers: Person[],
  destLat: number,
  destLng: number
): { stops: Stop[]; totalKm: number } {
  if (passengers.length === 0) {
    const directKm = distanceKm(driver.lat, driver.lng, destLat, destLng);
    return { stops: [], totalKm: directKm };
  }

  let remaining = [...passengers];
  const ordered: Person[] = [];
  let curLat = driver.lat;
  let curLng = driver.lng;

  while (remaining.length > 0) {
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < remaining.length; i++) {
      const d = distanceKm(curLat, curLng, remaining[i].lat, remaining[i].lng);
      if (d < bestDist) { bestDist = d; bestIdx = i; }
    }
    ordered.push(remaining[bestIdx]);
    curLat = remaining[bestIdx].lat;
    curLng = remaining[bestIdx].lng;
    remaining.splice(bestIdx, 1);
  }

  // Build stops with distance from previous point
  const stops: Stop[] = [];
  let prevLat = driver.lat;
  let prevLng = driver.lng;
  let totalKm = 0;

  for (const p of ordered) {
    const d = distanceKm(prevLat, prevLng, p.lat, p.lng);
    stops.push({ person: p, distFromPrev: d });
    totalKm += d;
    prevLat = p.lat;
    prevLng = p.lng;
  }
  totalKm += distanceKm(prevLat, prevLng, destLat, destLng);

  return { stops, totalKm };
}

export function optimizeCarpools(
  participants: Person[],
  destLat: number,
  destLng: number,
  costPerKm: number = 0.20
): OptimizeResult {
  const drivers = participants.filter((p) => p.canDrive && p.seats > 0);
  const riders = participants.filter((p) => !p.canDrive);

  if (drivers.length === 0) {
    return { carpools: [], unassigned: riders };
  }

  // Sort drivers by distance to destination (closest first)
  const sortedDrivers = [...drivers].sort(
    (a, b) => distanceKm(a.lat, a.lng, destLat, destLng) - distanceKm(b.lat, b.lng, destLat, destLng)
  );

  const assignedPassengers = new Map<string, Person[]>(sortedDrivers.map(d => [d.id, []]));
  const unassignedRiders = new Set(riders.map(r => r.id));
  const riderMap = new Map(riders.map(r => [r.id, r]));

  // Greedy: assign each rider to driver with smallest detour
  for (const riderId of unassignedRiders) {
    const rider = riderMap.get(riderId)!;
    let bestDriverId: string | null = null;
    let bestDetour = Infinity;

    for (const driver of sortedDrivers) {
      const currentPassengers = assignedPassengers.get(driver.id)!;
      if (currentPassengers.length >= driver.seats) continue;

      const directKm = distanceKm(driver.lat, driver.lng, destLat, destLng);
      const viaKm =
        distanceKm(driver.lat, driver.lng, rider.lat, rider.lng) +
        distanceKm(rider.lat, rider.lng, destLat, destLng);

      const detour = viaKm - directKm;
      if (detour < bestDetour) { bestDetour = detour; bestDriverId = driver.id; }
    }

    if (bestDriverId) {
      assignedPassengers.get(bestDriverId)!.push(rider);
      unassignedRiders.delete(riderId);
    }
  }

  const carpools: Carpool[] = sortedDrivers.map((driver) => {
    const passengers = assignedPassengers.get(driver.id)!;
    const directKm = distanceKm(driver.lat, driver.lng, destLat, destLng);
    const { stops, totalKm } = optimalPickupOrder(driver, passengers, destLat, destLng);
    const detourKm = Math.max(0, totalKm - directKm);
    const occupants = passengers.length + 1;
    const costPerPerson = Math.round((totalKm * costPerKm / occupants) * 100) / 100;

    return { driver, stops, totalRouteKm: totalKm, detourKm, costPerPerson };
  });

  const unassigned = [...unassignedRiders].map(id => riderMap.get(id)!);
  return { carpools, unassigned };
}
