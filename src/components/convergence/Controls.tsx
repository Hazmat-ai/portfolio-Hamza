"use client";
/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import content from "@/data/convergence/content.json";
import type { Tab } from "./Content";

export const THEME_KEY = "hamza-theme-v2";
type Theme = "light" | "dark";
const SYSTEM_DARK = "(prefers-color-scheme: dark)";
const systemTheme = (): Theme =>
  matchMedia(SYSTEM_DARK).matches ? "dark" : "light";
const storedTheme = (): Theme | null => {
  try {
    const value = localStorage.getItem(THEME_KEY);
    return value === "dark" || value === "light" ? value : null;
  } catch {
    return null;
  }
};
const subscribeTheme = (notify: () => void) => {
  const observer = new MutationObserver(notify);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  return () => observer.disconnect();
};
const readTheme = () => document.documentElement.dataset.theme === "dark";

/** Swap the theme with a circular reveal from the toggle when supported. */
function applyTheme(next: Theme, origin?: HTMLElement | null) {
  const root = document.documentElement;
  const commit = () => {
    root.dataset.theme = next;
  };
  if (
    !origin ||
    typeof document.startViewTransition !== "function" ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    commit();
    return;
  }
  const r = origin.getBoundingClientRect();
  const x = r.left + r.width / 2,
    y = r.top + r.height / 2;
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  root.classList.add("theme-swapping");
  const transition = document.startViewTransition(commit);
  transition.ready
    .then(() =>
      root.animate(
        {
          clipPath: [
            `circle(0px at ${x}px ${y}px)`,
            `circle(${radius}px at ${x}px ${y}px)`,
          ],
        },
        {
          duration: 620,
          easing: "cubic-bezier(0.77, 0, 0.175, 1)",
          pseudoElement: "::view-transition-new(root)",
        },
      ),
    )
    .catch(() => {});
  transition.finished.finally(() => root.classList.remove("theme-swapping"));
}

export function ThemeToggle() {
  const ref = useRef<HTMLButtonElement>(null);
  const dark = useSyncExternalStore(subscribeTheme, readTheme, () => false);
  useEffect(() => {
    // Follow the operating system until the visitor picks a theme themselves.
    const media = matchMedia(SYSTEM_DARK);
    const followSystem = () => {
      if (!storedTheme()) applyTheme(systemTheme());
    };
    const sync = (e: StorageEvent) => {
      if (e.key === THEME_KEY || e.key === null)
        applyTheme(
          e.newValue === "dark" || e.newValue === "light"
            ? e.newValue
            : systemTheme(),
        );
    };
    media.addEventListener("change", followSystem);
    window.addEventListener("storage", sync);
    return () => {
      media.removeEventListener("change", followSystem);
      window.removeEventListener("storage", sync);
    };
  }, []);
  return (
    <button
      ref={ref}
      className="icon"
      id="theme"
      aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
      aria-pressed={dark}
      onClick={() => {
        const next: Theme = readTheme() ? "light" : "dark";
        try {
          // Choosing the same theme as the OS clears the override, so the
          // site goes back to following the system setting.
          if (next === systemTheme()) localStorage.removeItem(THEME_KEY);
          else localStorage.setItem(THEME_KEY, next);
        } catch {
          /* Theme still works when storage is unavailable. */
        }
        applyTheme(next, ref.current);
      }}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" fill="none">
        <mask id="theme-moon-mask">
          <rect width="24" height="24" fill="#fff" />
          <circle className="moon-cut" cx="16" cy="8" r="6" fill="#000" />
        </mask>
        <circle
          className="sun-core"
          cx="12"
          cy="12"
          r="5"
          fill="currentColor"
          mask="url(#theme-moon-mask)"
        />
        <g
          className="rays"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        >
          <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
        </g>
      </svg>
    </button>
  );
}

const tabs: Tab[] = ["cs", "ux", "resume"];
const labels = { cs: "Computer Science", ux: "UX Design", resume: "Résumé" };
function useIndicator(active: string) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const measure = () => {
      const button = root.current?.querySelector<HTMLElement>(
        '[aria-selected="true"]',
      );
      const line = root.current?.querySelector<HTMLElement>("[data-indicator]");
      if (button && line) {
        line.style.left = `${button.offsetLeft}px`;
        line.style.width = `${button.offsetWidth}px`;
      }
    };
    measure();
    const observer = new ResizeObserver(measure);
    if (root.current) observer.observe(root.current);
    let live = true;
    document.fonts.ready.then(() => {
      if (live) measure();
    });
    return () => {
      live = false;
      observer.disconnect();
    };
  }, [active]);
  return root;
}
export function PortfolioTabs({
  active,
  onChange,
}: {
  active: Tab;
  onChange: (key: Tab) => void;
}) {
  const ref = useIndicator(active);
  return (
    <div
      ref={ref}
      role="tablist"
      aria-label="Portfolio sections"
      className="portfolio-tabs"
    >
      {tabs.map((key, i) => (
        <button
          key={key}
          id={`tab-${key}`}
          role="tab"
          data-portfolio={key}
          aria-controls={`panel-${key}`}
          aria-selected={active === key}
          tabIndex={active === key ? 0 : -1}
          onClick={() => onChange(key)}
          onKeyDown={(event) => {
            const j =
              event.key === "ArrowRight"
                ? (i + 1) % 3
                : event.key === "ArrowLeft"
                  ? (i + 2) % 3
                  : event.key === "Home"
                    ? 0
                    : event.key === "End"
                      ? 2
                      : -1;
            if (j >= 0) {
              event.preventDefault();
              onChange(tabs[j]);
              document.getElementById(`tab-${tabs[j]}`)?.focus();
            }
          }}
        >
          {labels[key]}
        </button>
      ))}
      <span data-indicator aria-hidden="true" className="portfolio-line" />
    </div>
  );
}
export function SkillsSection() {
  const [active, setActive] = useState("cs");
  const ref = useIndicator(active);
  return (
    <section id="skills" className="section skillslayout">
      <div>
        <h2>
          Different tools.
          <br />
          Same curiosity.
        </h2>
        <p className="muted" style={{ marginTop: 24 }}>
          The point is what a tool helps me understand or build.
        </p>
      </div>
      <div>
        <div
          ref={ref}
          className="skilltabs"
          role="tablist"
          aria-label="Disciplines"
        >
          {["cs", "ux"].map((key) => (
            <button
              key={key}
              id={`skill-${key}`}
              role="tab"
              aria-controls="skills-panel"
              aria-selected={key === active}
              tabIndex={key === active ? 0 : -1}
              onClick={() => setActive(key)}
              onKeyDown={(event) => {
                if (
                  ["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)
                ) {
                  event.preventDefault();
                  const next =
                    event.key === "Home"
                      ? "cs"
                      : event.key === "End"
                        ? "ux"
                        : active === "cs"
                          ? "ux"
                          : "cs";
                  setActive(next);
                  document.getElementById(`skill-${next}`)?.focus();
                }
              }}
            >
              {key === "cs" ? "Computer Science" : "UX Design"}
            </button>
          ))}
          <span data-indicator aria-hidden="true" className="skillline" />
        </div>
        <div
          key={active}
          id="skills-panel"
          role="tabpanel"
          tabIndex={0}
          aria-labelledby={`skill-${active}`}
          className="skillcontent"
        >
          <div className="skilllist">
            {active === "cs" ? (
              <>
                Python · TypeScript · React
                <br />
                FastAPI · PostgreSQL · Git
              </>
            ) : (
              <>
                Research · Interaction design
                <br />
                Information architecture · Usability testing
              </>
            )}
          </div>
          <p>
            {active === "cs"
              ? "StudyMind connects document input, structured generation and saved study material across the interface and API."
              : "The Lotus card sort challenged the proposed categories. Research, synthesis and testing shape how I organize an experience."}
          </p>
        </div>
      </div>
    </section>
  );
}
export function DocumentLibrary({
  onDocument,
}: {
  onDocument: (key: string) => void;
}) {
  return (
    <div id="library" className="library">
      {content.sources.map((source, i) => (
        <details key={source.title} open={i === 3}>
          <summary>
            <div>
              <h3>{source.title}</h3>
              <span>{source.course}</span>
            </div>
          </summary>
          <div className="doc-preview-grid">
            {content.docGroups[i].map((index) => {
              const doc = content.uxDocuments[index];
              return (
                <article className="doc-card" key={doc.key}>
                  <button
                    className="doc-cover"
                    onClick={() => onDocument(doc.key)}
                  >
                    <img src={doc.pages[0]} alt="" loading="lazy" />
                    <span className="doc-name">{doc.title}</span>
                    <span className="small muted">
                      Preview {doc.pages.length} pages ↗
                    </span>
                  </button>
                  <div className="doc-actions">
                    <a href={doc.pdf} download>
                      Download{" "}
                      {doc.kind === "Supplied PDF" ? "PDF" : "preview PDF"} ↓
                    </a>
                    <a
                      href={doc.source}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Original ↗
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
          <p className="source-note">{source.note}</p>
        </details>
      ))}
    </div>
  );
}
export function DemoBadge({ project }: { project: string }) {
  const demos: Record<string, { kind: string }> = content.projectDemos;
  const kind = demos[project === "asl" ? "asl-recognition" : project]?.kind;
  return (
    <span className="demo-badge">
      {kind === "live"
        ? "Live demo"
        : kind === "adaptation"
          ? "Interactive preview"
          : kind === "video"
            ? "Video walkthrough"
            : "Demo setup"}
    </span>
  );
}
