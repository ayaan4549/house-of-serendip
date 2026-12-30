import { useEffect, useState } from "react";
import { getLaunchStatus } from "@/server/api";
import type { LaunchService } from "@/lib/launch-messages";

type Status = Awaited<ReturnType<typeof getLaunchStatus>>;
let pending: Promise<Status> | null = null;
const load = () =>
  (pending ??= getLaunchStatus().finally(() => setTimeout(() => (pending = null), 30_000)));

/**
 * Whether a service is open, and what to tell visitors if it is not. The server decides and enforces this;
 * until it answers, everything is treated as closed. Each service has its own requirements and its own
 * switch in Super Admin → System → Launch controls.
 */
export function useLaunch(service: LaunchService): { open: boolean | null; message: string } {
  const [state, setState] = useState<{ open: boolean | null; message: string }>({
    open: null,
    message: "",
  });
  useEffect(() => {
    load().then(
      (s) => setState({ open: s.services[service], message: s.messages[service] }),
      () =>
        setState({
          open: false,
          message: "This is not available at the moment. Please try again later.",
        }),
    );
  }, [service]);
  return state;
}

/** Just the open/closed answer (null while loading). */
export function useLaunchOpen(service: LaunchService): boolean | null {
  return useLaunch(service).open;
}
