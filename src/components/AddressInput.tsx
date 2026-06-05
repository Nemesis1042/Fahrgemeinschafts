"use client";

import { useState, useEffect, useRef, useCallback } from "react";

interface NominatimAddress {
  road?: string;
  house_number?: string;
  suburb?: string;
  city_district?: string;
  city?: string;
  town?: string;
  village?: string;
  municipality?: string;
  postcode?: string;
  country?: string;
}

interface Suggestion {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
  address: NominatimAddress;
  type: string;
  class: string;
}

export interface SelectedLocation {
  address: string;
  lat: number;
  lng: number;
}

interface Props {
  value: string;
  onChange: (value: string) => void;
  /** Called when user picks a suggestion — includes exact coordinates */
  onLocationSelect?: (loc: SelectedLocation) => void;
  placeholder?: string;
  required?: boolean;
  hasError?: boolean;
  /** Show green checkmark when a suggestion was selected (coords confirmed) */
  confirmed?: boolean;
}

function formatAddress(s: Suggestion): string {
  const a = s.address;
  const street = [a.road, a.house_number].filter(Boolean).join(" ");
  const locality = a.city ?? a.town ?? a.village ?? a.municipality ?? "";
  const postcode = a.postcode ?? "";

  if (street && locality) {
    return postcode ? `${street}, ${postcode} ${locality}` : `${street}, ${locality}`;
  }
  if (locality) {
    return postcode ? `${postcode} ${locality}` : locality;
  }
  // fallback: first 3 meaningful parts of display_name
  return s.display_name.split(",").slice(0, 3).join(",").trim();
}

export default function AddressInput({
  value,
  onChange,
  onLocationSelect,
  placeholder,
  required,
  hasError,
  confirmed,
}: Props) {
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const skipNextSearch = useRef(false);

  const search = useCallback(async (q: string) => {
    if (q.trim().length < 3) { setSuggestions([]); setOpen(false); return; }
    setLoading(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=json&limit=6&addressdetails=1&accept-language=de`,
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
    if (skipNextSearch.current) { skipNextSearch.current = false; return; }
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => search(v), 350);
  }

  function select(s: Suggestion) {
    const addr = formatAddress(s);
    skipNextSearch.current = true;
    onChange(addr);
    onLocationSelect?.({ address: addr, lat: parseFloat(s.lat), lng: parseFloat(s.lon) });
    setSuggestions([]);
    setOpen(false);
    setActiveIndex(-1);
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (!open || suggestions.length === 0) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setActiveIndex(i => Math.min(i + 1, suggestions.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActiveIndex(i => Math.max(i - 1, 0)); }
    else if (e.key === "Enter" && activeIndex >= 0) { e.preventDefault(); select(suggestions[activeIndex]); }
    else if (e.key === "Escape") { setOpen(false); }
  }

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const icon = loading
    ? <span className="inline-block w-3.5 h-3.5 border-2 border-gray-300 border-t-indigo-400 rounded-full animate-spin" />
    : confirmed
      ? <span className="text-emerald-500 text-xs font-bold">✓</span>
      : <span className="text-gray-400 text-sm">📍</span>;

  const borderClass = hasError
    ? "border-amber-300 focus:border-amber-400"
    : confirmed
      ? "border-emerald-300 focus:border-emerald-400"
      : "border-gray-200";

  return (
    <div ref={containerRef} className="relative">
      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 select-none pointer-events-none z-10 flex items-center">
        {icon}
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
        className={`w-full border rounded-xl pl-9 pr-4 py-3 bg-white/70 text-gray-900 placeholder-gray-400 transition-all ${borderClass}`}
      />

      {open && suggestions.length > 0 && (
        <ul className="absolute z-50 w-full mt-1.5 bg-white border border-gray-100 rounded-2xl shadow-2xl shadow-black/10 overflow-hidden">
          {suggestions.map((s, i) => {
            const addr = formatAddress(s);
            const a = s.address;
            const locality = a.city ?? a.town ?? a.village ?? "";
            const country = a.country ?? "";
            return (
              <li
                key={s.place_id}
                onMouseDown={(e) => { e.preventDefault(); select(s); }}
                className={`flex items-start gap-3 px-4 py-3 cursor-pointer transition-colors border-b border-gray-50 last:border-0 ${
                  i === activeIndex ? "bg-indigo-50" : "hover:bg-gray-50"
                }`}
              >
                <span className="text-gray-300 text-xs mt-0.5 shrink-0">📍</span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-gray-900 truncate">{addr}</p>
                  {(locality || country) && (
                    <p className="text-xs text-gray-400 truncate mt-0.5">
                      {[locality, country].filter(Boolean).join(", ")}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
          <li className="px-4 py-1.5 text-xs text-gray-300 text-right">
            © OpenStreetMap
          </li>
        </ul>
      )}
    </div>
  );
}
