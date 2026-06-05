import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { events } from "@/db/schema";
import { eq } from "drizzle-orm";
import { optimizeCarpools, Person, Algorithm } from "@/lib/optimize";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const algorithm = (req.nextUrl.searchParams.get("algorithm") ?? "shortest") as Algorithm;

  const event = await db.query.events.findFirst({
    where: eq(events.id, id),
    with: { participants: true },
  });

  if (!event) return NextResponse.json({ error: "Nicht gefunden" }, { status: 404 });
  if (event.destLat == null || event.destLng == null) {
    return NextResponse.json({ error: "Zieladresse konnte nicht geocodiert werden" }, { status: 422 });
  }

  const withCoords = event.participants.filter(p => p.lat != null && p.lng != null);
  const people: Person[] = withCoords.map(p => ({
    id: p.id, name: p.name, address: p.address,
    lat: p.lat!, lng: p.lng!,
    canDrive: p.canDrive, seats: p.seats,
    maxDetourKm: p.maxDetourKm ?? null,
    wantsReturn: p.wantsReturn,
  }));

  const result = optimizeCarpools(people, event.destLat, event.destLng, event.costPerKm, algorithm);
  return NextResponse.json(result);
}
