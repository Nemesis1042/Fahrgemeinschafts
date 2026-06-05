import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { events } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  const { code } = await params;
  const event = await db.query.events.findFirst({ where: eq(events.inviteCode, code) });
  if (!event) return NextResponse.json({ error: "Einladung nicht gefunden" }, { status: 404 });
  return NextResponse.json({ eventId: event.id });
}
