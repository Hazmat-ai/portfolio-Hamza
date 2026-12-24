"use client";
import { createContext, useContext, type ReactNode } from "react";
import type content from "@/data/convergence/content.json";

export type UxDocument = (typeof content.uxDocuments)[number];
/** The parts of content.json the home and résumé pages render on the client.
 *  Server pages pick these out so the whole file stays out of the bundle. */
export interface ContentData {
  sources: typeof content.sources;
  docGroups: number[][];
  uxDocuments: UxDocument[];
  demoKinds: Record<string, string>;
  caseKeys: string[];
}
const ContentDataContext = createContext<ContentData | null>(null);
export function ContentDataProvider({
  value,
  children,
}: {
  value: ContentData;
  children: ReactNode;
}) {
  return (
    <ContentDataContext.Provider value={value}>
      {children}
    </ContentDataContext.Provider>
  );
}
export function useContentData() {
  const value = useContext(ContentDataContext);
  if (!value) throw new Error("useContentData needs a ContentDataProvider");
  return value;
}
