import { useEffect, useState } from "react";
import { getLaunchStatus } from "@/server/api";

type Service =
  | "artisanRegistration"
  | "customerRegistration"
  | "wholesaleApplications"
  | "retailOrdering"
  | "wholesaleOrdering";

/**
 * Whether a service is open (server decides and enforces; default closed until known). Each service
 * needs the policies published and the owner's own switch in Super Admin → System → Launch controls.
 */
export function useLaunchOpen(service: Service): boolean | null {
  const [open, setOpen] = useState<boolean | null>(null);
  useEffect(() => {
    getLaunchStatus()
      .then((s) => setOpen(s.services[service]))
      .catch(() => setOpen(false));
  }, [service]);
  return open;
}

export const LAUNCH_MESSAGE = "New accounts and online orders open soon.";
