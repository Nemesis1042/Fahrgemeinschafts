import { distanceKm } from "./geocode";

export type Algorithm = "shortest" | "fewest_cars" | "min_max_detour";

export interface Person {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  canDrive: boolean;
  seats: number;
  maxDetourKm: number | null;
  wantsReturn: boolean;
}

export interface Stop {
  person: Person;
  distFromPrev: number;
}

export interface Carpool {
  driver: Person;
  stops: Stop[];
  totalRouteKm: number;
  detourKm: number;
  costPerPerson: number;
}

export interface OptimizeResult {
  carpools: Carpool[];
  unassigned: Person[];
  algorithm: Algorithm;
}

function optimalPickupOrder(
  driver: Person,
  passengers: Person[],
  destLat: number,
  destLng: number
): { stops: Stop[]; totalKm: number } {
  if (passengers.length === 0) {
    return { stops: [], totalKm: distanceKm(driver.lat, driver.lng, destLat, destLng) };
  }
  let remaining = [...passengers];
  const ordered: Person[] = [];
  let curLat = driver.lat, curLng = driver.lng;

  while (remaining.length > 0) {
    let bestIdx = 0, bestDist = Infinity;
    for (let i = 0; i < remaining.length; i++) {
      const d = distanceKm(curLat, curLng, remaining[i].lat, remaining[i].lng);
      if (d < bestDist) { bestDist = d; bestIdx = i; }
    }
    ordered.push(remaining[bestIdx]);
    curLat = remaining[bestIdx].lat;
    curLng = remaining[bestIdx].lng;
    remaining.splice(bestIdx, 1);
  }

  const stops: Stop[] = [];
  let prevLat = driver.lat, prevLng = driver.lng, totalKm = 0;
  for (const p of ordered) {
    const d = distanceKm(prevLat, prevLng, p.lat, p.lng);
    stops.push({ person: p, distFromPrev: d });
    totalKm += d;
    prevLat = p.lat; prevLng = p.lng;
  }
  totalKm += distanceKm(prevLat, prevLng, destLat, destLng);
  return { stops, totalKm };
}

function buildCarpools(
  drivers: Person[],
  assignments: Map<string, Person[]>,
  destLat: number,
  destLng: number,
  costPerKm: number
): Carpool[] {
  return drivers.map((driver) => {
    const passengers = assignments.get(driver.id) ?? [];
    const directKm = distanceKm(driver.lat, driver.lng, destLat, destLng);
    const { stops, totalKm } = optimalPickupOrder(driver, passengers, destLat, destLng);
    const detourKm = Math.max(0, totalKm - directKm);
    const occupants = passengers.length + 1;
    const costPerPerson = Math.round((totalKm * costPerKm / occupants) * 100) / 100;
    return { driver, stops, totalRouteKm: totalKm, detourKm, costPerPerson };
  });
}

function computeDetour(driver: Person, passengers: Person[], rider: Person, destLat: number, destLng: number): number {
  const allPassengers = [...passengers, rider];
  const { totalKm: withRider } = optimalPickupOrder(driver, allPassengers, destLat, destLng);
  const { totalKm: without } = optimalPickupOrder(driver, passengers, destLat, destLng);
  return withRider - without;
}

// ── Algorithm: shortest total detour (greedy) ────────────────────────────────
function algorithmShortest(
  sortedDrivers: Person[], riders: Person[], destLat: number, destLng: number
): Map<string, Person[]> {
  const assignments = new Map<string, Person[]>(sortedDrivers.map(d => [d.id, []]));
  const unassigned = new Set(riders.map(r => r.id));
  const riderMap = new Map(riders.map(r => [r.id, r]));

  for (const riderId of unassigned) {
    const rider = riderMap.get(riderId)!;
    let bestDriverId: string | null = null, bestDetour = Infinity;

    for (const driver of sortedDrivers) {
      const current = assignments.get(driver.id)!;
      if (current.length >= driver.seats) continue;
      const addedDetour = computeDetour(driver, current, rider, destLat, destLng);
      if (driver.maxDetourKm !== null) {
        const { totalKm } = optimalPickupOrder(driver, [...current, rider], destLat, destLng);
        const directKm = distanceKm(driver.lat, driver.lng, destLat, destLng);
        if (totalKm - directKm > driver.maxDetourKm) continue;
      }
      if (addedDetour < bestDetour) { bestDetour = addedDetour; bestDriverId = driver.id; }
    }
    if (bestDriverId) { assignments.get(bestDriverId)!.push(rider); unassigned.delete(riderId); }
  }
  return assignments;
}

// ── Algorithm: fewest cars (pack cars full first) ────────────────────────────
function algorithmFewestCars(
  sortedDrivers: Person[], riders: Person[], destLat: number, destLng: number
): Map<string, Person[]> {
  // Sort drivers by seat capacity descending
  const byCapacity = [...sortedDrivers].sort((a, b) => b.seats - a.seats);
  const assignments = new Map<string, Person[]>(byCapacity.map(d => [d.id, []]));
  let remaining = [...riders];

  for (const driver of byCapacity) {
    if (remaining.length === 0) break;
    const current = assignments.get(driver.id)!;
    // Assign nearest eligible passengers until seats full
    while (current.length < driver.seats && remaining.length > 0) {
      const lastLat = current.length ? current[current.length - 1].lat : driver.lat;
      const lastLng = current.length ? current[current.length - 1].lng : driver.lng;
      const directKm = distanceKm(driver.lat, driver.lng, destLat, destLng);

      // Find the nearest remaining passenger that doesn't violate maxDetourKm
      let bestIdx = -1, bestDist = Infinity;
      for (let i = 0; i < remaining.length; i++) {
        const d = distanceKm(lastLat, lastLng, remaining[i].lat, remaining[i].lng);
        if (d >= bestDist) continue;
        if (driver.maxDetourKm !== null) {
          const { totalKm } = optimalPickupOrder(driver, [...current, remaining[i]], destLat, destLng);
          if (totalKm - directKm > driver.maxDetourKm) continue; // skip for this driver only
        }
        bestDist = d;
        bestIdx = i;
      }
      if (bestIdx === -1) break; // no eligible passenger left for this driver
      current.push(remaining[bestIdx]);
      remaining.splice(bestIdx, 1);
    }
  }
  return assignments;
}

// ── Algorithm: minimize maximum detour ──────────────────────────────────────
function algorithmMinMaxDetour(
  sortedDrivers: Person[], riders: Person[], destLat: number, destLng: number
): Map<string, Person[]> {
  const assignments = new Map<string, Person[]>(sortedDrivers.map(d => [d.id, []]));
  const unassigned = new Set(riders.map(r => r.id));
  const riderMap = new Map(riders.map(r => [r.id, r]));

  for (const riderId of unassigned) {
    const rider = riderMap.get(riderId)!;
    let bestDriverId: string | null = null, bestResultingMaxDetour = Infinity;

    for (const driver of sortedDrivers) {
      const current = assignments.get(driver.id)!;
      if (current.length >= driver.seats) continue;
      const withRider = [...current, rider];
      const { totalKm: newKm } = optimalPickupOrder(driver, withRider, destLat, destLng);
      const directKm = distanceKm(driver.lat, driver.lng, destLat, destLng);
      const newDetour = newKm - directKm;
      if (driver.maxDetourKm !== null && newDetour > driver.maxDetourKm) continue;

      // Max detour if we assign this rider here
      let maxDetour = newDetour;
      for (const other of sortedDrivers) {
        if (other.id === driver.id) continue;
        const otherPassengers = assignments.get(other.id) ?? [];
        const { totalKm } = optimalPickupOrder(other, otherPassengers, destLat, destLng);
        const otherDetour = totalKm - distanceKm(other.lat, other.lng, destLat, destLng);
        maxDetour = Math.max(maxDetour, otherDetour);
      }
      if (maxDetour < bestResultingMaxDetour) { bestResultingMaxDetour = maxDetour; bestDriverId = driver.id; }
    }
    if (bestDriverId) { assignments.get(bestDriverId)!.push(rider); unassigned.delete(riderId); }
  }
  return assignments;
}

// ── Main ─────────────────────────────────────────────────────────────────────
export function optimizeCarpools(
  participants: Person[],
  destLat: number,
  destLng: number,
  costPerKm = 0.20,
  algorithm: Algorithm = "shortest"
): OptimizeResult {
  const drivers = participants.filter(p => p.canDrive && p.seats > 0);
  const riders = participants.filter(p => !p.canDrive);

  if (drivers.length === 0) return { carpools: [], unassigned: riders, algorithm };

  const sortedDrivers = [...drivers].sort(
    (a, b) => distanceKm(a.lat, a.lng, destLat, destLng) - distanceKm(b.lat, b.lng, destLat, destLng)
  );

  const assignments =
    algorithm === "fewest_cars" ? algorithmFewestCars(sortedDrivers, riders, destLat, destLng) :
    algorithm === "min_max_detour" ? algorithmMinMaxDetour(sortedDrivers, riders, destLat, destLng) :
    algorithmShortest(sortedDrivers, riders, destLat, destLng);

  const assignedIds = new Set([...assignments.values()].flat().map(p => p.id));
  const unassigned = riders.filter(r => !assignedIds.has(r.id));
  const carpools = buildCarpools(sortedDrivers, assignments, destLat, destLng, costPerKm);

  return { carpools, unassigned, algorithm };
}
