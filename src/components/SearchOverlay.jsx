import { useEffect, useRef, useState } from 'react';
import { MapPin, Navigation } from 'lucide-react';
import { useDebounce } from '../hooks/useDebounce.js';
import { searchLocations } from '../services/openMeteo.js';

function toPlace(result) {
  const lat = result.latitude ?? result.lat;
  const lon = result.longitude ?? result.lon;
  return {
    name: result.name,
    label: [result.name, result.admin1, result.country].filter(Boolean).join(', '),
    lat,
    lon,
    latitude: lat,
    longitude: lon,
  };
}

export default function SearchOverlay({
  origin,
  destination,
  inputRef,
  onSelectDestination,
  onSetOrigin,
}) {
  const [mode, setMode] = useState('destination');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const resultsRef = useRef(null);
  const debouncedQuery = useDebounce(query, 350);

  useEffect(() => {
    const trimmed = debouncedQuery.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setHasSearched(false);
      setIsSearching(false);
      return undefined;
    }

    const controller = new AbortController();
    setIsSearching(true);
    searchLocations(trimmed, { signal: controller.signal })
      .then((places) => {
        if (!controller.signal.aborted) setResults(places.map(toPlace));
      })
      .catch(() => {
        if (!controller.signal.aborted) setResults([]);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsSearching(false);
          setHasSearched(true);
        }
      });

    return () => controller.abort();
  }, [debouncedQuery]);

  function choose(place) {
    if (mode === 'origin') {
      onSetOrigin(place);
      setMode('destination');
    } else {
      onSelectDestination(place);
    }
    setQuery('');
    setResults([]);
    setHasSearched(false);
  }

  const showDropdown = query.trim().length >= 2;

  function moveFocus(index) {
    const options = resultsRef.current?.querySelectorAll('[role="option"]');
    if (!options?.length) return;
    const target = (index + options.length) % options.length;
    options[target]?.focus();
  }

  function handleInputKeyDown(event) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      moveFocus(0);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      moveFocus(-1);
    } else if (event.key === 'Escape') {
      setQuery('');
      setResults([]);
      setHasSearched(false);
    } else if (event.key === 'Enter' && results.length > 0) {
      event.preventDefault();
      choose(results[0]);
    }
  }

  function handleOptionKeyDown(event, index) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      moveFocus(index + 1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      moveFocus(index - 1);
    }
  }

  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-[500] p-3 sm:p-5">
      <div className="pointer-events-auto mx-auto max-w-xl">
        <form
          onSubmit={(event) => event.preventDefault()}
          className="flex items-center gap-2 rounded-full border border-white/70 bg-white/90 px-3 py-2 shadow-lg backdrop-blur"
        >
          <MapPin size={18} className="shrink-0 text-sky-700" aria-hidden="true" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={handleInputKeyDown}
            autoComplete="off"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={showDropdown}
            aria-controls="skyroute-search-results"
            aria-label={mode === 'origin' ? 'Set your starting location' : 'Search a destination'}
            placeholder={
              mode === 'origin' ? 'Set your starting location' : 'Where are you heading?'
            }
            className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-slate-500"
          />
          <button
            type="button"
            onClick={() => {
              setMode((current) => (current === 'origin' ? 'destination' : 'origin'));
              setQuery('');
              setResults([]);
              inputRef.current?.focus();
            }}
            className="shrink-0 rounded-full bg-sky-700 px-3 py-1.5 text-xs font-medium text-white"
          >
            {mode === 'origin' ? 'Search destination' : 'Set start'}
          </button>
        </form>

        {origin?.isFallback && (
          <button
            type="button"
            onClick={() => {
              setMode('origin');
              inputRef.current?.focus();
            }}
            className="pointer-events-auto mt-2 rounded-full border border-amber-200 bg-amber-50/90 px-3 py-1 text-xs text-amber-900 shadow"
          >
            Using default location • Tap to set yours
          </button>
        )}

        {showDropdown && (
          <div
            id="skyroute-search-results"
            ref={resultsRef}
            role="listbox"
            className="pointer-events-auto mt-2 overflow-hidden rounded-2xl border border-white/70 bg-white/95 shadow-xl backdrop-blur"
          >
            {isSearching && <p className="px-4 py-3 text-sm text-slate-500">Searching…</p>}
            {!isSearching && results.length === 0 && (
              <p className="px-4 py-3 text-sm text-slate-600">
                {hasSearched
                  ? 'No matching locations found. Try a nearby city or landmark.'
                  : 'Type at least 2 characters.'}
              </p>
            )}
            {!isSearching &&
              results.map((place, index) => (
                <button
                  key={`${place.latitude},${place.longitude}`}
                  type="button"
                  role="option"
                  aria-selected="false"
                  onKeyDown={(event) => handleOptionKeyDown(event, index)}
                  onClick={() => choose(place)}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm hover:bg-slate-100"
                >
                  <Navigation size={15} className="shrink-0 text-slate-500" aria-hidden="true" />
                  <span className="truncate">{place.label}</span>
                </button>
              ))}
          </div>
        )}

        {destination && !showDropdown && (
          <p className="pointer-events-none mt-2 truncate text-xs text-slate-700">
            Route to {destination.label}
          </p>
        )}
      </div>
    </div>
  );
}
