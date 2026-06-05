import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { participants } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { geocodeAddress } from "@/lib/geocode";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; pid: string }> }
) {
  try {
    const { id, pid } = await params;
    const body = await req.json();
    const { name, address, canDrive, seats, lat, lng } = body;

    const existing = await db.query.participants.findFirst({
      where: and(eq(participants.id, pid), eq(participants.eventId, id)),
    });
    if (!existing) {
      return NextResponse.json({ error: "Teilnehmer nicht gefunden" }, { status: 404 });
    }

    const updates: Record<string, unknown> = {};
    if (name !== undefined) updates.name = name;

    if (address !== undefined) {
      updates.address = address;

      if (typeof lat === "number" && typeof lng === "number") {
        // Coords came from autocomplete — use directly, no re-geocode needed
        updates.lat = lat;
        updates.lng = lng;
      } else if (address !== existing.address) {
        // Address changed manually — geocode it
        const geo = await geocodeAddress(address);
        updates.lat = geo?.lat ?? null;
        updates.lng = geo?.lng ?? null;
      }
      // address unchanged and no new coords → keep existing lat/lng
    }

    if (canDrive !== undefined) {
      updates.canDrive = !!canDrive;
      updates.seats = canDrive ? (seats ?? existing.seats ?? 0) : 0;
    } else if (seats !== undefined) {
      updates.seats = seats;
    }

    await db.update(participants).set(updates).where(eq(participants.id, pid));

    const updated = await db.query.participants.findFirst({
      where: eq(participants.id, pid),
    });
    return NextResponse.json(updated);
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Serverfehler" }, { status: 500 });
  }
}
