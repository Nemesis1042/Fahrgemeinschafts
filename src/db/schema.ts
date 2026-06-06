import { sqliteTable, text, real, integer } from "drizzle-orm/sqlite-core";
import { relations } from "drizzle-orm";

export const events = sqliteTable("events", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  destination: text("destination").notNull(),
  destLat: real("dest_lat"),
  destLng: real("dest_lng"),
  date: text("date"),
  inviteCode: text("invite_code").notNull().unique(),
  adminPin: text("admin_pin"),
  costPerKm: real("cost_per_km").notNull().default(0.20),
  createdAt: text("created_at").notNull(),
});

export const participants = sqliteTable("participants", {
  id: text("id").primaryKey(),
  eventId: text("event_id")
    .notNull()
    .references(() => events.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  address: text("address").notNull(),
  lat: real("lat"),
  lng: real("lng"),
  canDrive: integer("can_drive", { mode: "boolean" }).notNull().default(false),
  seats: integer("seats").notNull().default(0),
  maxDetourKm: real("max_detour_km"),
  wantsReturn: integer("wants_return", { mode: "boolean" }).notNull().default(false),
  confirmed: integer("confirmed", { mode: "boolean" }).notNull().default(false),
  createdAt: text("created_at").notNull(),
});

export const eventsRelations = relations(events, ({ many }) => ({
  participants: many(participants),
}));

export const participantsRelations = relations(participants, ({ one }) => ({
  event: one(events, { fields: [participants.eventId], references: [events.id] }),
}));

export type Event = typeof events.$inferSelect;
export type Participant = typeof participants.$inferSelect;
