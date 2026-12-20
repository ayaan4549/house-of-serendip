import { syncFinance } from "@/modules/finance/finance";
import { releaseMedia } from "@/modules/media/local-files";
import { createContext, useContext, useRef, useState, type ReactNode } from "react";
import { initialRetail, type RetailState } from "./retail";
import type { Workspace } from "@/modules/admin/model";
type Store = {
  state: RetailState;
  update: (fn: (current: RetailState) => RetailState) => void;
  setWorkspace: (workspace: Workspace) => void;
  reset: () => void;
};
const Context = createContext<Store | null>(null);
export function RetailProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState(initialRetail);
  const current = useRef(state);
  function update(fn: (state: RetailState) => RetailState) {
    const next = syncFinance(fn(current.current));
    // Revoke removed local video URLs, including reset. No media goes to the server.
    const active = new Set(
      next.workspace.submissions.flatMap((p) => p.media?.map((a) => a.src) ?? []),
    );
    releaseMedia(
      current.current.workspace.submissions
        .flatMap((p) => p.media ?? [])
        .filter((a) => !active.has(a.src)),
    );
    current.current = next;
    setState(next);
  }
  return (
    <Context.Provider
      value={{
        state,
        update,
        setWorkspace: (workspace) => update((s) => ({ ...s, workspace })),
        reset: () => update(() => initialRetail()),
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useOptionalRetail() {
  return useContext(Context);
}
export function useRetail() {
  const ctx = useOptionalRetail();
  if (!ctx) throw new Error("Retail demo provider unavailable.");
  return ctx;
}
