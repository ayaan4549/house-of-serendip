import { createContext, useContext, type ReactNode } from "react";
import { WEBSITE_COPY } from "./website-copy";

export type SiteCopy = Record<keyof typeof WEBSITE_COPY, string>;
const SiteCopyContext = createContext<SiteCopy>({ ...WEBSITE_COPY });

/** Published website text from the database (falls back to the built-in copy). */
export function SiteCopyProvider({
  copy,
  children,
}: {
  copy: SiteCopy | undefined;
  children: ReactNode;
}) {
  return (
    <SiteCopyContext.Provider value={copy ?? { ...WEBSITE_COPY }}>
      {children}
    </SiteCopyContext.Provider>
  );
}
export const useSiteCopy = () => useContext(SiteCopyContext);
