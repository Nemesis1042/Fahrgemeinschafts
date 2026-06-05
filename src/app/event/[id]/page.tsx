"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { OptimizeResult } from "@/lib/optimize";
import AddressInput, { SelectedLocation } from "@/components/AddressInput";

interface Participant {
  id: string;
  name: string;
  address: string;
  canDrive: boolean;
  seats: number;
  lat: number | null;
  lng: number | null;
}

interface Event {
  id: string;
  name: string;
  destination: string;
  date: string | null;
  inviteCode: string;
  destLat: number | null;
  destLng: number | null;
  participants: Participant[];
}

function InitialAvatar({ name, driver }: { name: string; driver: boolean }) {
  const initials = name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  return (
    <div className={`w-10 h-10 rounded-2xl flex items-center justify-center text-sm font-bold text-white shrink-0 shadow-sm ${driver ? "bg-gradient-to-br from-emerald-400 to-teal-500" : "bg-gradient-to-br from-indigo-400 to-violet-500"}`}>
      {initials}
    </div>
  );
}

function InitialAvatarSmall({ name, driver }: { name: string; driver: boolean }) {
  const initials = name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  return (
    <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold text-white shrink-0 ${driver ? "bg-gradient-to-br from-emerald-400 to-teal-500" : "bg-gradient-to-br from-indigo-400 to-violet-500"}`}>
      {initials}
    </div>
  );
}

// ── Edit Modal ──────────────────────────────────────────────────────────────

interface EditModalProps {
  eventId: string;
  participant: Participant;
  onClose: () => void;
  onSaved: () => void;
}

function EditModal({ eventId, participant: p, onClose, onSaved }: EditModalProps) {
  const [name, setName] = useState(p.name);
  const [address, setAddress] = useState(p.address);
  const [addressCoords, setAddressCoords] = useState<{ lat: number; lng: number } | null>(
    p.lat !== null && p.lng !== null ? { lat: p.lat, lng: p.lng } : null
  );
  const [canDrive, setCanDrive] = useState(p.canDrive);
  const [seats, setSeats] = useState(p.seats || 3);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [geocodeStatus, setGeocodeStatus] = useState<"ok" | "failed" | null>(
    p.lat === null ? "failed" : null
  );

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const res = await fetch(`/api/events/${eventId}/participants/${p.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          address,
          canDrive,
          seats: canDrive ? seats : 0,
          lat: addressCoords?.lat,
          lng: addressCoords?.lng,
        }),
      });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || "Fehler beim Speichern");
      }
      const updated = await res.json();
      setGeocodeStatus(updated.lat === null ? "failed" : "ok");
      if (updated.lat !== null) {
        onSaved();
        onClose();
      } else {
        setSaving(false);
        setError("Die Adresse konnte nicht gefunden werden. Bitte genauer eingeben (z.B. mit Straße, Hausnummer und Stadt).");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unbekannter Fehler");
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/30 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="relative glass rounded-3xl shadow-2xl border border-white/80 w-full max-w-md animate-fade-in overflow-hidden">
        <div className="h-1 bg-gradient-to-r from-indigo-500 via-violet-500 to-purple-500" />

        <div className="p-6">
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-3">
              <InitialAvatar name={p.name} driver={p.canDrive} />
              <div>
                <h2 className="text-base font-bold text-gray-900">Angaben bearbeiten</h2>
                <p className="text-xs text-gray-400">{p.name}</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-xl bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-500 transition-colors"
            >
              ✕
            </button>
          </div>

          {/* Geocode error banner */}
          {geocodeStatus === "failed" && (
            <div className="flex items-start gap-2.5 bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3 mb-5">
              <span className="text-lg mt-px">📍</span>
              <div>
                <p className="text-sm font-semibold text-amber-800">Adresse nicht gefunden</p>
                <p className="text-xs text-amber-600 mt-0.5">
                  Die eingegebene Adresse konnte nicht auf der Karte gefunden werden. Bitte gib sie genauer ein — z.B. mit Straße, Hausnummer und Stadt.
                </p>
              </div>
            </div>
          )}

          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1">
              <label className="block text-sm font-semibold text-gray-700">Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full border border-gray-200 bg-white/70 rounded-xl px-4 py-3 text-gray-900 placeholder-gray-400 transition-all"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-sm font-semibold text-gray-700">Adresse</label>
              {geocodeStatus === "failed" && (
                <p className="text-xs text-amber-600 font-medium">⚠️ Bitte genauer eingeben</p>
              )}
              <AddressInput
                value={address}
                onChange={(v) => { setAddress(v); setGeocodeStatus(null); setAddressCoords(null); }}
                onLocationSelect={(loc: SelectedLocation) => {
                  setAddress(loc.address);
                  setAddressCoords(loc);
                  setGeocodeStatus(null);
                }}
                placeholder="Straße, Hausnr., PLZ Stadt"
                required
                hasError={geocodeStatus === "failed"}
                confirmed={addressCoords !== null && geocodeStatus !== "failed"}
              />
            </div>

            {/* Driver toggle */}
            <div className={`rounded-2xl border-2 transition-all ${canDrive ? "border-emerald-300 bg-emerald-50/60" : "border-gray-200 bg-gray-50/60"}`}>
              <label className="flex items-center gap-4 cursor-pointer px-4 py-3.5">
                <div className="relative" onClick={() => setCanDrive(!canDrive)}>
                  <div className={`w-11 h-6 rounded-full transition-all ${canDrive ? "bg-emerald-500" : "bg-gray-300"}`}>
                    <div className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all ${canDrive ? "left-5.5" : "left-0.5"}`} />
                  </div>
                </div>
                <div>
                  <p className={`font-bold text-sm ${canDrive ? "text-emerald-800" : "text-gray-700"}`}>
                    Ich kann fahren 🚗
                  </p>
                  <p className="text-xs text-gray-400">Ich habe ein Auto</p>
                </div>
              </label>

              {canDrive && (
                <div className="px-4 pb-4 border-t border-emerald-200/60 pt-3">
                  <p className="text-xs font-semibold text-emerald-800 mb-2.5">Mitfahrer-Kapazität</p>
                  <div className="flex items-center gap-4">
                    <button type="button" onClick={() => setSeats(Math.max(1, seats - 1))}
                      className="w-9 h-9 rounded-xl bg-white border border-emerald-200 hover:bg-emerald-50 text-emerald-700 font-bold text-lg flex items-center justify-center transition-colors shadow-sm">
                      −
                    </button>
                    <div className="flex-1 text-center">
                      <span className="text-3xl font-extrabold text-emerald-700">{seats}</span>
                      <span className="text-sm text-emerald-500 ml-1.5">Personen</span>
                    </div>
                    <button type="button" onClick={() => setSeats(Math.min(8, seats + 1))}
                      className="w-9 h-9 rounded-xl bg-white border border-emerald-200 hover:bg-emerald-50 text-emerald-700 font-bold text-lg flex items-center justify-center transition-colors shadow-sm">
                      +
                    </button>
                  </div>
                </div>
              )}
            </div>

            {error && (
              <div className="flex items-start gap-2 bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm">
                <span>⚠️</span><span>{error}</span>
              </div>
            )}

            <div className="flex gap-3 pt-1">
              <button type="button" onClick={onClose}
                className="flex-1 border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 font-semibold py-3 rounded-xl transition-colors">
                Abbrechen
              </button>
              <button type="submit" disabled={saving}
                className="flex-1 btn-primary text-white font-bold py-3 rounded-xl disabled:opacity-60 flex items-center justify-center gap-2">
                {saving ? (
                  <><span className="inline-block w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />Speichern…</>
                ) : "Speichern"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

// ── Main Page ───────────────────────────────────────────────────────────────

export default function EventPage() {
  const { id } = useParams<{ id: string }>();
  const [event, setEvent] = useState<Event | null>(null);
  const [result, setResult] = useState<OptimizeResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [optimizing, setOptimizing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [editingParticipant, setEditingParticipant] = useState<Participant | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/events/${id}`);
    if (res.ok) setEvent(await res.json());
    setLoading(false);
  }, [id]);

  useEffect(() => {
    load();
    const interval = setInterval(load, 10000);
    return () => clearInterval(interval);
  }, [load]);

  async function optimize() {
    setOptimizing(true);
    const res = await fetch(`/api/events/${id}/optimize`);
    if (res.ok) setResult(await res.json());
    setOptimizing(false);
  }

  function copyInviteLink() {
    if (!event) return;
    const url = `${window.location.origin}/join/${event.inviteCode}`;
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    });
  }

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-gray-400">
          <div className="w-8 h-8 border-2 border-indigo-200 border-t-indigo-500 rounded-full animate-spin" />
          <span className="text-sm">Lade Event…</span>
        </div>
      </main>
    );
  }

  if (!event) {
    return (
      <main className="min-h-screen flex items-center justify-center p-4">
        <div className="glass rounded-3xl shadow-xl border border-white/80 p-10 text-center max-w-sm">
          <div className="text-5xl mb-4">🔍</div>
          <h2 className="text-lg font-bold text-gray-900 mb-1">Event nicht gefunden</h2>
          <p className="text-gray-400 text-sm mb-6">Dieser Link ist ungültig oder abgelaufen.</p>
          <Link href="/" className="btn-primary text-white text-sm font-semibold px-5 py-2.5 rounded-xl inline-block">
            Zurück zur Startseite
          </Link>
        </div>
      </main>
    );
  }

  const inviteUrl = typeof window !== "undefined"
    ? `${window.location.origin}/join/${event.inviteCode}`
    : `/join/${event.inviteCode}`;

  const driverCount = event.participants.filter(p => p.canDrive).length;
  const riderCount = event.participants.filter(p => !p.canDrive).length;
  const totalSeats = event.participants.filter(p => p.canDrive).reduce((s, p) => s + p.seats, 0);
  const geocodedCount = event.participants.filter(p => p.lat !== null).length;
  const hasGeoIssues = geocodedCount < event.participants.length;

  return (
    <>
      {editingParticipant && (
        <EditModal
          eventId={id}
          participant={editingParticipant}
          onClose={() => setEditingParticipant(null)}
          onSaved={() => { setEditingParticipant(null); load(); setResult(null); }}
        />
      )}

      <main className="min-h-screen p-4 relative overflow-hidden">
        {/* Background */}
        <div className="pointer-events-none fixed inset-0 -z-10">
          <div className="absolute -top-32 -left-32 w-80 h-80 rounded-full bg-indigo-200/40 blur-3xl" />
          <div className="absolute -bottom-32 -right-32 w-80 h-80 rounded-full bg-violet-200/40 blur-3xl" />
        </div>

        <div className="max-w-2xl mx-auto space-y-5 animate-fade-in">
          {/* Header card */}
          <div className="glass rounded-3xl shadow-xl border border-white/80 overflow-hidden">
            <div className="h-1.5 bg-gradient-to-r from-indigo-500 via-violet-500 to-purple-500" />
            <div className="p-6 pb-5">
              <Link href="/" className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-500 hover:text-indigo-700 mb-4 transition-colors">
                ← Startseite
              </Link>

              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <h1 className="text-2xl font-extrabold text-gray-900 leading-tight">{event.name}</h1>
                  <div className="flex items-center gap-1.5 mt-1.5">
                    <span className="text-gray-400 text-sm">📍</span>
                    <span className="text-gray-500 text-sm truncate">{event.destination}</span>
                  </div>
                  {event.date && (
                    <div className="flex items-center gap-1.5 mt-1">
                      <span className="text-gray-400 text-sm">📅</span>
                      <span className="text-gray-500 text-sm">
                        {new Date(event.date).toLocaleString("de-DE", { dateStyle: "medium", timeStyle: "short" })}
                      </span>
                    </div>
                  )}
                </div>
                <div className="shrink-0 flex gap-3">
                  <div className="text-center">
                    <div className="text-2xl font-bold text-emerald-600">{driverCount}</div>
                    <div className="text-xs text-gray-400">Fahrer</div>
                  </div>
                  <div className="w-px bg-gray-100" />
                  <div className="text-center">
                    <div className="text-2xl font-bold text-indigo-600">{riderCount}</div>
                    <div className="text-xs text-gray-400">Mitfahrer</div>
                  </div>
                  <div className="w-px bg-gray-100" />
                  <div className="text-center">
                    <div className="text-2xl font-bold text-violet-600">{totalSeats}</div>
                    <div className="text-xs text-gray-400">Plätze</div>
                  </div>
                </div>
              </div>

              {/* Invite section */}
              <div className="mt-5 p-4 bg-indigo-50/80 rounded-2xl border border-indigo-100">
                <p className="text-xs font-semibold text-indigo-700 uppercase tracking-wide mb-2.5">
                  Einladungslink teilen
                </p>
                <div className="flex gap-2">
                  <input
                    readOnly
                    value={inviteUrl}
                    className="flex-1 text-sm bg-white border border-indigo-200/70 rounded-xl px-3.5 py-2 text-gray-600 truncate focus:outline-none"
                  />
                  <button
                    onClick={copyInviteLink}
                    className={`shrink-0 text-sm font-semibold px-4 py-2 rounded-xl transition-all ${copied ? "bg-emerald-500 text-white" : "btn-primary text-white"}`}
                  >
                    {copied ? "✓ Kopiert" : "Kopieren"}
                  </button>
                </div>
                <p className="text-xs text-indigo-400 mt-1.5">
                  Code: <span className="font-bold text-indigo-600 tracking-widest">{event.inviteCode}</span>
                </p>
              </div>
            </div>
          </div>

          {/* Participants */}
          <div className="glass rounded-3xl shadow-xl border border-white/80 p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-base font-bold text-gray-900">
                Teilnehmer
                <span className="ml-2 text-sm font-semibold text-gray-400 bg-gray-100 rounded-full px-2.5 py-0.5">
                  {event.participants.length}
                </span>
              </h2>
              <button onClick={load} className="text-xs font-medium text-indigo-500 hover:text-indigo-700 transition-colors flex items-center gap-1">
                ↺ Aktualisieren
              </button>
            </div>

            {event.participants.length === 0 ? (
              <div className="text-center py-10">
                <div className="text-4xl mb-3">👥</div>
                <p className="text-gray-400 text-sm">Noch niemand eingetragen.</p>
                <p className="text-gray-400 text-sm">Teile den Einladungslink!</p>
              </div>
            ) : (
              <ul className="space-y-2.5">
                {event.participants.map((p) => (
                  <li key={p.id} className={`flex items-center gap-3 p-3 rounded-2xl transition-colors ${p.lat === null ? "bg-amber-50/80 hover:bg-amber-100/60 border border-amber-200/60" : "bg-gray-50/80 hover:bg-gray-100/60"}`}>
                    <InitialAvatar name={p.name} driver={p.canDrive} />
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-gray-900 text-sm leading-tight">{p.name}</p>
                      <p className="text-xs text-gray-400 truncate mt-0.5">{p.address}</p>
                      {p.lat === null && (
                        <p className="text-xs text-amber-600 font-medium mt-0.5">
                          ⚠️ Adresse nicht erkannt — bitte korrigieren
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {p.canDrive ? (
                        <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-2.5 py-1">
                          🚗 {p.seats} Plätze
                        </span>
                      ) : (
                        <span className="text-xs font-semibold text-indigo-600 bg-indigo-50 border border-indigo-200 rounded-full px-2.5 py-1">
                          Mitfahrer
                        </span>
                      )}
                      {/* Edit button */}
                      <button
                        onClick={() => setEditingParticipant(p)}
                        title="Angaben bearbeiten"
                        className={`w-8 h-8 rounded-xl flex items-center justify-center text-sm transition-colors ${
                          p.lat === null
                            ? "bg-amber-100 hover:bg-amber-200 text-amber-700"
                            : "bg-gray-100 hover:bg-gray-200 text-gray-500"
                        }`}
                      >
                        ✏️
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Optimize */}
          {event.participants.length >= 2 && (
            <div className="glass rounded-3xl shadow-xl border border-white/80 p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-white text-lg shadow-sm">
                  ✦
                </div>
                <div>
                  <h2 className="text-base font-bold text-gray-900">Optimale Aufteilung</h2>
                  <p className="text-xs text-gray-400">Minimiert die Gesamtfahrstrecke</p>
                </div>
              </div>

              {hasGeoIssues && (
                <div className="flex items-start gap-2.5 bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3 mb-4">
                  <span className="text-base mt-px">⚠️</span>
                  <div>
                    <p className="text-sm font-semibold text-amber-800">
                      {event.participants.length - geocodedCount} Adresse{event.participants.length - geocodedCount !== 1 ? "n" : ""} nicht erkannt
                    </p>
                    <p className="text-xs text-amber-600 mt-0.5">
                      Klicke auf ✏️ neben dem Namen um die Adresse zu korrigieren.
                    </p>
                  </div>
                </div>
              )}

              <button
                onClick={optimize}
                disabled={optimizing}
                className="btn-success w-full text-white font-bold py-3.5 rounded-xl disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {optimizing ? (
                  <><span className="inline-block w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />Berechne…</>
                ) : (
                  "Fahrgemeinschaften berechnen →"
                )}
              </button>

              {result && <CarpoolResult result={result} destination={event.destination} />}
            </div>
          )}
        </div>
      </main>
    </>
  );
}

// ── Maps Route URL ──────────────────────────────────────────────────────────

function mapsRouteUrl(
  driverAddress: string,
  passengerAddresses: string[],
  destination: string
): string {
  const base = "https://www.google.com/maps/dir/?api=1";
  const origin = `&origin=${encodeURIComponent(driverAddress)}`;
  const dest = `&destination=${encodeURIComponent(destination)}`;
  const waypoints =
    passengerAddresses.length > 0
      ? `&waypoints=${passengerAddresses.map(encodeURIComponent).join("|")}`
      : "";
  return base + origin + dest + waypoints;
}

// ── Carpool Result ──────────────────────────────────────────────────────────

function CarpoolResult({ result, destination }: { result: OptimizeResult; destination: string }) {
  return (
    <div className="mt-6 space-y-3 animate-fade-in">
      <div className="flex items-center gap-2">
        <div className="h-px flex-1 bg-gray-100" />
        <span className="text-xs font-semibold text-gray-400 uppercase tracking-wide">Ergebnis</span>
        <div className="h-px flex-1 bg-gray-100" />
      </div>

      {result.carpools.map((c, i) => {
        const mapsUrl = mapsRouteUrl(
          c.driver.address,
          c.passengers.map(p => p.address),
          destination
        );
        return (
        <div key={i} className="rounded-2xl border border-gray-100 bg-white overflow-hidden shadow-sm">
          <div className="flex items-center gap-3 px-4 py-3 bg-gradient-to-r from-emerald-50 to-teal-50 border-b border-emerald-100/60">
            <InitialAvatarSmall name={c.driver.name} driver={true} />
            <div className="flex-1 min-w-0">
              <p className="font-bold text-gray-900 text-sm leading-tight">{c.driver.name}</p>
              <p className="text-xs text-gray-400 truncate">{c.driver.address}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {c.totalDetourKm > 0.1 ? (
                <span className="text-xs font-medium text-teal-600 bg-teal-50 border border-teal-200 rounded-full px-2 py-0.5">
                  +{c.totalDetourKm.toFixed(1)} km
                </span>
              ) : (
                <span className="text-xs font-medium text-gray-400">Direktroute</span>
              )}
              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                title="Route in Google Maps öffnen"
                className="flex items-center gap-1 text-xs font-semibold text-white bg-gradient-to-r from-blue-500 to-indigo-500 hover:from-blue-600 hover:to-indigo-600 rounded-lg px-2.5 py-1 transition-all shadow-sm hover:shadow-md"
              >
                🗺️ Route
              </a>
            </div>
          </div>
          {c.passengers.length === 0 ? (
            <div className="px-4 py-2.5 text-xs text-gray-400 flex items-center gap-2">
              <span className="text-gray-300">—</span> Fährt alleine
            </div>
          ) : (
            <ul className="divide-y divide-gray-50">
              {c.passengers.map((p) => (
                <li key={p.id} className="flex items-center gap-3 px-4 py-2.5">
                  <div className="w-5 flex justify-center">
                    <div className="w-px h-4 bg-indigo-200" />
                  </div>
                  <InitialAvatarSmall name={p.name} driver={false} />
                  <div className="flex-1 min-w-0">
                    <span className="text-sm font-semibold text-gray-800">{p.name}</span>
                    <p className="text-xs text-gray-400 truncate">{p.address}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
        );
      })}

      {result.unassigned.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <p className="text-xs font-bold text-amber-800 uppercase tracking-wide mb-2">Kein Platz frei</p>
          <ul className="space-y-1.5">
            {result.unassigned.map((p) => (
              <li key={p.id} className="flex items-center gap-2 text-sm text-amber-700">
                <InitialAvatarSmall name={p.name} driver={false} />
                {p.name}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="rounded-2xl bg-indigo-50 border border-indigo-100 px-4 py-3 text-xs text-indigo-600 font-medium flex items-center gap-2">
        <span>✦</span>
        <span>
          {result.carpools.length} Fahrgemeinschaft{result.carpools.length !== 1 ? "en" : ""} ·{" "}
          {result.carpools.reduce((s, c) => s + c.passengers.length, 0)} Mitfahrer zugeordnet
          {result.unassigned.length > 0 && ` · ${result.unassigned.length} ohne Platz`}
        </span>
      </div>
    </div>
  );
}
