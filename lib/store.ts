"use client";
// Client-side store persisted to localStorage. Uses useSyncExternalStore so the server
// render shows a skeleton and the browser renders saved state with no hydration mismatch.
import { useSyncExternalStore } from "react";
import type { AppState, Workspace } from "./types";
import { STATE_VERSION, STORAGE_KEY, createSampleState } from "./seed";

let state: AppState | null = null;
const listeners = new Set<() => void>();

function isValid(s: unknown): s is AppState {
  if (!s || typeof s !== "object") return false;
  const x = s as AppState;
  return x.version === STATE_VERSION && typeof x.activeId === "string" && !!x.workspaces && !!x.workspaces[x.activeId] && Array.isArray(x.order);
}

function load(): AppState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (isValid(parsed)) return parsed;
    }
  } catch {
    // Corrupt or blocked storage: fall back to the sample.
  }
  return createSampleState();
}

function persist(s: AppState) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {
    // Storage full or blocked (private mode). The app keeps working in memory.
  }
}

function getSnapshot(): AppState {
  if (state === null) state = load();
  return state;
}

function getServerSnapshot(): AppState | null {
  return null;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      state = load();
      cb();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

export function setAppState(updater: (s: AppState) => AppState) {
  state = updater(getSnapshot());
  persist(state);
  listeners.forEach((l) => l());
}

/** Returns null during server render / before hydration. */
export function useAppState(): AppState | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function useWorkspace(): Workspace | null {
  const s = useAppState();
  return s ? s.workspaces[s.activeId] ?? null : null;
}

/** Update the active workspace with a mutable draft (deep-cloned first). */
export function updateWorkspace(mutate: (draft: Workspace) => void) {
  setAppState((s) => {
    const ws = s.workspaces[s.activeId];
    if (!ws) return s;
    const draft: Workspace = structuredClone(ws);
    mutate(draft);
    return { ...s, workspaces: { ...s.workspaces, [s.activeId]: draft } };
  });
}

export function addWorkspace(ws: Workspace) {
  setAppState((s) => ({
    ...s,
    activeId: ws.dinner.id,
    workspaces: { ...s.workspaces, [ws.dinner.id]: ws },
    order: [...s.order.filter((id) => id !== ws.dinner.id), ws.dinner.id],
  }));
}

export function switchWorkspace(id: string) {
  setAppState((s) => (s.workspaces[id] ? { ...s, activeId: id } : s));
}

export function deleteWorkspace(id: string) {
  setAppState((s) => {
    if (s.order.length <= 1) return s;
    const rest = { ...s.workspaces };
    delete rest[id];
    const order = s.order.filter((x) => x !== id);
    return { ...s, workspaces: rest, order, activeId: s.activeId === id ? order[0] : s.activeId };
  });
}

export function resetDemo() {
  setAppState(() => createSampleState());
}

/** Load (or reload) only the sample dinner, keeping any other dinners. */
export function loadSampleDinner() {
  const sample = createSampleState();
  const ws = sample.workspaces[sample.activeId];
  addWorkspace(ws);
}
