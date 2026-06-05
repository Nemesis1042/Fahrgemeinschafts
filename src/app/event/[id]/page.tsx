"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { OptimizeResult } from "@/lib/optimize";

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

export default function EventPage() {
  const { id } = useParams<{ id: string }>();
  const [event, setEvent] = useState<Event | null>(null);
  const [result, setResult] = useState<OptimizeResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [optimizing, setOptimizing] = useState(false);
  const [copied, setCopied] = useState(false);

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

  return (
    <main className="min-h-screen p-4 relative overflow-hidden">
      {/* Background */}
      <div className="pointer-events-none fixed inset-0 -z-10">
        <div className="absolute -top-32 -left-32 w-80 h-80 rounded-full bg-indigo-200/40 blur-3xl" />
        <div className="absolute -bottom-32 -right-32 w-80 h-80 rounded-full bg-violet-200/40 blur-3xl" />
      </div>

      <div className="max-w-2xl mx-auto space-y-5 animate-fade-in">
        {/* Header card */}
        <div className="glass rounded-3xl shadow-xl border border-white/80 overflow-hidden">
          {/* Gradient bar */}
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

              {/* Stats */}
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
                  className="flex-1 text-sm bg-white border border-indigo-200/70 rounded-xl px-3.5 py-2 text-gray-600 truncate focus:outline-none focus:border-indigo-400"
                />
                <button
                  onClick={copyInviteLink}
                  className={`shrink-0 text-sm font-semibold px-4 py-2 rounded-xl transition-all ${
                    copied
                      ? "bg-emerald-500 text-white"
                      : "btn-primary text-white"
                  }`}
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
            <button
              onClick={load}
              className="text-xs font-medium text-indigo-500 hover:text-indigo-700 transition-colors flex items-center gap-1"
            >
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
                <li key={p.id} className="flex items-center gap-3 p-3 rounded-2xl bg-gray-50/80 hover:bg-gray-100/60 transition-colors">
                  <InitialAvatar name={p.name} driver={p.canDrive} />
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-gray-900 text-sm leading-tight">{p.name}</p>
                    <p className="text-xs text-gray-400 truncate mt-0.5">{p.address}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {p.lat === null && (
                      <span className="text-amber-400 text-xs" title="Adresse konnte nicht geocodiert werden">⚠️</span>
                    )}
                    {p.canDrive ? (
                      <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-2.5 py-1">
                        🚗 {p.seats} Plätze
                      </span>
                    ) : (
                      <span className="text-xs font-semibold text-indigo-600 bg-indigo-50 border border-indigo-200 rounded-full px-2.5 py-1">
                        Mitfahrer
                      </span>
                    )}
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

            {geocodedCount < event.participants.length && (
              <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2.5 text-amber-700 text-xs mb-4">
                <span>⚠️</span>
                <span>
                  {event.participants.length - geocodedCount} Adresse(n) konnten nicht geocodiert werden und fehlen im Ergebnis.
                </span>
              </div>
            )}

            <button
              onClick={optimize}
              disabled={optimizing}
              className="btn-success w-full text-white font-bold py-3.5 rounded-xl disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {optimizing ? (
                <>
                  <span className="inline-block w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  Berechne…
                </>
              ) : (
                "Fahrgemeinschaften berechnen →"
              )}
            </button>

            {result && <CarpoolResult result={result} />}
          </div>
        )}
      </div>
    </main>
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

function CarpoolResult({ result }: { result: OptimizeResult }) {
  return (
    <div className="mt-6 space-y-3 animate-fade-in">
      <div className="flex items-center gap-2">
        <div className="h-px flex-1 bg-gray-100" />
        <span className="text-xs font-semibold text-gray-400 uppercase tracking-wide">Ergebnis</span>
        <div className="h-px flex-1 bg-gray-100" />
      </div>

      {result.carpools.map((c, i) => (
        <div key={i} className="rounded-2xl border border-gray-100 bg-white overflow-hidden shadow-sm">
          {/* Driver header */}
          <div className="flex items-center gap-3 px-4 py-3 bg-gradient-to-r from-emerald-50 to-teal-50 border-b border-emerald-100/60">
            <InitialAvatarSmall name={c.driver.name} driver={true} />
            <div className="flex-1 min-w-0">
              <p className="font-bold text-gray-900 text-sm leading-tight">{c.driver.name}</p>
              <p className="text-xs text-gray-400 truncate">{c.driver.address}</p>
            </div>
            {c.totalDetourKm > 0.1 ? (
              <span className="text-xs font-medium text-teal-600 bg-teal-50 border border-teal-200 rounded-full px-2 py-0.5 shrink-0">
                +{c.totalDetourKm.toFixed(1)} km
              </span>
            ) : (
              <span className="text-xs font-medium text-gray-400 shrink-0">Direktroute</span>
            )}
          </div>

          {/* Passengers */}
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
      ))}

      {result.unassigned.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <p className="text-xs font-bold text-amber-800 uppercase tracking-wide mb-2">
            Kein Platz frei
          </p>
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

      {/* Summary */}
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
