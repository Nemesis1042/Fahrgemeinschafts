"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import AddressInput, { SelectedLocation } from "@/components/AddressInput";

interface SavedEvent { id: string; name: string; destination: string; createdAt: string; }

export default function Home() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [destination, setDestination] = useState("");
  const [destCoords, setDestCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [date, setDate] = useState("");
  const [adminPin, setAdminPin] = useState("");
  const [costPerKm, setCostPerKm] = useState("0.20");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [savedEvents, setSavedEvents] = useState<SavedEvent[]>([]);

  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem("fg_events") ?? "[]");
      setSavedEvents(stored);
    } catch { /* ignore */ }
  }, []);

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
          adminPin: adminPin || undefined,
          costPerKm: (v => isNaN(v) ? 0.20 : v)(parseFloat(costPerKm)),
        }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Fehler beim Erstellen");
      }
      const event = await res.json();

      // Save to localStorage dashboard
      const newEntry: SavedEvent = { id: event.id, name: event.name, destination: event.destination, createdAt: event.createdAt };
      const updated = [newEntry, ...savedEvents].slice(0, 10);
      localStorage.setItem("fg_events", JSON.stringify(updated));

      router.push(`/event/${event.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unbekannter Fehler");
    } finally {
      setLoading(false);
    }
  }

  function removeFromDashboard(id: string) {
    const updated = savedEvents.filter(e => e.id !== id);
    setSavedEvents(updated);
    localStorage.setItem("fg_events", JSON.stringify(updated));
  }

  return (
    <main className="min-h-screen flex flex-col items-center justify-center p-4 relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -top-32 -left-32 w-96 h-96 rounded-full bg-indigo-200/50 blur-3xl" />
        <div className="absolute -bottom-32 -right-32 w-96 h-96 rounded-full bg-violet-200/50 blur-3xl" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full bg-purple-100/30 blur-3xl" />
      </div>

      <div className="w-full max-w-md animate-fade-in">
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-3xl bg-white shadow-lg shadow-indigo-200/50 mb-5 text-4xl">🚗</div>
          <h1 className="text-4xl font-extrabold tracking-tight gradient-text mb-2">Fahrgemeinschaft</h1>
          <p className="text-gray-500 text-base">Erstelle ein Event — wir finden die optimale Route für alle.</p>
        </div>

        {/* My Events Dashboard */}
        {savedEvents.length > 0 && (
          <div className="glass rounded-3xl shadow-xl border border-white/80 p-5 mb-4">
            <h2 className="text-sm font-bold text-gray-700 mb-3">Meine Events</h2>
            <ul className="space-y-2">
              {savedEvents.map(ev => (
                <li key={ev.id} className="flex items-center gap-2">
                  <button
                    onClick={() => router.push(`/event/${ev.id}`)}
                    className="flex-1 text-left p-2.5 rounded-xl hover:bg-indigo-50 transition-colors min-w-0"
                  >
                    <p className="text-sm font-semibold text-gray-900 truncate">{ev.name}</p>
                    <p className="text-xs text-gray-400 truncate">📍 {ev.destination}</p>
                  </button>
                  <button
                    onClick={() => removeFromDashboard(ev.id)}
                    className="w-7 h-7 rounded-lg flex items-center justify-center text-gray-300 hover:text-gray-500 hover:bg-gray-100 transition-colors shrink-0 text-xs"
                    title="Aus Liste entfernen"
                  >✕</button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="glass rounded-3xl shadow-xl shadow-indigo-100/60 border border-white/80 p-8">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-1">
              <label className="block text-sm font-semibold text-gray-700">Event-Name</label>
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
              <label className="block text-sm font-semibold text-gray-700">Zieladresse</label>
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

            {/* Advanced options toggle */}
            <button
              type="button"
              onClick={() => setShowAdvanced(!showAdvanced)}
              className="text-xs font-medium text-indigo-500 hover:text-indigo-700 transition-colors flex items-center gap-1"
            >
              {showAdvanced ? "▾" : "▸"} Erweiterte Einstellungen
            </button>

            {showAdvanced && (
              <div className="space-y-4 p-4 bg-gray-50/80 rounded-2xl border border-gray-100">
                <div className="space-y-1">
                  <label className="block text-sm font-semibold text-gray-700">
                    Admin-PIN <span className="font-normal text-gray-400">(optional)</span>
                  </label>
                  <p className="text-xs text-gray-400">Schützt das Bearbeiten und Löschen von Teilnehmern</p>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-sm select-none">🔒</span>
                    <input
                      type="text"
                      value={adminPin}
                      onChange={(e) => setAdminPin(e.target.value)}
                      placeholder="z.B. 1234"
                      maxLength={8}
                      className="w-full border border-gray-200 bg-white/70 rounded-xl pl-9 pr-4 py-3 text-gray-900 placeholder-gray-400 transition-all"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-sm font-semibold text-gray-700">Spritkosten pro km</label>
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <input
                        type="number"
                        value={costPerKm}
                        onChange={(e) => setCostPerKm(e.target.value)}
                        min="0" max="2" step="0.01"
                        className="w-full border border-gray-200 bg-white/70 rounded-xl px-4 py-3 text-gray-900 transition-all"
                      />
                    </div>
                    <span className="text-sm text-gray-500 font-medium shrink-0">€ / km</span>
                  </div>
                  <p className="text-xs text-gray-400">Wird für die Kostenaufteilung verwendet</p>
                </div>
              </div>
            )}

            {error && (
              <div className="flex items-start gap-2 bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm">
                <span className="mt-px">⚠️</span><span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full text-white font-bold py-3.5 rounded-xl disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {loading ? (
                <><span className="inline-block w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />Wird erstellt…</>
              ) : "Event erstellen →"}
            </button>
          </form>
        </div>

        <div className="mt-6 text-center">
          <p className="text-sm text-gray-500">
            Eingeladen worden?{" "}
            <button
              className="text-indigo-600 font-semibold hover:underline underline-offset-2"
              onClick={() => { const code = prompt("Einladungscode eingeben:"); if (code) router.push(`/join/${code.trim()}`); }}
            >
              Code eingeben
            </button>
          </p>
        </div>
      </div>

      <div className="mt-14 flex flex-wrap gap-3 justify-center animate-fade-in-delay">
        {["🗺️ Geografische Optimierung", "🔗 Einladungslinks", "💶 Kostenaufteilung", "⚡ Sofort-Ergebnis"].map((f) => (
          <span key={f} className="text-xs font-medium text-gray-500 bg-white/70 border border-gray-200 rounded-full px-3.5 py-1.5 shadow-sm">{f}</span>
        ))}
      </div>
    </main>
  );
}
