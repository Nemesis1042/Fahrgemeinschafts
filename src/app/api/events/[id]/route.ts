import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { eq } from "drizzle-orm";
import { events, participants } from "@/db/schema";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const event = await db.query.events.findFirst({
    where: eq(events.id, id),
    with: { participants: { orderBy: (p, { asc }) => [asc(p.createdAt)] } },
  });

  if (!event) return NextResponse.json({ error: "Nicht gefunden" }, { status: 404 });
  return NextResponse.json(event);
}
