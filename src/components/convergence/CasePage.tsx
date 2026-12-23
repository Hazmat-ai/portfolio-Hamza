"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AmbientOrbits } from "./AmbientOrbits";
import { MotionLayer } from "@/components/motion/MotionLayer";
import type { ContentActions } from "./Content";
import { SiteHeader } from "./SiteHeader";
import { DocumentDialog } from "./Dialogs";
import type { UxDocument } from "./data";
/** `html` is the case study with its sections already at h2, and
 *  `documents` only the previews it links to. */
export function CasePage({
  title,
  html,
  documents,
}: {
  title: string;
  html: string;
  documents: UxDocument[];
}) {
  const router = useRouter();
  const [documentKey, setDocumentKey] = useState<string | null>(null);
  const openDocument = documents.find((d) => d.key === documentKey);
  const actions: ContentActions = {
    tab: "cs",
    onTab: (tab) =>
      router.push(
        tab === "resume" ? "/resume" : tab === "ux" ? "/#work-ux" : "/#work",
      ),
    onProject: (key) => router.push(`/projects/${key}`),
    onDocument: setDocumentKey,
    onReplay: () => router.push("/"),
  };
  return (
    <>
      <AmbientOrbits />
      <MotionLayer />
      <a className="skip" href="#main">
        Skip to project
      </a>
      <SiteHeader actions={actions} />
      <main id="main" className="wrap project-page">
        <Link href="/#work">← Back to projects</Link>
        <article
          className="case-content"
          onClick={(event) => {
            const trigger = (event.target as Element).closest<HTMLElement>(
              "[data-doc-preview]",
            );
            if (trigger?.dataset.docPreview)
              setDocumentKey(trigger.dataset.docPreview);
          }}
        >
          <h1>{title}</h1>
          <div dangerouslySetInnerHTML={{ __html: html }} />
        </article>
      </main>
      {openDocument && (
        <DocumentDialog
          doc={openDocument}
          key={openDocument.key}
          onClose={() => setDocumentKey(null)}
        />
      )}
    </>
  );
}
