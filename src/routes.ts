// Hand-rolled hash router — two flat routes, no nesting, no data loading per route.
// react-router would be a dependency for what useSyncExternalStore + hashchange
// already does in a few lines (see docs/stack.md#decisiones).

import { useMemo, useSyncExternalStore } from "react";

export type Route =
  | { name: "index"; params: URLSearchParams }
  | { name: "case"; owner: string; repoName: string; pr: number; params: URLSearchParams };

function parseHash(hash: string): Route {
  const raw = hash.replace(/^#\/?/, "");
  const [path, query = ""] = raw.split("?");
  const params = new URLSearchParams(query);
  const segments = path.split("/").filter(Boolean);

  if (segments[0] === "case" && segments.length === 4) {
    const pr = Number(segments[3]);
    if (Number.isFinite(pr)) {
      return { name: "case", owner: segments[1], repoName: segments[2], pr, params };
    }
  }
  return { name: "index", params };
}

function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

export function useRoute(): Route {
  const hash = useSyncExternalStore(
    subscribe,
    () => window.location.hash,
    () => "",
  );
  return useMemo(() => parseHash(hash), [hash]);
}

export function navigate(path: string, params?: URLSearchParams): void {
  const query = params?.toString();
  window.location.hash = query ? `${path}?${query}` : path;
}

export function caseHref(owner: string, repoName: string, pr: number, params?: URLSearchParams): string {
  const query = params?.toString();
  return `#/case/${owner}/${repoName}/${pr}${query ? `?${query}` : ""}`;
}
