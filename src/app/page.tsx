"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import AddressInput, { SelectedLocation } from "@/components/AddressInput";

export default function Home() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [destination, setDestination] = useState("");
  const [destCoords, setDestCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [date, setDate] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          destination,
          date: date || undefined,
          lat: destCoords?.lat,
          lng: destCoords?.lng,
        }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Fehler beim Erstellen");
      }
      const event = await res.json();
      router.push(`/event/${event.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unbekannter Fehler");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen flex flex-col items-center justify-center p-4 relative overflow-hidden">
      {/* Background blobs */}
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -top-32 -left-32 w-96 h-96 rounded-full bg-indigo-200/50 blur-3xl" />
        <div className="absolute -bottom-32 -right-32 w-96 h-96 rounded-full bg-violet-200/50 blur-3xl" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full bg-purple-100/30 blur-3xl" />
      </div>

      <div className="w-full max-w-md animate-fade-in">
        {/* Logo & hero */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-3xl bg-white shadow-lg shadow-indigo-200/50 mb-5 text-4xl">
            🚗
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight gradient-text mb-2">
            Fahrgemeinschaft
          </h1>
          <p className="text-gray-500 text-base">
            Erstelle ein Event — wir finden die optimale Route für alle.
          </p>
        </div>

        {/* Card */}
        <div className="glass rounded-3xl shadow-xl shadow-indigo-100/60 border border-white/80 p-8">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-1">
              <label className="block text-sm font-semibold text-gray-700">
                Event-Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="z.B. Karls Geburtstagsparty"
                required
                className="w-full border border-gray-200 bg-white/70 rounded-xl px-4 py-3 text-gray-900 placeholder-gray-400 transition-all"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-sm font-semibold text-gray-700">
                Zieladresse
              </label>
              <AddressInput
                value={destination}
                onChange={(v) => { setDestination(v); setDestCoords(null); }}
                onLocationSelect={(loc: SelectedLocation) => { setDestination(loc.address); setDestCoords(loc); }}
                placeholder="Musterstraße 1, 80333 München"
                required
                confirmed={!!destCoords}
              />
            </div>

            <div className="space-y-1">
              <label className="block text-sm font-semibold text-gray-700">
                Datum <span className="font-normal text-gray-400">(optional)</span>
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-base select-none">📅</span>
                <input
                  type="datetime-local"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full border border-gray-200 bg-white/70 rounded-xl pl-9 pr-4 py-3 text-gray-900 transition-all"
                />
              </div>
            </div>

            {error && (
              <div className="flex items-start gap-2 bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm">
                <span className="mt-px">⚠️</span>
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full text-white font-bold py-3.5 rounded-xl disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <span className="inline-block w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  Wird erstellt…
                </>
              ) : (
                "Event erstellen →"
              )}
            </button>
          </form>
        </div>

        {/* Join link */}
        <div className="mt-6 text-center">
          <p className="text-sm text-gray-500">
            Eingeladen worden?{" "}
            <button
              className="text-indigo-600 font-semibold hover:underline underline-offset-2"
              onClick={() => {
                const code = prompt("Einladungscode eingeben:");
                if (code) router.push(`/join/${code.trim()}`);
              }}
            >
              Code eingeben
            </button>
          </p>
        </div>
      </div>

      {/* Feature pills */}
      <div className="mt-14 flex flex-wrap gap-3 justify-center animate-fade-in-delay">
        {["🗺️ Geografische Optimierung", "🔗 Einladungslinks", "⚡ Sofort-Ergebnis"].map((f) => (
          <span key={f} className="text-xs font-medium text-gray-500 bg-white/70 border border-gray-200 rounded-full px-3.5 py-1.5 shadow-sm">
            {f}
          </span>
        ))}
      </div>
    </main>
  );
}
