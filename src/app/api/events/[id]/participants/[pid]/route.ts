import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { events, participants } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { geocodeAddress } from "@/lib/geocode";

/** Check admin PIN if the event has one. Returns a 403 Response on failure, null on success. */
async function checkPin(eventId: string, providedPin: string | undefined): Promise<NextResponse | null> {
  const event = await db.query.events.findFirst({ where: eq(events.id, eventId) });
  if (!event) return NextResponse.json({ error: "Event nicht gefunden" }, { status: 404 });
  if (event.adminPin && event.adminPin !== providedPin) {
    return NextResponse.json({ error: "Falscher Admin-PIN" }, { status: 403 });
  }
  return null;
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; pid: string }> }
) {
  try {
    const { id, pid } = await params;
    const body = await req.json();
    const { name, address, canDrive, seats, lat, lng, wantsReturn, maxDetourKm, adminPin } = body;

    const pinError = await checkPin(id, adminPin);
    if (pinError) return pinError;

    const existing = await db.query.participants.findFirst({
      where: and(eq(participants.id, pid), eq(participants.eventId, id)),
    });
    if (!existing) return NextResponse.json({ error: "Teilnehmer nicht gefunden" }, { status: 404 });

    const updates: Record<string, unknown> = {};
    if (name !== undefined) updates.name = name;
    if (wantsReturn !== undefined) updates.wantsReturn = !!wantsReturn;

    if (address !== undefined) {
      updates.address = address;
      if (typeof lat === "number" && typeof lng === "number") {
        updates.lat = lat;
        updates.lng = lng;
      } else if (address !== existing.address) {
        const geo = await geocodeAddress(address);
        updates.lat = geo?.lat ?? null;
        updates.lng = geo?.lng ?? null;
      }
    }

    if (canDrive !== undefined) {
      updates.canDrive = !!canDrive;
      updates.seats = canDrive ? (seats ?? existing.seats ?? 0) : 0;
      updates.maxDetourKm = canDrive && typeof maxDetourKm === "number" ? maxDetourKm : null;
    } else if (seats !== undefined) {
      updates.seats = seats;
    }
    if (maxDetourKm !== undefined && canDrive !== false) {
      updates.maxDetourKm = typeof maxDetourKm === "number" ? maxDetourKm : null;
    }

    await db.update(participants).set(updates).where(eq(participants.id, pid));
    const updated = await db.query.participants.findFirst({ where: eq(participants.id, pid) });
    return NextResponse.json(updated);
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Serverfehler" }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; pid: string }> }
) {
  try {
    const { id, pid } = await params;

    // PIN check — body is optional (DELETE without body still works for PIN-less events)
    let adminPin: string | undefined;
    try {
      const body = await req.json();
      adminPin = body?.adminPin;
    } catch { /* no body — allowed */ }

    const pinError = await checkPin(id, adminPin);
    if (pinError) return pinError;

    const existing = await db.query.participants.findFirst({
      where: and(eq(participants.id, pid), eq(participants.eventId, id)),
    });
    if (!existing) return NextResponse.json({ error: "Teilnehmer nicht gefunden" }, { status: 404 });
    await db.delete(participants).where(eq(participants.id, pid));
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Serverfehler" }, { status: 500 });
  }
}
