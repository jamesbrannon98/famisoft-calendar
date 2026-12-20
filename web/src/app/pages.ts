import { useCallback, useEffect, useRef, useState } from "react";

export type Page = "calendar" | "tasks";

function pageOfPath(): Page {
  return window.location.pathname === "/tasks" ? "tasks" : "calendar";
}

export function usePage(): [Page, (page: Page) => void] {
  const [page, setPage] = useState<Page>(pageOfPath);
  const calendarSearch = useRef("");

  useEffect(() => {
    const onPop = () => setPage(pageOfPath());
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const navigate = useCallback((next: Page) => {
    const current = pageOfPath();
    if (next === current) return;
    if (current === "calendar") calendarSearch.current = window.location.search;
    window.history.pushState(null, "", next === "tasks" ? "/tasks" : `/${calendarSearch.current}`);
    setPage(next);
  }, []);

  return [page, navigate];
}
