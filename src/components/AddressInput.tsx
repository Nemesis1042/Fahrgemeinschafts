"use client";

import { useState, useEffect, useRef, useCallback } from "react";

interface Suggestion {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
}

interface Props {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  hasError?: boolean;
}

export default function AddressInput({ value, onChange, placeholder, required, hasError }: Props) {
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const search = useCallback(async (q: string) => {
    if (q.trim().length < 3) { setSuggestions([]); setOpen(false); return; }
    setLoading(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=json&limit=5&addressdetails=0`,
        { headers: { "User-Agent": "Fahrgemeinschafts-App/1.0" } }
      );
      const data: Suggestion[] = await res.json();
      setSuggestions(data);
      setOpen(data.length > 0);
      setActiveIndex(-1);
    } catch {
      setSuggestions([]);
    } finally {
      setLoading(false);
    }
  }, []);

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const v = e.target.value;
    onChange(v);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => search(v), 320);
  }

  function select(s: Suggestion) {
    // Use a shorter, cleaner form of the display name
    const short = s.display_name.split(",").slice(0, 4).join(",").trim();
    onChange(short);
    setSuggestions([]);
    setOpen(false);
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (!open) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setActiveIndex(i => Math.min(i + 1, suggestions.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActiveIndex(i => Math.max(i - 1, -1)); }
    else if (e.key === "Enter" && activeIndex >= 0) { e.preventDefault(); select(suggestions[activeIndex]); }
    else if (e.key === "Escape") { setOpen(false); }
  }

  // Close on outside click
  useEffect(() => {
    function handler(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  return (
    <div ref={containerRef} className="relative">
      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-sm select-none pointer-events-none z-10">
        {loading ? (
          <span className="inline-block w-3.5 h-3.5 border-2 border-gray-300 border-t-indigo-400 rounded-full animate-spin" />
        ) : "📍"}
      </span>
      <input
        type="text"
        value={value}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        onFocus={() => suggestions.length > 0 && setOpen(true)}
        placeholder={placeholder}
        required={required}
        autoComplete="off"
        className={`w-full border rounded-xl pl-9 pr-4 py-3 bg-white/70 text-gray-900 placeholder-gray-400 transition-all ${
          hasError ? "border-amber-300 focus:border-amber-500" : "border-gray-200"
        }`}
      />

      {open && suggestions.length > 0 && (
        <ul className="absolute z-50 w-full mt-1.5 bg-white border border-gray-200 rounded-2xl shadow-xl shadow-black/10 overflow-hidden">
          {suggestions.map((s, i) => {
            const parts = s.display_name.split(",");
            const main = parts[0];
            const sub = parts.slice(1, 4).join(",").trim();
            return (
              <li
                key={s.place_id}
                onMouseDown={() => select(s)}
                className={`flex items-start gap-3 px-4 py-3 cursor-pointer transition-colors border-b border-gray-50 last:border-0 ${
                  i === activeIndex ? "bg-indigo-50" : "hover:bg-gray-50"
                }`}
              >
                <span className="text-gray-300 text-xs mt-0.5 shrink-0">📍</span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-gray-900 truncate">{main}</p>
                  <p className="text-xs text-gray-400 truncate">{sub}</p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
