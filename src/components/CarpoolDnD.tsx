"use client";

import { useState } from "react";
import {
  DndContext, DragEndEvent, DragOverEvent, DragStartEvent,
  PointerSensor, useSensor, useSensors, DragOverlay, closestCenter,
} from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { OptimizeResult, Carpool, Person, Stop } from "@/lib/optimize";

interface Props {
  initial: OptimizeResult;
  destination: string;
  costPerKm: number;
  onExportWhatsApp: (text: string) => void;
}

function mapsUrl(driver: string, stops: string[], dest: string) {
  const wp = stops.length > 0 ? `&waypoints=${stops.map(encodeURIComponent).join("|")}` : "";
  return `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(driver)}&destination=${encodeURIComponent(dest)}${wp}`;
}

function whatsAppText(carpools: Carpool[], unassigned: Person[], destination: string) {
  const lines = [`🚗 *Fahrgemeinschaft*`, `📍 Ziel: ${destination}`, ""];
  carpools.forEach((c, i) => {
    lines.push(`*Auto ${i + 1}: ${c.driver.name}*`);
    c.stops.forEach((s, si) => lines.push(`  ${si + 1}. ${s.person.name}`));
    lines.push(`  🗺️ ${mapsUrl(c.driver.address, c.stops.map(s => s.person.address), destination)}`);
    if (c.costPerPerson > 0) lines.push(`  💶 ~${c.costPerPerson.toFixed(2)} € / Person`);
    lines.push("");
  });
  if (unassigned.length > 0) lines.push(`⚠️ Kein Platz: ${unassigned.map(p => p.name).join(", ")}`);
  return lines.join("\n");
}

function PersonChip({ person, dragging }: { person: Person; dragging?: boolean }) {
  const initials = person.name.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();
  return (
    <div className={`flex items-center gap-2 bg-white border rounded-xl px-3 py-2 shadow-sm select-none transition-opacity ${dragging ? "opacity-50" : ""}`}>
      <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-indigo-400 to-violet-500 flex items-center justify-center text-white text-xs font-bold shrink-0">{initials}</div>
      <span className="text-sm font-medium text-gray-800 truncate max-w-[140px]">{person.name}</span>
    </div>
  );
}

function SortablePassenger({ stop }: { stop: Stop }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: stop.person.id });
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} {...attributes} {...listeners} className="cursor-grab active:cursor-grabbing">
      <PersonChip person={stop.person} dragging={isDragging} />
    </div>
  );
}

interface MutableCarpool {
  driver: Person;
  passengers: Person[];
  confirmed?: boolean;
}

export default function CarpoolDnD({ initial, destination, costPerKm, onExportWhatsApp }: Props) {
  const [cars, setCars] = useState<MutableCarpool[]>(() =>
    initial.carpools.map(c => ({ driver: c.driver, passengers: c.stops.map(s => s.person) }))
  );
  const [unassigned, setUnassigned] = useState<Person[]>(initial.unassigned);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  function findContainer(id: string): "unassigned" | number | null {
    if (unassigned.some(p => p.id === id)) return "unassigned";
    for (let i = 0; i < cars.length; i++) {
      if (cars[i].passengers.some(p => p.id === id)) return i;
    }
    return null;
  }

  function getPerson(id: string): Person | undefined {
    return unassigned.find(p => p.id === id) ?? cars.flatMap(c => c.passengers).find(p => p.id === id);
  }

  function handleDragStart(e: DragStartEvent) { setActiveId(e.active.id as string); }

  function handleDragEnd(e: DragEndEvent) {
    const { active, over } = e;
    setActiveId(null);
    if (!over) return;

    const fromContainer = findContainer(active.id as string);
    const person = getPerson(active.id as string);
    if (!person || fromContainer === null) return;

    const overId = over.id as string;
    // Determine target container
    let toContainer: "unassigned" | number = "unassigned";
    if (overId === "unassigned") toContainer = "unassigned";
    else if (overId.startsWith("car-")) toContainer = parseInt(overId.replace("car-", ""));
    else {
      // Dropped on a passenger — find their container
      const found = findContainer(overId);
      if (found !== null) toContainer = found;
    }

    if (fromContainer === toContainer) return;

    // Check capacity
    if (typeof toContainer === "number") {
      const car = cars[toContainer];
      if (car.passengers.length >= car.driver.seats) return; // full
    }

    // Move person
    setCars(prev => prev.map((c, i) => ({
      ...c,
      passengers: i === fromContainer
        ? c.passengers.filter(p => p.id !== person.id)
        : i === toContainer
          ? [...c.passengers, person]
          : c.passengers,
    })));
    setUnassigned(prev => {
      let next = prev.filter(p => p.id !== person.id);
      if (toContainer === "unassigned") next = [...next, person];
      return next;
    });
  }

  // Recalculate costs
  function calcCost(driver: Person, count: number) {
    const { distanceKm } = require("@/lib/geocode");
    // Rough estimate: direct km * costPerKm / occupants
    return (costPerKm * 10 / (count + 1)).toFixed(2); // placeholder, exact calc needs geocode
  }

  async function confirmDriver(driverId: string, eventId: string) {
    setConfirmingId(driverId);
    const driver = cars.find(c => c.driver.id === driverId)?.driver;
    if (!driver) { setConfirmingId(null); return; }
    // Extract eventId from URL
    const urlEventId = window.location.pathname.split("/event/")[1];
    await fetch(`/api/events/${urlEventId}/participants/${driverId}/confirm`, { method: "PATCH" });
    setCars(prev => prev.map(c => c.driver.id === driverId ? { ...c, confirmed: !c.confirmed } : c));
    setConfirmingId(null);
  }

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
      <div className="mt-6 space-y-3 animate-fade-in">
        <div className="flex items-center gap-2">
          <div className="h-px flex-1 bg-gray-100" />
          <span className="text-xs font-semibold text-gray-400 uppercase tracking-wide">Ergebnis · Drag & Drop zum Anpassen</span>
          <div className="h-px flex-1 bg-gray-100" />
        </div>

        {cars.map((car, i) => {
          const isFull = car.passengers.length >= car.driver.seats;
          const initials = car.driver.name.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();
          const driverUrl = mapsUrl(car.driver.address, car.passengers.map(p => p.address), destination);

          return (
            <div key={car.driver.id} className="rounded-2xl border border-gray-100 bg-white overflow-hidden shadow-sm">
              <div className="flex items-center gap-3 px-4 py-3 bg-gradient-to-r from-emerald-50 to-teal-50 border-b border-emerald-100/60">
                <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-xs font-bold text-white">{initials}</div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-bold text-gray-900 text-sm">{car.driver.name}</p>
                    {car.confirmed && <span className="text-xs font-semibold text-emerald-600 bg-emerald-50 border border-emerald-200 rounded-full px-2 py-0.5">✓ Bestätigt</span>}
                  </div>
                  <p className="text-xs text-gray-400">{car.passengers.length}/{car.driver.seats} Plätze belegt</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => confirmDriver(car.driver.id, "")}
                    disabled={confirmingId === car.driver.id}
                    className={`text-xs font-semibold px-2.5 py-1.5 rounded-lg transition-colors ${car.confirmed ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-200" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}
                  >
                    {car.confirmed ? "✓ Bestätigt" : "Bestätigen"}
                  </button>
                  <a href={driverUrl} target="_blank" rel="noopener noreferrer"
                    className="text-xs font-semibold text-white bg-gradient-to-r from-blue-500 to-indigo-500 rounded-lg px-2.5 py-1.5">
                    🗺️
                  </a>
                </div>
              </div>

              <SortableContext items={car.passengers.map(p => p.id)} strategy={verticalListSortingStrategy}>
                <div id={`car-${i}`} className={`min-h-[52px] p-3 flex flex-wrap gap-2 transition-colors ${isFull ? "bg-red-50/40" : "bg-white"}`}>
                  {car.passengers.length === 0 ? (
                    <p className="text-xs text-gray-300 self-center pl-1">Leer — hierher ziehen</p>
                  ) : (
                    car.passengers.map(p => (
                      <SortablePassenger key={p.id} stop={{ person: p, distFromPrev: 0 }} />
                    ))
                  )}
                </div>
              </SortableContext>
              {isFull && <p className="text-xs text-red-400 text-center pb-2">Auto voll</p>}
            </div>
          );
        })}

        {unassigned.length > 0 && (
          <div id="unassigned" className="rounded-2xl border-2 border-dashed border-amber-200 bg-amber-50/50 p-3">
            <p className="text-xs font-semibold text-amber-700 mb-2">Nicht zugeordnet — auf ein Auto ziehen:</p>
            <SortableContext items={unassigned.map(p => p.id)} strategy={verticalListSortingStrategy}>
              <div className="flex flex-wrap gap-2">
                {unassigned.map(p => <SortablePassenger key={p.id} stop={{ person: p, distFromPrev: 0 }} />)}
              </div>
            </SortableContext>
          </div>
        )}

        <button
          onClick={() => onExportWhatsApp(whatsAppText(
            cars.map(c => ({
              driver: c.driver,
              stops: c.passengers.map(p => ({ person: p, distFromPrev: 0 })),
              totalRouteKm: 0, detourKm: 0, costPerPerson: 0,
            })),
            unassigned,
            destination
          ))}
          className="w-full flex items-center justify-center gap-2 bg-[#25D366] hover:bg-[#1da851] text-white font-bold py-3 rounded-xl transition-colors"
        >
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
          WhatsApp teilen
        </button>

        <div className="rounded-2xl bg-indigo-50 border border-indigo-100 px-4 py-3 text-xs text-indigo-600 font-medium flex items-center gap-2">
          <span>✦</span>
          <span>{cars.length} Auto{cars.length !== 1 ? "s" : ""} · {cars.reduce((s, c) => s + c.passengers.length, 0)} Mitfahrer · {unassigned.length > 0 ? `${unassigned.length} ohne Platz` : "alle zugeordnet"}</span>
        </div>
      </div>

      <DragOverlay>
        {activeId ? <PersonChip person={getPerson(activeId)!} /> : null}
      </DragOverlay>
    </DndContext>
  );
}
