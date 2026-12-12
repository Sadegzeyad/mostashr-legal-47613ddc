import { useEffect, useState } from "react";

let globalSearchQuery = "";
const listeners = new Set<(q: string) => void>();

export function setGlobalSearch(q: string) {
  globalSearchQuery = q;
  listeners.forEach((l) => l(q));
}

export function useGlobalSearch() {
  const [searchQuery, setSearchState] = useState(globalSearchQuery);

  useEffect(() => {
    const listener = (q: string) => setSearchState(q);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  return {
    searchQuery,
    setSearchQuery: setGlobalSearch,
  };
}
