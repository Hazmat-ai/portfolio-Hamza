// Server-side helpers: pick the slices of content.json each route renders,
// so client components never import the whole file.
import type { ContentData } from "@/components/convergence/data";
import content from "./content.json";

const cases: Record<string, string[]> = content.caseContent;
export const caseKey = (slug: string) =>
  slug === "asl-recognition" ? "asl" : slug;
export const caseSlugs = () =>
  Object.keys(cases).map((key) => (key === "asl" ? "asl-recognition" : key));
export const caseEntry = (slug: string) => cases[caseKey(slug)];

export function portfolioData(): ContentData {
  const demos: Record<string, { kind: string }> = content.projectDemos;
  return {
    sources: content.sources,
    docGroups: content.docGroups,
    uxDocuments: content.uxDocuments,
    demoKinds: Object.fromEntries(
      Object.entries(demos).map(([key, demo]) => [key, demo.kind]),
    ),
    caseKeys: Object.keys(cases),
  };
}

/** The documents a case study's HTML links to through data-doc-preview. */
export function caseDocuments(html: string) {
  const keys = new Set(
    Array.from(html.matchAll(/data-doc-preview="([^"]+)"/g), (m) => m[1]),
  );
  return content.uxDocuments.filter((doc) => keys.has(doc.key));
}
