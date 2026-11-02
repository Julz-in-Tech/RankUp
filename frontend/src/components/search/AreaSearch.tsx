import { Loader2, MapPin, Search } from "lucide-react";
import { useEffect, useId, useState } from "react";

import { useAreaSearch } from "../../api/queries";
import type { Area } from "../../api/types";

function useDebounced<T>(value: T, ms: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return debounced;
}

const KIND_LABELS: Record<string, string> = {
  suburb: "Suburb",
  township: "Township",
  cbd: "City centre",
  landmark: "Landmark",
  shopping_centre: "Shopping centre",
  municipality: "Municipality",
};

interface AreaSearchProps {
  label: string;
  placeholder?: string;
  onSelect: (area: Area) => void;
  size?: "md" | "lg";
}

/**
 * Accessible autocomplete (WAI-ARIA combobox pattern): arrow keys move through
 * suggestions, Enter picks one, Escape closes the list.
 */
export function AreaSearch({ label, placeholder, onSelect, size = "md" }: AreaSearchProps) {
  const id = useId();
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const query = useDebounced(text, 250);
  const { data: areas = [], isFetching, isError } = useAreaSearch(query);

  const showList = open && query.trim().length >= 2;

  function choose(area: Area) {
    setText(area.name);
    setOpen(false);
    setActive(-1);
    onSelect(area);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(i + 1, areas.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (event.key === "Enter" && showList) {
      event.preventDefault();
      const area = areas[active >= 0 ? active : 0];
      if (area) choose(area);
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  }

  const inputSize = size === "lg" ? "py-4 pl-12 text-lg" : "py-2.5 pl-10";

  return (
    <div className="relative">
      <label htmlFor={`${id}-input`} className="sr-only">
        {label}
      </label>
      <Search
        className={`pointer-events-none absolute top-1/2 -translate-y-1/2 text-slate-400 ${size === "lg" ? "left-4 h-5 w-5" : "left-3 h-4 w-4"}`}
        aria-hidden="true"
      />
      <input
        id={`${id}-input`}
        type="search"
        role="combobox"
        aria-expanded={showList}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `${id}-opt-${active}` : undefined}
        autoComplete="off"
        maxLength={100}
        value={text}
        placeholder={placeholder}
        onChange={(e) => {
          setText(e.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={onKeyDown}
        className={`w-full rounded-2xl border border-slate-300 bg-white pr-10 text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/30 ${inputSize}`}
      />
      {isFetching && (
        <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-slate-400" aria-hidden="true" />
      )}

      {showList && (
        <ul
          id={`${id}-list`}
          role="listbox"
          aria-label={`${label} suggestions`}
          className="absolute z-[1000] mt-2 max-h-72 w-full overflow-auto rounded-2xl border border-slate-200 bg-white py-1 shadow-lg"
        >
          {isError && <li className="px-4 py-3 text-sm text-danger-700">Search isn't available right now.</li>}
          {!isError && !isFetching && areas.length === 0 && (
            <li className="px-4 py-3 text-sm text-slate-600">No matching places yet. Try another name.</li>
          )}
          {areas.map((area, index) => (
            <li
              key={area.id}
              id={`${id}-opt-${index}`}
              role="option"
              aria-selected={index === active}
              onMouseDown={(e) => {
                e.preventDefault();
                choose(area);
              }}
              className={`flex cursor-pointer items-center gap-3 px-4 py-2.5 ${index === active ? "bg-brand-50" : "hover:bg-slate-50"}`}
            >
              <MapPin className="h-4 w-4 shrink-0 text-brand-700" aria-hidden="true" />
              <span className="flex-1 text-slate-900">{area.name}</span>
              <span className="text-xs text-slate-500">{KIND_LABELS[area.kind] ?? area.kind}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
