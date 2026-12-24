"use client";
import { useEffect, useRef, useState } from "react";
import {
  AboutSection,
  ContactSection,
  HeroSection,
  WorkSection,
  type ContentActions,
  type Tab,
} from "./Content";
import { SiteHeader } from "./SiteHeader";
import { ContentDataProvider, type ContentData } from "./data";
import { AmbientOrbits } from "./AmbientOrbits";
import { MotionLayer } from "@/components/motion/MotionLayer";
import { SkillsSection } from "./Controls";
import { DocumentDialog, ProjectDialog, caseKey } from "./Dialogs";
import { Intro } from "./Intro";
import { INTRO_SEEN } from "./introSeen";

export function Portfolio({
  data,
  initialTab = "cs",
  initialProject,
  autoIntro = true,
}: {
  data: ContentData;
  initialTab?: Tab;
  initialProject?: string;
  autoIntro?: boolean;
}) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const [project, setProject] = useState<string | null>(initialProject ?? null);
  const [documentKey, setDocumentKey] = useState<string | null>(null);
  // "auto" is the first-visit intro; "replay" is one the visitor asked for.
  const [intro, setIntro] = useState<false | "auto" | "replay">(false);
  const opener = useRef<HTMLElement | null>(null);
  const restoreFocus = useRef(false);
  // Restore focus only after the intro dialog has unmounted and closed; a
  // requestAnimationFrame can fire before React commits, while the modal still
  // makes the page inert and focus() silently fails.
  useEffect(() => {
    if (intro || !restoreFocus.current) return;
    restoreFocus.current = false;
    const target = opener.current ?? document.getElementById("motionButton");
    if (!target) return;
    // After an early first-visit reveal the hero can still be hidden while
    // MotionLayer waits to animate it in, so focus() fails. Keep trying each
    // frame until it lands, unless the visitor has moved focus elsewhere.
    const started = performance.now();
    let frame = 0;
    const attempt = () => {
      target.focus({ preventScroll: true });
      const active = document.activeElement;
      if (
        active !== target &&
        (!active || active === document.body) &&
        performance.now() - started < 6000
      )
        frame = requestAnimationFrame(attempt);
    };
    attempt();
    return () => cancelAnimationFrame(frame);
  }, [intro]);
  useEffect(() => {
    let seen = false;
    try {
      seen = sessionStorage.getItem(INTRO_SEEN) === "true";
    } catch {}
    const frame = requestAnimationFrame(() => {
      if (
        autoIntro &&
        !seen &&
        !matchMedia("(prefers-reduced-motion: reduce)").matches
      )
        setIntro("auto");
      if (location.hash === "#work-ux") {
        setTab("ux");
        document.getElementById("work")?.scrollIntoView();
      } else if (initialTab === "resume")
        document.getElementById("work")?.scrollIntoView();
    });
    const beforePrint = () =>
      document
        .querySelectorAll<HTMLDetailsElement>("#panel-resume details")
        .forEach((node) => {
          node.dataset.printOpen = String(node.open);
          node.open = true;
        });
    const afterPrint = () =>
      document
        .querySelectorAll<HTMLDetailsElement>("#panel-resume details")
        .forEach((node) => {
          node.open = node.dataset.printOpen === "true";
          delete node.dataset.printOpen;
        });
    window.addEventListener("beforeprint", beforePrint);
    window.addEventListener("afterprint", afterPrint);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("beforeprint", beforePrint);
      window.removeEventListener("afterprint", afterPrint);
    };
  }, [autoIntro, initialTab]);
  const actions: ContentActions = {
    tab,
    onTab: (next) => {
      setTab(next);
      if (next !== "cs")
        requestAnimationFrame(() =>
          document.getElementById("work")?.scrollIntoView({
            behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
              ? "instant"
              : "smooth",
          }),
        );
    },
    onProject: (key) => {
      if (data.caseKeys.includes(caseKey(key))) setProject(key);
    },
    onDocument: (key) => setDocumentKey(key),
    onReplay: () => {
      opener.current = document.activeElement as HTMLElement;
      setIntro("replay");
    },
  };
  const openDocument = data.uxDocuments.find((d) => d.key === documentKey);
  return (
    <ContentDataProvider value={data}>
      <AmbientOrbits />
      <MotionLayer waitForIntro={autoIntro} />
      <a className="skip" href="#main">
        Skip to portfolio
      </a>
      <SiteHeader actions={actions} />
      <main id="main" className="wrap">
        <HeroSection actions={actions} />
        <WorkSection actions={actions} />
        <SkillsSection />
        <AboutSection actions={actions} />
        <ContactSection actions={actions} />
      </main>
      {project && (
        <ProjectDialog
          key={project}
          project={project}
          onClose={() => setProject(null)}
          onDocument={actions.onDocument}
        />
      )}
      {openDocument && (
        <DocumentDialog
          key={openDocument.key}
          doc={openDocument}
          onClose={() => setDocumentKey(null)}
        />
      )}
      {intro && (
        <Intro
          auto={intro === "auto"}
          onDone={() => {
            restoreFocus.current = true;
            setIntro(false);
          }}
        />
      )}
    </ContentDataProvider>
  );
}
