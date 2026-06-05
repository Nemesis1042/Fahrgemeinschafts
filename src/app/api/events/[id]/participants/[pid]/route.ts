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
    const { name, address, canDrive, seats } = body;

    const existing = await db.query.participants.findFirst({
      where: and(eq(participants.id, pid), eq(participants.eventId, id)),
    });
    if (!existing) {
      return NextResponse.json({ error: "Teilnehmer nicht gefunden" }, { status: 404 });
    }

    // Re-geocode only if address changed
    let lat = existing.lat;
    let lng = existing.lng;
    if (address !== undefined && address !== existing.address) {
      const geo = await geocodeAddress(address);
      lat = geo?.lat ?? null;
      lng = geo?.lng ?? null;
    }

    const updates: Record<string, unknown> = {};
    if (name !== undefined) updates.name = name;
    if (address !== undefined) updates.address = address;
    if (address !== undefined) { updates.lat = lat; updates.lng = lng; }
    if (canDrive !== undefined) updates.canDrive = !!canDrive;
    if (seats !== undefined) updates.seats = canDrive ? (seats ?? 0) : 0;
    // If canDrive changed to false, reset seats
    if (canDrive === false) updates.seats = 0;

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
