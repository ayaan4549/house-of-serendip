import { useEffect, useState } from "react";
import { getLaunchStatus } from "@/server/api";

/** Whether new registrations and ordering are open (server decides; default closed until known). */
export function useLaunchOpen(): boolean | null {
  const [open, setOpen] = useState<boolean | null>(null);
  useEffect(() => {
    getLaunchStatus()
      .then((s) => setOpen(s.open))
      .catch(() => setOpen(false));
  }, []);
  return open;
}

export const LAUNCH_MESSAGE =
  "New accounts and online orders open soon, once our privacy notice, trading information and policies are published.";
