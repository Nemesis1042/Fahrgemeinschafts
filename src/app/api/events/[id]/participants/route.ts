import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { participants, events } from "@/db/schema";
import { geocodeAddress } from "@/lib/geocode";
import { eq } from "drizzle-orm";
import { nanoid } from "nanoid";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { name, address, canDrive, seats, lat, lng, wantsReturn, maxDetourKm } = await req.json();

    if (!name || !address) {
      return NextResponse.json({ error: "Name und Adresse sind erforderlich" }, { status: 400 });
    }

    const event = await db.query.events.findFirst({ where: eq(events.id, id) });
    if (!event) return NextResponse.json({ error: "Event nicht gefunden" }, { status: 404 });

    let resolvedLat: number | null = typeof lat === "number" ? lat : null;
    let resolvedLng: number | null = typeof lng === "number" ? lng : null;
    if (resolvedLat === null || resolvedLng === null) {
      const geo = await geocodeAddress(address);
      resolvedLat = geo?.lat ?? null;
      resolvedLng = geo?.lng ?? null;
    }

    const pid = nanoid();
    await db.insert(participants).values({
      id: pid,
      eventId: id,
      name,
      address,
      lat: resolvedLat,
      lng: resolvedLng,
      canDrive: !!canDrive,
      seats: canDrive ? (seats ?? 0) : 0,
      maxDetourKm: canDrive && typeof maxDetourKm === "number" ? maxDetourKm : null,
      wantsReturn: !!wantsReturn,
      createdAt: new Date().toISOString(),
    });

    const participant = await db.query.participants.findFirst({ where: eq(participants.id, pid) });
    return NextResponse.json(participant, { status: 201 });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Serverfehler" }, { status: 500 });
  }
}
