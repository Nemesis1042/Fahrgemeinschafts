"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import AddressInput, { SelectedLocation } from "@/components/AddressInput";

export default function JoinPage() {
  const { code } = useParams<{ code: string }>();
  const router = useRouter();

  const [eventId, setEventId] = useState<string | null>(null);
  const [eventName, setEventName] = useState("");
  const [eventDest, setEventDest] = useState("");
  const [notFound, setNotFound] = useState(false);

  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [addressCoords, setAddressCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [canDrive, setCanDrive] = useState(false);
  const [wantsReturn, setWantsReturn] = useState(false);
  const [maxDetourKm, setMaxDetourKm] = useState<number | null>(null);
  const [seats, setSeats] = useState(3);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    async function resolve() {
      const res = await fetch(`/api/invite/${code}`);
      if (!res.ok) { setNotFound(true); return; }
      const { eventId: eid } = await res.json();
      setEventId(eid);
      const evRes = await fetch(`/api/events/${eid}`);
      if (evRes.ok) {
        const ev = await evRes.json();
        setEventName(ev.name);
        setEventDest(ev.destination);
      }
    }
    resolve();
  }, [code]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!eventId) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/events/${eventId}/participants`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          address,
          canDrive,
          seats: canDrive ? seats : 0,
          wantsReturn,
          maxDetourKm: canDrive ? maxDetourKm : undefined,
          lat: addressCoords?.lat,
          lng: addressCoords?.lng,
        }),
      });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || "Fehler");
      }
      router.push(`/event/${eventId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unbekannter Fehler");
    } finally {
      setLoading(false);
    }
  }

  if (notFound) {
    return (
      <main className="min-h-screen flex items-center justify-center p-4">
        <div className="glass rounded-3xl shadow-xl border border-white/80 p-10 text-center max-w-sm w-full animate-fade-in">
          <div className="text-5xl mb-4">🔍</div>
          <h2 className="text-lg font-bold text-gray-900 mb-1">Einladung nicht gefunden</h2>
          <p className="text-gray-400 text-sm mb-1">
            Der Code <span className="font-bold text-gray-600 bg-gray-100 rounded-lg px-2 py-0.5">{code}</span> ist ungültig.
          </p>
          <p className="text-gray-400 text-sm mb-6">Bitte prüfe den Link.</p>
          <Link href="/" className="btn-primary text-white text-sm font-semibold px-5 py-2.5 rounded-xl inline-block">
            Zurück zur Startseite
          </Link>
        </div>
      </main>
    );
  }

  if (!eventId) {
    return (
      <main className="min-h-screen flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-gray-400">
          <div className="w-8 h-8 border-2 border-indigo-200 border-t-indigo-500 rounded-full animate-spin" />
          <span className="text-sm">Lade Einladung…</span>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen flex flex-col items-center justify-center p-4 relative overflow-hidden">
      {/* Background blobs */}
      <div className="pointer-events-none fixed inset-0 -z-10">
        <div className="absolute -top-32 -left-32 w-80 h-80 rounded-full bg-indigo-200/40 blur-3xl" />
        <div className="absolute -bottom-32 -right-32 w-80 h-80 rounded-full bg-violet-200/40 blur-3xl" />
      </div>

      <div className="w-full max-w-md animate-fade-in">
        {/* Event banner */}
        <div className="glass rounded-3xl shadow-xl border border-white/80 overflow-hidden mb-4">
          <div className="h-1.5 bg-gradient-to-r from-indigo-500 via-violet-500 to-purple-500" />
          <div className="px-6 py-4 flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-2xl shadow-md shadow-indigo-200">
              🎉
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-indigo-500 uppercase tracking-wide mb-0.5">Du wurdest eingeladen</p>
              <h1 className="text-xl font-extrabold text-gray-900 leading-tight truncate">{eventName}</h1>
              <p className="text-xs text-gray-400 flex items-center gap-1 mt-0.5">
                <span>📍</span>
                <span className="truncate">{eventDest}</span>
              </p>
            </div>
          </div>
        </div>

        {/* Form */}
        <div className="glass rounded-3xl shadow-xl border border-white/80 p-6">
          <h2 className="text-base font-bold text-gray-900 mb-5">Deine Angaben</h2>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1">
              <label className="block text-sm font-semibold text-gray-700">Dein Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Max Mustermann"
                required
                className="w-full border border-gray-200 bg-white/70 rounded-xl px-4 py-3 text-gray-900 placeholder-gray-400 transition-all"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-sm font-semibold text-gray-700">Deine Adresse</label>
              <p className="text-xs text-gray-400 -mt-0.5">Wo soll dich der Fahrer abholen?</p>
              <AddressInput
                value={address}
                onChange={(v) => { setAddress(v); setAddressCoords(null); }}
                onLocationSelect={(loc: SelectedLocation) => { setAddress(loc.address); setAddressCoords(loc); }}
                placeholder="Musterstraße 5, 80333 München"
                required
                confirmed={!!addressCoords}
              />
            </div>

            {/* Driver toggle */}
            <div className={`rounded-2xl border-2 transition-all ${canDrive ? "border-emerald-300 bg-emerald-50/60" : "border-gray-200 bg-gray-50/60"}`}>
              <label className="flex items-center gap-4 cursor-pointer px-4 py-3.5">
                <div className="relative">
                  <input
                    type="checkbox"
                    checked={canDrive}
                    onChange={(e) => setCanDrive(e.target.checked)}
                    className="sr-only"
                  />
                  <div className={`w-11 h-6 rounded-full transition-all ${canDrive ? "bg-emerald-500" : "bg-gray-300"}`}>
                    <div className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all ${canDrive ? "left-5.5" : "left-0.5"}`} />
                  </div>
                </div>
                <div>
                  <p className={`font-bold text-sm ${canDrive ? "text-emerald-800" : "text-gray-700"}`}>
                    Ich kann fahren 🚗
                  </p>
                  <p className="text-xs text-gray-400">Ich habe ein Auto und nehme Mitfahrer mit</p>
                </div>
              </label>

              {canDrive && (
                <div className="px-4 pb-4 border-t border-emerald-200/60 pt-3">
                  <p className="text-xs font-semibold text-emerald-800 mb-2.5">
                    Wie viele Mitfahrer kannst du mitnehmen?
                  </p>
                  <div className="flex items-center gap-4">
                    <button
                      type="button"
                      onClick={() => setSeats(Math.max(1, seats - 1))}
                      className="w-9 h-9 rounded-xl bg-white border border-emerald-200 hover:bg-emerald-50 text-emerald-700 font-bold text-lg flex items-center justify-center transition-colors shadow-sm"
                    >
                      −
                    </button>
                    <div className="flex-1 text-center">
                      <span className="text-3xl font-extrabold text-emerald-700">{seats}</span>
                      <span className="text-sm text-emerald-500 ml-1.5">Personen</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSeats(Math.min(8, seats + 1))}
                      className="w-9 h-9 rounded-xl bg-white border border-emerald-200 hover:bg-emerald-50 text-emerald-700 font-bold text-lg flex items-center justify-center transition-colors shadow-sm"
                    >
                      +
                    </button>
                  </div>

                  {/* Max detour */}
                  <div className="mt-3 pt-3 border-t border-emerald-200/60">
                    <label className="flex items-center justify-between mb-1">
                      <span className="text-xs font-semibold text-emerald-800">Max. Umweg</span>
                      <span className="text-xs font-bold text-emerald-700">{maxDetourKm === null ? "unbegrenzt" : `${maxDetourKm} km`}</span>
                    </label>
                    <input type="range" min="0" max="50" step="5" value={maxDetourKm ?? 0}
                      onChange={(e) => { const v = parseInt(e.target.value); setMaxDetourKm(v === 0 ? null : v); }}
                      className="w-full accent-emerald-500" />
                    <div className="flex justify-between text-xs text-emerald-400 mt-0.5">
                      <span>unbegrenzt</span><span>50 km</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Return trip toggle */}
            <label className={`flex items-center gap-4 cursor-pointer p-4 rounded-2xl border-2 transition-all ${wantsReturn ? "border-indigo-300 bg-indigo-50/60" : "border-gray-200 bg-gray-50/60"}`}>
              <div className="relative" onClick={() => setWantsReturn(!wantsReturn)}>
                <div className={`w-11 h-6 rounded-full transition-all ${wantsReturn ? "bg-indigo-500" : "bg-gray-300"}`}>
                  <div className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all ${wantsReturn ? "left-5.5" : "left-0.5"}`} />
                </div>
              </div>
              <div>
                <p className={`font-bold text-sm ${wantsReturn ? "text-indigo-800" : "text-gray-700"}`}>Ich brauche auch eine Rückfahrt 🔄</p>
                <p className="text-xs text-gray-400">Wird bei der Optimierung berücksichtigt</p>
              </div>
            </label>

            {error && (
              <div className="flex items-start gap-2 bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm">
                <span>⚠️</span>
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full text-white font-bold py-3.5 rounded-xl disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <span className="inline-block w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  Wird eingetragen…
                </>
              ) : (
                "Teilnehmen →"
              )}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
