"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";

export default function JoinPage() {
  const { code } = useParams<{ code: string }>();
  const router = useRouter();

  const [eventId, setEventId] = useState<string | null>(null);
  const [eventName, setEventName] = useState("");
  const [eventDest, setEventDest] = useState("");
  const [notFound, setNotFound] = useState(false);

  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [canDrive, setCanDrive] = useState(false);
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
        body: JSON.stringify({ name, address, canDrive, seats: canDrive ? seats : 0 }),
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
      <main className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-lg p-8 text-center max-w-sm w-full">
          <div className="text-4xl mb-3">❌</div>
          <h2 className="text-lg font-semibold text-gray-900">Einladung nicht gefunden</h2>
          <p className="text-gray-500 text-sm mt-2">Der Code <strong>{code}</strong> ist ungültig.</p>
          <Link href="/" className="mt-4 inline-block text-indigo-600 hover:underline text-sm">
            Zurück zur Startseite
          </Link>
        </div>
      </main>
    );
  }

  if (!eventId) {
    return (
      <main className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center">
        <div className="text-gray-500">Lade Einladung...</div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-lg p-8 w-full max-w-md">
        <div className="text-center mb-6">
          <div className="text-4xl mb-2">🎉</div>
          <h1 className="text-2xl font-bold text-gray-900">Du wurdest eingeladen!</h1>
          <p className="text-gray-600 font-medium mt-1">{eventName}</p>
          <p className="text-gray-400 text-sm">📍 {eventDest}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Dein Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Max Mustermann"
              required
              className="w-full border border-gray-300 rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Deine Adresse (Abholpunkt)</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Musterstraße 5, 80333 München"
              required
              className="w-full border border-gray-300 rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="p-4 bg-gray-50 rounded-xl space-y-3">
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={canDrive}
                onChange={(e) => setCanDrive(e.target.checked)}
                className="w-5 h-5 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span className="font-medium text-gray-800">Ich kann fahren 🚗</span>
            </label>

            {canDrive && (
              <div>
                <label className="block text-sm text-gray-600 mb-1">
                  Wie viele Mitfahrer kannst du mitnehmen?
                </label>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setSeats(Math.max(1, seats - 1))}
                    className="w-9 h-9 rounded-full bg-gray-200 hover:bg-gray-300 font-bold text-lg flex items-center justify-center"
                  >
                    −
                  </button>
                  <span className="text-xl font-bold text-gray-900 w-8 text-center">{seats}</span>
                  <button
                    type="button"
                    onClick={() => setSeats(Math.min(8, seats + 1))}
                    className="w-9 h-9 rounded-full bg-gray-200 hover:bg-gray-300 font-bold text-lg flex items-center justify-center"
                  >
                    +
                  </button>
                  <span className="text-sm text-gray-500">Personen</span>
                </div>
              </div>
            )}
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg px-4 py-3 text-sm">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white font-semibold py-3 rounded-lg transition-colors"
          >
            {loading ? "Wird eingetragen..." : "Teilnehmen"}
          </button>
        </form>
      </div>
    </main>
  );
}
