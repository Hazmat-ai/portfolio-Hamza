"use client";
/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState } from "react";
import type { UxDocument } from "./data";
export function caseKey(slug: string) {
  return slug === "asl-recognition" ? "asl" : slug;
}
export function projectSlug(key: string) {
  return key === "asl" ? "asl-recognition" : key;
}
export function ProjectDialog({
  project,
  onClose,
  onDocument,
}: {
  project: string;
  onClose: () => void;
  onDocument: (key: string) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  // Case-study text is only needed once a dialog opens, so it loads then
  // instead of shipping with every page.
  const [entry, setEntry] = useState<string[] | null>(null);
  useEffect(() => {
    let live = true;
    import("@/data/convergence/content.json").then(
      ({ default: content }) => {
        const cases: Record<string, string[]> = content.caseContent;
        if (live) setEntry(cases[caseKey(project)] ?? null);
      },
      // If the content can't load (offline, or a deploy replaced the chunk),
      // open the project's own page rather than leave the click doing nothing.
      // A full page load on purpose: client navigation needs the same network
      // that just failed, while the prerendered page needs no extra chunks.
      () => {
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        if (live) location.assign(`/projects/${projectSlug(project)}`);
      },
    );
    return () => {
      live = false;
    };
  }, [project]);
  useEffect(() => {
    if (!entry) return;
    const dialog = ref.current!;
    const opener = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.showModal();
    return () => {
      dialog.querySelectorAll("video").forEach((v) => v.pause());
      dialog.close();
      document.body.style.overflow = overflow;
      if (opener?.isConnected) opener.focus();
    };
  }, [entry]);
  if (!entry) return null;
  return (
    <dialog
      ref={ref}
      id="detail"
      aria-labelledby="detailTitle"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className="dialoghead">
        <span>Project / {entry[0]}</span>
        <button autoFocus aria-label="Close case study" onClick={onClose}>
          ×
        </button>
      </div>
      <div
        id="detailBody"
        className="case-content"
        onClick={(event) => {
          const trigger = (event.target as Element).closest<HTMLElement>(
            "[data-doc-preview]",
          );
          if (trigger?.dataset.docPreview)
            onDocument(trigger.dataset.docPreview);
        }}
      >
        <h2 id="detailTitle">{entry[0]}</h2>
        <div dangerouslySetInnerHTML={{ __html: entry[1] }} />
        <p>
          <a href={`/projects/${projectSlug(project)}`}>Open project page ↗</a>
        </p>
      </div>
    </dialog>
  );
}
export function DocumentDialog({
  doc,
  onClose,
}: {
  doc: UxDocument;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [page, setPage] = useState(0);
  useEffect(() => {
    const dialog = ref.current!;
    const opener = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.showModal();
    return () => {
      dialog.close();
      document.body.style.overflow = overflow;
      if (opener?.isConnected) opener.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      id="documentDialog"
      aria-labelledby="documentTitle"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className="dialoghead">
        <h2 id="documentTitle">{doc.title}</h2>
        <button autoFocus aria-label="Close document preview" onClick={onClose}>
          ×
        </button>
      </div>
      <div className="document-controls">
        <button disabled={page === 0} onClick={() => setPage(page - 1)}>
          ← Previous
        </button>
        <label>
          Page{" "}
          <select
            value={page}
            onChange={(event) => setPage(Number(event.target.value))}
          >
            {doc.pages.map((_, index) => (
              <option key={index} value={index}>
                {index + 1}
              </option>
            ))}
          </select>
        </label>
        <button
          disabled={page === doc.pages.length - 1}
          onClick={() => setPage(page + 1)}
        >
          Next →
        </button>
        <span id="documentStatus" role="status">
          Page {page + 1} of {doc.pages.length}
        </span>
      </div>
      <div className="document-links">
        <a href={doc.pdf} download>
          Download PDF ↓
        </a>
        <a href={doc.source} target="_blank" rel="noopener noreferrer">
          Open original ↗
        </a>
        <p className="small muted">
          {doc.kind === "Supplied PDF"
            ? "Original supplied PDF."
            : "Image previews. Open the original for full text and resolution."}
        </p>
      </div>
      <div className="document-canvas">
        <img
          key={page}
          src={doc.pages[page]}
          alt={`${doc.title}, page ${page + 1} image preview`}
        />
      </div>
    </dialog>
  );
}
