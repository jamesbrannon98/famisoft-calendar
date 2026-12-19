import { useEffect, useSyncExternalStore } from "react";

export type ColorScheme = "light" | "dark";

const query = "(prefers-color-scheme: dark)";

function subscribe(onChange: () => void): () => void {
  const media = window.matchMedia(query);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function current(): ColorScheme {
  return window.matchMedia(query).matches ? "dark" : "light";
}

export function useColorScheme(): ColorScheme {
  const scheme = useSyncExternalStore(subscribe, current);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", scheme === "dark");
  }, [scheme]);
  return scheme;
}
