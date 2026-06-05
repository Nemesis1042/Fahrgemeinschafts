import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { participants } from "@/db/schema";
import { eq, and } from "drizzle-orm";

export async function PATCH(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string; pid: string }> }
) {
  const { id, pid } = await params;
  const existing = await db.query.participants.findFirst({
    where: and(eq(participants.id, pid), eq(participants.eventId, id)),
  });
  if (!existing) return NextResponse.json({ error: "Nicht gefunden" }, { status: 404 });

  await db.update(participants).set({ confirmed: !existing.confirmed }).where(eq(participants.id, pid));
  const updated = await db.query.participants.findFirst({ where: eq(participants.id, pid) });
  return NextResponse.json(updated);
}
