"use client";
import { useWorkspace } from "./store";
import type { Workspace } from "./types";

/** Pages only render after the store hydrates (the shell shows a skeleton before), so ws is always set. */
export function useWs(): Workspace {
  const ws = useWorkspace();
  if (!ws) throw new Error("Workspace not loaded");
  return ws;
}
