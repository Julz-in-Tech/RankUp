/**
 * "Recent searches" on the home page (decision D10):
 * stored ONLY in this browser, area names + ids only (no coordinates), max 5.
 */

const KEY = "rankup.recentSearches";
const MAX = 5;

export interface RecentSearch {
  id: string;
  name: string;
}

export function getRecentSearches(): RecentSearch[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((r) => typeof r?.id === "string" && typeof r?.name === "string")
      .map(({ id, name }) => ({ id, name }))
      .slice(0, MAX);
  } catch {
    return []; // private browsing or corrupted value
  }
}

export function addRecentSearch(search: RecentSearch): RecentSearch[] {
  const next = [{ id: search.id, name: search.name }, ...getRecentSearches().filter((r) => r.id !== search.id)].slice(
    0,
    MAX,
  );
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage blocked: the feature simply doesn't remember.
  }
  return next;
}

export function clearRecentSearches(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}
