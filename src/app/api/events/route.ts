import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { events } from "@/db/schema";
import { geocodeAddress } from "@/lib/geocode";
import { nanoid } from "nanoid";

export async function POST(req: NextRequest) {
  try {
    const { name, destination, date, lat, lng, adminPin, costPerKm } = await req.json();
    if (!name || !destination) {
      return NextResponse.json({ error: "Name und Ziel sind erforderlich" }, { status: 400 });
    }

    let destLat: number | null = typeof lat === "number" ? lat : null;
    let destLng: number | null = typeof lng === "number" ? lng : null;
    if (destLat === null || destLng === null) {
      const geo = await geocodeAddress(destination);
      destLat = geo?.lat ?? null;
      destLng = geo?.lng ?? null;
    }

    const id = nanoid();
    const inviteCode = nanoid(8);

    await db.insert(events).values({
      id,
      name,
      destination,
      destLat,
      destLng,
      date: date ?? null,
      inviteCode,
      adminPin: adminPin?.trim() || null,
      costPerKm: typeof costPerKm === "number" ? costPerKm : 0.20,
      createdAt: new Date().toISOString(),
    });

    const event = await db.query.events.findFirst({ where: (e, { eq }) => eq(e.id, id) });
    return NextResponse.json(event, { status: 201 });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Serverfehler" }, { status: 500 });
  }
}
