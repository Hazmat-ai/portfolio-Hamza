import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CasePage } from "@/components/convergence/CasePage";
import { caseDocuments, caseEntry, caseSlugs } from "@/data/convergence/slices";
export function generateStaticParams() {
  return caseSlugs().map((slug) => ({ slug }));
}
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const entry = caseEntry(slug);
  return entry
    ? { title: entry[0], alternates: { canonical: `/projects/${slug}` } }
    : {};
}
export default async function ProjectPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const entry = caseEntry(slug);
  if (!entry) notFound();
  return (
    <CasePage
      title={entry[0]}
      // Case HTML is shared with the home-page dialog, where h3 is right.
      // Under this page's h1, its sections are h2s.
      html={entry[1].replace(/<(\/?)h3\b/g, "<$1h2")}
      documents={caseDocuments(entry[1])}
    />
  );
}
