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
      setTimeout(() => setCopied(false), 2000);
    });
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center">
        <div className="text-gray-500">Lade Event...</div>
      </main>
    );
  }

  if (!event) {
    return (
      <main className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center">
        <div className="bg-white rounded-2xl shadow-lg p-8 text-center">
          <p className="text-gray-700 mb-4">Event nicht gefunden.</p>
          <Link href="/" className="text-indigo-600 hover:underline">Zurück zur Startseite</Link>
        </div>
      </main>
    );
  }

  const inviteUrl = typeof window !== "undefined"
    ? `${window.location.origin}/join/${event.inviteCode}`
    : `/join/${event.inviteCode}`;

  const geocodedCount = event.participants.filter(p => p.lat !== null).length;

  return (
    <main className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
      <div className="max-w-2xl mx-auto space-y-5">
        {/* Header */}
        <div className="bg-white rounded-2xl shadow-lg p-6">
          <div className="flex items-start justify-between">
            <div>
              <Link href="/" className="text-sm text-indigo-600 hover:underline mb-2 inline-block">← Zurück</Link>
              <h1 className="text-2xl font-bold text-gray-900">{event.name}</h1>
              <p className="text-gray-500 mt-1">📍 {event.destination}</p>
              {event.date && (
                <p className="text-gray-500 text-sm mt-1">
                  📅 {new Date(event.date).toLocaleString("de-DE")}
                </p>
              )}
            </div>
          </div>

          {/* Invite link */}
          <div className="mt-5 p-4 bg-indigo-50 rounded-xl">
            <p className="text-sm font-medium text-indigo-900 mb-2">Einladungslink teilen:</p>
            <div className="flex gap-2">
              <input
                readOnly
                value={inviteUrl}
                className="flex-1 text-sm bg-white border border-indigo-200 rounded-lg px-3 py-2 text-gray-700 truncate"
              />
              <button
                onClick={copyInviteLink}
                className="bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors whitespace-nowrap"
              >
                {copied ? "Kopiert!" : "Kopieren"}
              </button>
            </div>
            <p className="text-xs text-indigo-600 mt-1">Code: <strong>{event.inviteCode}</strong></p>
          </div>
        </div>

        {/* Participants */}
        <div className="bg-white rounded-2xl shadow-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900">
              Teilnehmer ({event.participants.length})
            </h2>
            <button onClick={load} className="text-sm text-indigo-600 hover:underline">
              Aktualisieren
            </button>
          </div>

          {event.participants.length === 0 ? (
            <p className="text-gray-400 text-sm text-center py-4">
              Noch niemand eingetragen. Teile den Einladungslink!
            </p>
          ) : (
            <ul className="space-y-3">
              {event.participants.map((p) => (
                <li key={p.id} className="flex items-center gap-3 p-3 rounded-xl bg-gray-50">
                  <div className={`w-9 h-9 rounded-full flex items-center justify-center text-white text-sm font-bold ${p.canDrive ? "bg-green-500" : "bg-blue-400"}`}>
                    {p.canDrive ? "🚗" : "🧑"}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-gray-900 text-sm">{p.name}</p>
                    <p className="text-xs text-gray-500 truncate">{p.address}</p>
                  </div>
                  <div className="text-right text-xs text-gray-500">
                    {p.canDrive ? (
                      <span className="bg-green-100 text-green-700 px-2 py-0.5 rounded-full font-medium">
                        Fahrer · {p.seats} Plätze
                      </span>
                    ) : (
                      <span className="bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full font-medium">
                        Mitfahrer
                      </span>
                    )}
                    {p.lat === null && (
                      <span className="ml-1 text-orange-500" title="Adresse nicht geocodiert">⚠️</span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Optimize */}
        {event.participants.length >= 2 && (
          <div className="bg-white rounded-2xl shadow-lg p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-2">Fahrgemeinschaften berechnen</h2>
            {geocodedCount < event.participants.length && (
              <p className="text-sm text-orange-600 mb-3">
                ⚠️ {event.participants.length - geocodedCount} Adresse(n) konnten nicht geocodiert werden und werden nicht berücksichtigt.
              </p>
            )}
            <button
              onClick={optimize}
              disabled={optimizing}
              className="w-full bg-green-600 hover:bg-green-700 disabled:bg-green-400 text-white font-semibold py-3 rounded-lg transition-colors"
            >
              {optimizing ? "Berechne..." : "Optimale Fahrgemeinschaften berechnen"}
            </button>

            {result && <CarpoolResult result={result} />}
          </div>
        )}
      </div>
    </main>
  );
}

function CarpoolResult({ result }: { result: OptimizeResult }) {
  return (
    <div className="mt-6 space-y-4">
      <h3 className="font-semibold text-gray-800">Ergebnis:</h3>
      {result.carpools.map((c, i) => (
        <div key={i} className="border border-gray-200 rounded-xl p-4">
          <div className="flex items-center gap-2 mb-3">
            <span className="text-xl">🚗</span>
            <div>
              <p className="font-semibold text-gray-900">{c.driver.name} fährt</p>
              <p className="text-xs text-gray-500">{c.driver.address}</p>
            </div>
            {c.totalDetourKm > 0 && (
              <span className="ml-auto text-xs text-gray-400">
                +{c.totalDetourKm.toFixed(1)} km Umweg
              </span>
            )}
          </div>
          {c.passengers.length === 0 ? (
            <p className="text-sm text-gray-400 pl-7">Fährt alleine</p>
          ) : (
            <ul className="space-y-1 pl-7">
              {c.passengers.map((p) => (
                <li key={p.id} className="flex items-center gap-2 text-sm text-gray-700">
                  <span>👤</span>
                  <span className="font-medium">{p.name}</span>
                  <span className="text-gray-400 text-xs truncate">{p.address}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}

      {result.unassigned.length > 0 && (
        <div className="border border-orange-200 bg-orange-50 rounded-xl p-4">
          <p className="text-sm font-semibold text-orange-800 mb-2">
            ⚠️ Nicht zugeordnet (kein Platz frei):
          </p>
          <ul className="space-y-1">
            {result.unassigned.map((p) => (
              <li key={p.id} className="text-sm text-orange-700">
                👤 {p.name}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
