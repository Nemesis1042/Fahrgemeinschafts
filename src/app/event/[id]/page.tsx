"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import dynamic from "next/dynamic";
import { OptimizeResult, Carpool, Algorithm } from "@/lib/optimize";
import AddressInput, { SelectedLocation } from "@/components/AddressInput";
import QRModal from "@/components/QRModal";

const MapPreview = dynamic(() => import("@/components/MapPreview"), { ssr: false });
const CarpoolDnD = dynamic(() => import("@/components/CarpoolDnD"), { ssr: false });

interface Participant {
  id: string; name: string; address: string; canDrive: boolean;
  seats: number; lat: number | null; lng: number | null; wantsReturn: boolean;
}
interface Event {
  id: string; name: string; destination: string; date: string | null;
  inviteCode: string; destLat: number | null; destLng: number | null;
  adminPin: string | null; costPerKm: number; participants: Participant[];
}

// ── Helpers ─────────────────────────────────────────────────────────────────

function InitialAvatar({ name, driver, size = "md" }: { name: string; driver: boolean; size?: "sm" | "md" }) {
  const initials = name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  const base = size === "sm"
    ? "w-7 h-7 rounded-lg text-xs"
    : "w-10 h-10 rounded-2xl text-sm";
  return (
    <div className={`${base} flex items-center justify-center font-bold text-white shrink-0 shadow-sm ${driver ? "bg-gradient-to-br from-emerald-400 to-teal-500" : "bg-gradient-to-br from-indigo-400 to-violet-500"}`}>
      {initials}
    </div>
  );
}

function mapsRouteUrl(driverAddress: string, passengerAddresses: string[], destination: string) {
  const base = "https://www.google.com/maps/dir/?api=1";
  const waypoints = passengerAddresses.length > 0
    ? `&waypoints=${passengerAddresses.map(encodeURIComponent).join("|")}` : "";
  return `${base}&origin=${encodeURIComponent(driverAddress)}&destination=${encodeURIComponent(destination)}${waypoints}`;
}

function exportText(event: Event, result: OptimizeResult): string {
  const lines: string[] = [
    `🚗 Fahrgemeinschaft: ${event.name}`,
    `📍 Ziel: ${event.destination}`,
    event.date ? `📅 ${new Date(event.date).toLocaleString("de-DE")}` : "",
    "",
    "── Aufteilung ──",
  ].filter(Boolean);

  result.carpools.forEach((c, i) => {
    lines.push(`\nAuto ${i + 1}: ${c.driver.name} fährt`);
    c.stops.forEach(s => lines.push(`  → ${s.person.name} (${s.person.address})`));
    lines.push(`  ↳ Ziel: ${event.destination}`);
    if (c.costPerPerson > 0) lines.push(`  💶 ca. ${c.costPerPerson.toFixed(2)} € pro Person`);
  });

  if (result.unassigned.length > 0) {
    lines.push("\n⚠️ Ohne Platz: " + result.unassigned.map(p => p.name).join(", "));
  }
  return lines.join("\n");
}

// ── Edit Modal ───────────────────────────────────────────────────────────────

function EditModal({ eventId, participant: p, adminPin, onClose, onSaved }: {
  eventId: string; participant: Participant; adminPin?: string; onClose: () => void; onSaved: () => void;
}) {
  const [name, setName] = useState(p.name);
  const [address, setAddress] = useState(p.address);
  const [addressCoords, setAddressCoords] = useState<{ lat: number; lng: number } | null>(
    p.lat !== null && p.lng !== null ? { lat: p.lat, lng: p.lng } : null
  );
  const [canDrive, setCanDrive] = useState(p.canDrive);
  const [seats, setSeats] = useState(p.seats || 3);
  const [wantsReturn, setWantsReturn] = useState(p.wantsReturn);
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
        body: JSON.stringify({ name, address, canDrive, seats: canDrive ? seats : 0, wantsReturn, lat: addressCoords?.lat, lng: addressCoords?.lng, adminPin }),
      });
      if (!res.ok) throw new Error((await res.json()).error || "Fehler");
      const updated = await res.json();
      if (updated.lat === null) {
        setGeocodeStatus("failed");
        setError("Adresse nicht gefunden. Bitte genauer eingeben.");
        setSaving(false);
      } else {
        onSaved(); onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Fehler");
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" onClick={onClose} />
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
            <button onClick={onClose} className="w-8 h-8 rounded-xl bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-500">✕</button>
          </div>

          {geocodeStatus === "failed" && (
            <div className="flex items-start gap-2.5 bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3 mb-5">
              <span className="text-lg">📍</span>
              <div>
                <p className="text-sm font-semibold text-amber-800">Adresse nicht gefunden</p>
                <p className="text-xs text-amber-600 mt-0.5">Bitte genauer eingeben — z.B. mit Straße, Hausnummer und Stadt.</p>
              </div>
            </div>
          )}

          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1">
              <label className="block text-sm font-semibold text-gray-700">Name</label>
              <input type="text" value={name} onChange={(e) => setName(e.target.value)} required
                className="w-full border border-gray-200 bg-white/70 rounded-xl px-4 py-3 text-gray-900 transition-all" />
            </div>
            <div className="space-y-1">
              <label className="block text-sm font-semibold text-gray-700">Adresse</label>
              {geocodeStatus === "failed" && <p className="text-xs text-amber-600 font-medium">⚠️ Bitte genauer eingeben</p>}
              <AddressInput
                value={address}
                onChange={(v) => { setAddress(v); setGeocodeStatus(null); setAddressCoords(null); }}
                onLocationSelect={(loc: SelectedLocation) => { setAddress(loc.address); setAddressCoords(loc); setGeocodeStatus(null); }}
                placeholder="Straße, Hausnr., PLZ Stadt"
                required hasError={geocodeStatus === "failed"}
                confirmed={addressCoords !== null && geocodeStatus !== "failed"}
              />
            </div>

            <div className={`rounded-2xl border-2 transition-all ${canDrive ? "border-emerald-300 bg-emerald-50/60" : "border-gray-200 bg-gray-50/60"}`}>
              <label className="flex items-center gap-4 cursor-pointer px-4 py-3.5">
                <div className="relative" onClick={() => setCanDrive(!canDrive)}>
                  <div className={`w-11 h-6 rounded-full transition-all ${canDrive ? "bg-emerald-500" : "bg-gray-300"}`}>
                    <div className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all ${canDrive ? "left-5.5" : "left-0.5"}`} />
                  </div>
                </div>
                <p className={`font-bold text-sm ${canDrive ? "text-emerald-800" : "text-gray-700"}`}>Ich kann fahren 🚗</p>
              </label>
              {canDrive && (
                <div className="px-4 pb-4 border-t border-emerald-200/60 pt-3">
                  <div className="flex items-center gap-4">
                    <button type="button" onClick={() => setSeats(Math.max(1, seats - 1))}
                      className="w-9 h-9 rounded-xl bg-white border border-emerald-200 hover:bg-emerald-50 text-emerald-700 font-bold text-lg flex items-center justify-center shadow-sm">−</button>
                    <div className="flex-1 text-center">
                      <span className="text-3xl font-extrabold text-emerald-700">{seats}</span>
                      <span className="text-sm text-emerald-500 ml-1.5">Personen</span>
                    </div>
                    <button type="button" onClick={() => setSeats(Math.min(8, seats + 1))}
                      className="w-9 h-9 rounded-xl bg-white border border-emerald-200 hover:bg-emerald-50 text-emerald-700 font-bold text-lg flex items-center justify-center shadow-sm">+</button>
                  </div>
                </div>
              )}
            </div>

            <label className={`flex items-center gap-4 cursor-pointer p-3.5 rounded-2xl border-2 transition-all ${wantsReturn ? "border-indigo-300 bg-indigo-50/60" : "border-gray-200 bg-gray-50/60"}`}>
              <div className="relative" onClick={() => setWantsReturn(!wantsReturn)}>
                <div className={`w-11 h-6 rounded-full transition-all ${wantsReturn ? "bg-indigo-500" : "bg-gray-300"}`}>
                  <div className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all ${wantsReturn ? "left-5.5" : "left-0.5"}`} />
                </div>
              </div>
              <p className={`font-bold text-sm ${wantsReturn ? "text-indigo-800" : "text-gray-700"}`}>Brauche Rückfahrt 🔄</p>
            </label>

            {error && <div className="flex items-start gap-2 bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm"><span>⚠️</span><span>{error}</span></div>}

            <div className="flex gap-3 pt-1">
              <button type="button" onClick={onClose}
                className="flex-1 border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 font-semibold py-3 rounded-xl transition-colors">Abbrechen</button>
              <button type="submit" disabled={saving}
                className="flex-1 btn-primary text-white font-bold py-3 rounded-xl disabled:opacity-60 flex items-center justify-center gap-2">
                {saving ? <><span className="inline-block w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />Speichern…</> : "Speichern"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

// ── PIN Dialog ────────────────────────────────────────────────────────────────

function PinDialog({ onConfirm, onCancel }: { onConfirm: (pin: string) => void; onCancel: () => void }) {
  const [pin, setPin] = useState("");
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" onClick={onCancel} />
      <div className="relative glass rounded-3xl shadow-2xl border border-white/80 p-6 w-full max-w-xs animate-fade-in text-center">
        <div className="text-3xl mb-3">🔒</div>
        <h3 className="font-bold text-gray-900 mb-1">Admin-PIN erforderlich</h3>
        <p className="text-xs text-gray-400 mb-4">Dieses Event ist durch einen PIN geschützt.</p>
        <input
          type="password" value={pin} onChange={(e) => setPin(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && onConfirm(pin)}
          placeholder="PIN eingeben" autoFocus
          className="w-full border border-gray-200 rounded-xl px-4 py-3 text-center text-lg tracking-widest mb-3 bg-white/70"
        />
        <div className="flex gap-2">
          <button onClick={onCancel} className="flex-1 border border-gray-200 bg-white text-gray-600 font-semibold py-2.5 rounded-xl hover:bg-gray-50 transition-colors">Abbrechen</button>
          <button onClick={() => onConfirm(pin)} className="flex-1 btn-primary text-white font-bold py-2.5 rounded-xl">Bestätigen</button>
        </div>
      </div>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function EventPage() {
  const { id } = useParams<{ id: string }>();
  const [event, setEvent] = useState<Event | null>(null);
  const [result, setResult] = useState<OptimizeResult | null>(null);
  const [algorithm, setAlgorithm] = useState<Algorithm>("shortest");
  const [loading, setLoading] = useState(true);
  const [optimizing, setOptimizing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [editingParticipant, setEditingParticipant] = useState<Participant | null>(null);
  const [showQR, setShowQR] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [showExport, setShowExport] = useState(false);
  const [countdown, setCountdown] = useState(10);
  const [pinPending, setPinPending] = useState<{ action: "edit" | "delete"; participant: Participant } | null>(null);
  const [verifiedPin, setVerifiedPin] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<Participant | null>(null);
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/events/${id}`);
    if (res.ok) { setEvent(await res.json()); setCountdown(10); }
    setLoading(false);
  }, [id]);

  useEffect(() => {
    load();
    countdownRef.current = setInterval(() => {
      setCountdown(c => {
        if (c <= 1) { load(); return 10; }
        return c - 1;
      });
    }, 1000);
    return () => { if (countdownRef.current) clearInterval(countdownRef.current); };
  }, [load]);

  async function optimize() {
    setOptimizing(true);
    const res = await fetch(`/api/events/${id}/optimize?algorithm=${algorithm}`);
    if (res.ok) setResult(await res.json());
    setOptimizing(false);
  }

  function copyInviteLink() {
    if (!event) return;
    const url = `${window.location.origin}/join/${event.inviteCode}`;
    navigator.clipboard.writeText(url).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2500); });
  }

  function requirePin(action: "edit" | "delete", participant: Participant) {
    if (!event?.adminPin || verifiedPin === event.adminPin) {
      if (action === "edit") setEditingParticipant(participant);
      else setDeleteConfirm(participant);
    } else {
      setPinPending({ action, participant });
    }
  }

  function handlePinConfirm(pin: string) {
    if (!pinPending || !event) return;
    if (pin === event.adminPin) {
      setVerifiedPin(pin);
      const { action, participant } = pinPending;
      setPinPending(null);
      if (action === "edit") setEditingParticipant(participant);
      else setDeleteConfirm(participant);
    } else {
      alert("Falscher PIN");
    }
  }

  async function deleteParticipant(p: Participant) {
    setDeleteConfirm(null);
    await fetch(`/api/events/${id}/participants/${p.id}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ adminPin: verifiedPin || undefined }),
    });
    load(); setResult(null);
  }

  if (loading) return (
    <main className="min-h-screen flex items-center justify-center">
      <div className="flex flex-col items-center gap-3 text-gray-400">
        <div className="w-8 h-8 border-2 border-indigo-200 border-t-indigo-500 rounded-full animate-spin" />
        <span className="text-sm">Lade Event…</span>
      </div>
    </main>
  );

  if (!event) return (
    <main className="min-h-screen flex items-center justify-center p-4">
      <div className="glass rounded-3xl shadow-xl border border-white/80 p-10 text-center max-w-sm">
        <div className="text-5xl mb-4">🔍</div>
        <h2 className="text-lg font-bold text-gray-900 mb-1">Event nicht gefunden</h2>
        <p className="text-gray-400 text-sm mb-6">Dieser Link ist ungültig oder abgelaufen.</p>
        <Link href="/" className="btn-primary text-white text-sm font-semibold px-5 py-2.5 rounded-xl inline-block">Zurück zur Startseite</Link>
      </div>
    </main>
  );

  const inviteUrl = typeof window !== "undefined" ? `${window.location.origin}/join/${event.inviteCode}` : `/join/${event.inviteCode}`;
  const driverCount = event.participants.filter(p => p.canDrive).length;
  const riderCount = event.participants.filter(p => !p.canDrive).length;
  const totalSeats = event.participants.filter(p => p.canDrive).reduce((s, p) => s + p.seats, 0);
  const geocodedCount = event.participants.filter(p => p.lat !== null).length;
  const hasGeoIssues = geocodedCount < event.participants.length;
  const mapMarkers = event.participants
    .filter(p => p.lat !== null && p.lng !== null)
    .map(p => ({ lat: p.lat!, lng: p.lng!, label: p.name, color: (p.canDrive ? "green" : "blue") as "green" | "blue" }));
  const returners = event.participants.filter(p => p.wantsReturn);

  return (
    <>
      {pinPending && <PinDialog onConfirm={handlePinConfirm} onCancel={() => setPinPending(null)} />}
      {editingParticipant && (
        <EditModal eventId={id} participant={editingParticipant} adminPin={verifiedPin || undefined}
          onClose={() => setEditingParticipant(null)}
          onSaved={() => { setEditingParticipant(null); load(); setResult(null); }}
        />
      )}
      {showQR && <QRModal url={inviteUrl} eventName={event.name} inviteCode={event.inviteCode} onClose={() => setShowQR(false)} />}
      {deleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" onClick={() => setDeleteConfirm(null)} />
          <div className="relative glass rounded-3xl shadow-2xl border border-white/80 p-6 w-full max-w-xs animate-fade-in text-center">
            <div className="text-3xl mb-3">🗑️</div>
            <h3 className="font-bold text-gray-900 mb-1">{deleteConfirm.name} entfernen?</h3>
            <p className="text-xs text-gray-400 mb-5">Diese Aktion kann nicht rückgängig gemacht werden.</p>
            <div className="flex gap-2">
              <button onClick={() => setDeleteConfirm(null)} className="flex-1 border border-gray-200 bg-white text-gray-600 font-semibold py-2.5 rounded-xl hover:bg-gray-50">Abbrechen</button>
              <button onClick={() => deleteParticipant(deleteConfirm)} className="flex-1 bg-red-500 hover:bg-red-600 text-white font-bold py-2.5 rounded-xl transition-colors">Entfernen</button>
            </div>
          </div>
        </div>
      )}
      {showExport && result && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" onClick={() => setShowExport(false)} />
          <div className="relative glass rounded-3xl shadow-2xl border border-white/80 p-6 w-full max-w-md animate-fade-in">
            <h3 className="font-bold text-gray-900 mb-4">Ergebnis teilen</h3>
            <pre className="text-xs text-gray-700 bg-gray-50 rounded-xl p-4 whitespace-pre-wrap max-h-60 overflow-y-auto border border-gray-200 mb-4 font-mono">
              {exportText(event, result)}
            </pre>
            <div className="flex gap-2">
              <button onClick={() => setShowExport(false)} className="flex-1 border border-gray-200 bg-white text-gray-600 font-semibold py-2.5 rounded-xl hover:bg-gray-50">Schließen</button>
              <button
                onClick={() => { navigator.clipboard.writeText(exportText(event, result!)); setShowExport(false); }}
                className="flex-1 btn-primary text-white font-bold py-2.5 rounded-xl"
              >📋 Kopieren</button>
            </div>
          </div>
        </div>
      )}

      <main className="min-h-screen p-4 relative overflow-hidden">
        <div className="pointer-events-none fixed inset-0 -z-10">
          <div className="absolute -top-32 -left-32 w-80 h-80 rounded-full bg-indigo-200/40 blur-3xl" />
          <div className="absolute -bottom-32 -right-32 w-80 h-80 rounded-full bg-violet-200/40 blur-3xl" />
        </div>

        <div className="max-w-2xl mx-auto space-y-5 animate-fade-in">
          {/* Header */}
          <div className="glass rounded-3xl shadow-xl border border-white/80 overflow-hidden">
            <div className="h-1.5 bg-gradient-to-r from-indigo-500 via-violet-500 to-purple-500" />
            <div className="p-6 pb-5">
              <Link href="/" className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-500 hover:text-indigo-700 mb-4 transition-colors">← Startseite</Link>
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <h1 className="text-2xl font-extrabold text-gray-900 leading-tight">{event.name}</h1>
                  <div className="flex items-center gap-1.5 mt-1.5"><span className="text-gray-400 text-sm">📍</span><span className="text-gray-500 text-sm truncate">{event.destination}</span></div>
                  {event.date && <div className="flex items-center gap-1.5 mt-1"><span className="text-gray-400 text-sm">📅</span><span className="text-gray-500 text-sm">{new Date(event.date).toLocaleString("de-DE", { dateStyle: "medium", timeStyle: "short" })}</span></div>}
                  {event.adminPin && <div className="flex items-center gap-1.5 mt-1"><span className="text-gray-400 text-xs">🔒</span><span className="text-gray-400 text-xs">PIN-geschützt</span></div>}
                </div>
                <div className="shrink-0 flex gap-3">
                  <div className="text-center"><div className="text-2xl font-bold text-emerald-600">{driverCount}</div><div className="text-xs text-gray-400">Fahrer</div></div>
                  <div className="w-px bg-gray-100" />
                  <div className="text-center"><div className="text-2xl font-bold text-indigo-600">{riderCount}</div><div className="text-xs text-gray-400">Mitfahrer</div></div>
                  <div className="w-px bg-gray-100" />
                  <div className="text-center"><div className="text-2xl font-bold text-violet-600">{totalSeats}</div><div className="text-xs text-gray-400">Plätze</div></div>
                </div>
              </div>

              {/* Invite */}
              <div className="mt-5 p-4 bg-indigo-50/80 rounded-2xl border border-indigo-100">
                <p className="text-xs font-semibold text-indigo-700 uppercase tracking-wide mb-2.5">Einladungslink teilen</p>
                <div className="flex gap-2">
                  <input readOnly value={inviteUrl} className="flex-1 text-sm bg-white border border-indigo-200/70 rounded-xl px-3.5 py-2 text-gray-600 truncate focus:outline-none" />
                  <button onClick={copyInviteLink} className={`shrink-0 text-sm font-semibold px-4 py-2 rounded-xl transition-all ${copied ? "bg-emerald-500 text-white" : "btn-primary text-white"}`}>
                    {copied ? "✓ Kopiert" : "Kopieren"}
                  </button>
                  <button onClick={() => setShowQR(true)} className="shrink-0 w-10 h-10 rounded-xl bg-white border border-indigo-200 hover:bg-indigo-50 flex items-center justify-center text-indigo-600 transition-colors" title="QR-Code anzeigen">
                    ⬛
                  </button>
                </div>
                <p className="text-xs text-indigo-400 mt-1.5">Code: <span className="font-bold text-indigo-600 tracking-widest">{event.inviteCode}</span></p>
              </div>
            </div>
          </div>

          {/* Map Preview */}
          {mapMarkers.length >= 2 && event.destLat && event.destLng && (
            <div className="glass rounded-3xl shadow-xl border border-white/80 overflow-hidden">
              <button
                onClick={() => setShowMap(!showMap)}
                className="w-full flex items-center justify-between px-6 py-4 hover:bg-white/40 transition-colors"
              >
                <span className="text-sm font-bold text-gray-900">🗺️ Karte anzeigen</span>
                <span className="text-gray-400 text-sm">{showMap ? "▾" : "▸"}</span>
              </button>
              {showMap && (
                <div className="px-4 pb-4">
                  <MapPreview markers={mapMarkers} destLat={event.destLat} destLng={event.destLng} />
                  <div className="flex gap-4 mt-2 text-xs text-gray-400">
                    <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-emerald-400 inline-block" />Fahrer</span>
                    <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-indigo-400 inline-block" />Mitfahrer</span>
                    <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" />🏁 Ziel</span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Participants */}
          <div className="glass rounded-3xl shadow-xl border border-white/80 p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-base font-bold text-gray-900">
                Teilnehmer
                <span className="ml-2 text-sm font-semibold text-gray-400 bg-gray-100 rounded-full px-2.5 py-0.5">{event.participants.length}</span>
              </h2>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1 text-xs text-gray-400">
                  <span className="inline-block w-3 h-3 border-2 border-gray-200 border-t-indigo-400 rounded-full animate-spin" />
                  {countdown}s
                </div>
                <button onClick={() => { load(); setCountdown(10); }} className="text-xs font-medium text-indigo-500 hover:text-indigo-700 transition-colors">↺ Jetzt</button>
              </div>
            </div>

            {event.participants.length === 0 ? (
              <div className="text-center py-10"><div className="text-4xl mb-3">👥</div><p className="text-gray-400 text-sm">Noch niemand eingetragen. Teile den Einladungslink!</p></div>
            ) : (
              <ul className="space-y-2.5">
                {event.participants.map((p) => (
                  <li key={p.id} className={`flex items-center gap-3 p-3 rounded-2xl transition-colors ${p.lat === null ? "bg-amber-50/80 border border-amber-200/60" : "bg-gray-50/80 hover:bg-gray-100/60"}`}>
                    <InitialAvatar name={p.name} driver={p.canDrive} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="font-semibold text-gray-900 text-sm leading-tight">{p.name}</p>
                        {p.wantsReturn && <span className="text-xs text-indigo-400" title="Möchte Rückfahrt">🔄</span>}
                      </div>
                      <p className="text-xs text-gray-400 truncate mt-0.5">{p.address}</p>
                      {p.lat === null && <p className="text-xs text-amber-600 font-medium mt-0.5">⚠️ Adresse nicht erkannt — bitte korrigieren</p>}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {p.canDrive ? (
                        <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-2.5 py-1">🚗 {p.seats}</span>
                      ) : (
                        <span className="text-xs font-semibold text-indigo-600 bg-indigo-50 border border-indigo-200 rounded-full px-2.5 py-1">Mitfahrer</span>
                      )}
                      <button onClick={() => requirePin("edit", p)} title="Bearbeiten"
                        className={`w-8 h-8 rounded-xl flex items-center justify-center text-sm transition-colors ${p.lat === null ? "bg-amber-100 hover:bg-amber-200 text-amber-700" : "bg-gray-100 hover:bg-gray-200 text-gray-500"}`}>✏️</button>
                      <button onClick={() => requirePin("delete", p)} title="Entfernen"
                        className="w-8 h-8 rounded-xl flex items-center justify-center text-sm bg-red-50 hover:bg-red-100 text-red-400 transition-colors">🗑️</button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {returners.length > 0 && (
              <div className="mt-4 p-3 bg-indigo-50/80 rounded-2xl border border-indigo-100">
                <p className="text-xs font-semibold text-indigo-700 mb-1">🔄 Möchten Rückfahrt:</p>
                <p className="text-xs text-indigo-600">{returners.map(p => p.name).join(", ")}</p>
              </div>
            )}
          </div>

          {/* Optimize */}
          {event.participants.length >= 2 && (
            <div className="glass rounded-3xl shadow-xl border border-white/80 p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-white text-lg shadow-sm">✦</div>
                <div>
                  <h2 className="text-base font-bold text-gray-900">Optimale Aufteilung</h2>
                  <p className="text-xs text-gray-400">Minimiert Gesamtstrecke · {event.costPerKm.toFixed(2)} €/km</p>
                </div>
              </div>

              {hasGeoIssues && (
                <div className="flex items-start gap-2.5 bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3 mb-4">
                  <span>⚠️</span>
                  <div>
                    <p className="text-sm font-semibold text-amber-800">{event.participants.length - geocodedCount} Adresse{event.participants.length - geocodedCount !== 1 ? "n" : ""} nicht erkannt</p>
                    <p className="text-xs text-amber-600 mt-0.5">Klicke auf ✏️ neben dem Namen um die Adresse zu korrigieren.</p>
                  </div>
                </div>
              )}

              {/* Algorithm selector */}
              <div className="grid grid-cols-3 gap-2 mb-4">
                {([
                  ["shortest", "🎯 Kürzeste Strecke"],
                  ["fewest_cars", "🚗 Wenige Autos"],
                  ["min_max_detour", "⚖️ Fairer Umweg"],
                ] as [Algorithm, string][]).map(([alg, label]) => (
                  <button key={alg} onClick={() => setAlgorithm(alg)}
                    className={`text-xs font-semibold py-2.5 px-2 rounded-xl border-2 transition-all ${algorithm === alg ? "border-indigo-500 bg-indigo-50 text-indigo-700" : "border-gray-200 bg-white text-gray-600 hover:border-gray-300"}`}>
                    {label}
                  </button>
                ))}
              </div>

              <button onClick={optimize} disabled={optimizing}
                className="btn-success w-full text-white font-bold py-3.5 rounded-xl disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2">
                {optimizing ? <><span className="inline-block w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />Berechne…</> : "Fahrgemeinschaften berechnen →"}
              </button>

              {result && (
                <>
                  <button onClick={() => setShowExport(true)} className="mt-3 w-full border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 font-semibold py-2.5 rounded-xl transition-colors text-sm flex items-center justify-center gap-2">
                    📤 Text-Export
                  </button>
                  <CarpoolDnD
                    initial={result}
                    destination={event.destination}
                    costPerKm={event.costPerKm}
                    onExportWhatsApp={(text) => { navigator.clipboard.writeText(text); alert("WhatsApp-Text kopiert!"); }}
                  />
                </>
              )}
            </div>
          )}
        </div>
      </main>
    </>
  );
}

// ── Carpool Result ────────────────────────────────────────────────────────────

function CarpoolResult({ result, destination }: { result: OptimizeResult; destination: string }) {
  return (
    <div className="mt-6 space-y-3 animate-fade-in">
      <div className="flex items-center gap-2">
        <div className="h-px flex-1 bg-gray-100" />
        <span className="text-xs font-semibold text-gray-400 uppercase tracking-wide">Ergebnis</span>
        <div className="h-px flex-1 bg-gray-100" />
      </div>

      {result.carpools.map((c: Carpool, i: number) => {
        const mapsUrl = mapsRouteUrl(c.driver.address, c.stops.map(s => s.person.address), destination);
        return (
          <div key={i} className="rounded-2xl border border-gray-100 bg-white overflow-hidden shadow-sm">
            <div className="flex items-center gap-3 px-4 py-3 bg-gradient-to-r from-emerald-50 to-teal-50 border-b border-emerald-100/60">
              <InitialAvatar name={c.driver.name} driver={true} size="sm" />
              <div className="flex-1 min-w-0">
                <p className="font-bold text-gray-900 text-sm leading-tight">{c.driver.name}</p>
                <p className="text-xs text-gray-400 truncate">{c.driver.address}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <div className="text-right">
                  {c.detourKm > 0.1 && <p className="text-xs text-teal-600 font-medium">+{c.detourKm.toFixed(1)} km</p>}
                  {c.costPerPerson > 0 && <p className="text-xs text-gray-400">~{c.costPerPerson.toFixed(2)} €/Pers.</p>}
                </div>
                <a href={mapsUrl} target="_blank" rel="noopener noreferrer"
                  className="flex items-center gap-1 text-xs font-semibold text-white bg-gradient-to-r from-blue-500 to-indigo-500 hover:from-blue-600 hover:to-indigo-600 rounded-lg px-2.5 py-1 transition-all shadow-sm">
                  🗺️ Route
                </a>
              </div>
            </div>

            {c.stops.length === 0 ? (
              <div className="px-4 py-2.5 text-xs text-gray-400 flex items-center gap-2"><span className="text-gray-300">—</span> Fährt alleine</div>
            ) : (
              <ul className="divide-y divide-gray-50">
                {c.stops.map((stop, si) => (
                  <li key={stop.person.id} className="flex items-center gap-3 px-4 py-2.5">
                    <div className="w-5 flex flex-col items-center gap-0.5">
                      <span className="text-xs font-bold text-gray-300">{si + 1}</span>
                      <div className="w-px flex-1 bg-indigo-100 min-h-[8px]" />
                    </div>
                    <InitialAvatar name={stop.person.name} driver={false} size="sm" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-semibold text-gray-800">{stop.person.name}</span>
                        {stop.person.wantsReturn && <span className="text-xs text-indigo-400" title="Möchte Rückfahrt">🔄</span>}
                      </div>
                      <p className="text-xs text-gray-400 truncate">{stop.person.address}</p>
                    </div>
                    {stop.distFromPrev > 0.1 && (
                      <span className="text-xs text-gray-300 shrink-0">{stop.distFromPrev.toFixed(1)} km</span>
                    )}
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
                <InitialAvatar name={p.name} driver={false} size="sm" />{p.name}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="rounded-2xl bg-indigo-50 border border-indigo-100 px-4 py-3 text-xs text-indigo-600 font-medium flex items-center gap-2">
        <span>✦</span>
        <span>
          {result.carpools.length} Auto{result.carpools.length !== 1 ? "s" : ""} ·{" "}
          {result.carpools.reduce((s, c) => s + c.stops.length, 0)} Mitfahrer zugeordnet
          {result.unassigned.length > 0 && ` · ${result.unassigned.length} ohne Platz`}
        </span>
      </div>
    </div>
  );
}
