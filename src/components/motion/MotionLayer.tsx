"use client";
/*
 * MotionLayer — an add-on that animates the existing portfolio markup.
 *
 * It never changes content or structure: it finds elements by their current
 * class names, animates them, and cleans every inline style up afterwards so
 * the original CSS (hover states, dark mode, print) keeps working. Remove the
 * <MotionLayer /> line and motion.css import and the site is exactly as before.
 *
 * Reduced motion: nothing here runs, and the boot class is removed at once.
 */
import { useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { INTRO_SEEN } from "@/components/convergence/introSeen";

gsap.registerPlugin(ScrollTrigger, SplitText);

const EASE = "expo.out";
const CLEAR = "opacity,visibility,transform,translate,clipPath";
/* Rises use the CSS `translate` property, never `transform`, so they never
 * fight the CSS transform transitions on buttons and cards. */
// Opacity only (never visibility): hidden-until-scrolled content must stay
// focusable, findable with Ctrl+F and clickable by automation.
const lift = (px: number) => ({ opacity: 0, translate: `0px ${px}px` });
const landed = { opacity: 1, translate: "0px 0px" };
const REDUCED = "(prefers-reduced-motion: reduce)";
const FINE_POINTER = "(hover: hover) and (pointer: fine)";

const $ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) =>
  Array.from(root.querySelectorAll<T>(sel));
/** Visible = laid out and not inside a hidden tab panel. */
const visible = (el: Element) =>
  !el.closest("[hidden]") && (el as HTMLElement).offsetParent !== null;

function endBoot() {
  document.documentElement.classList.remove("motion-boot");
}

/** Resolve when the first-visit intro clip starts dissolving or is skipped. */
function introSettled(signal: AbortSignal) {
  return new Promise<void>((resolve) => {
    const started = performance.now();
    let seenIntro = false;
    const tick = () => {
      if (signal.aborted) return;
      const intro = document.querySelector("dialog.intro");
      if (intro) seenIntro = true;
      const gone = seenIntro && (!intro || intro.classList.contains("leaving"));
      // The intro mounts a frame or two after hydration; give up after 1.2s.
      const never = !seenIntro && performance.now() - started > 1200;
      if (gone || never) resolve();
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

/** Lightweight spring toward a target, written to the CSS `translate`
 *  property so it composes with any CSS `transform` (e.g. :active scale). */
function springTranslate(el: HTMLElement, stiffness = 0.16) {
  let cx = 0,
    cy = 0,
    tx = 0,
    ty = 0,
    raf = 0;
  const tick = () => {
    cx += (tx - cx) * stiffness;
    cy += (ty - cy) * stiffness;
    const settled = Math.abs(tx - cx) < 0.05 && Math.abs(ty - cy) < 0.05;
    if (settled) {
      cx = tx;
      cy = ty;
    }
    el.style.translate = cx || cy ? `${cx.toFixed(2)}px ${cy.toFixed(2)}px` : "";
    raf = settled ? 0 : requestAnimationFrame(tick);
  };
  return {
    to(x: number, y: number) {
      tx = x;
      ty = y;
      if (!raf) raf = requestAnimationFrame(tick);
    },
    kill() {
      cancelAnimationFrame(raf);
      el.style.translate = "";
    },
  };
}

function heroTimeline() {
  const hero = document.querySelector<HTMLElement>(".hero");
  if (!hero) return;
  const h1 = hero.querySelector<HTMLElement>("h1");
  const tl = gsap.timeline({ defaults: { ease: EASE } });
  if (h1) {
    const split = SplitText.create(h1, {
      type: "lines,chars",
      mask: "lines",
      linesClass: "split-line",
    });
    tl.from(split.chars, {
      yPercent: 115,
      rotate: 4,
      duration: 1.15,
      stagger: { each: 0.028, from: "start" },
      onComplete: () => split.revert(),
    });
  }
  const rule = hero.querySelector(".identity i");
  if (rule)
    tl.from(
      rule,
      { scaleX: 0, transformOrigin: "0 50%", duration: 0.9, clearProps: CLEAR },
      0.1,
    );
  tl.fromTo(
    $(".identity, .bio, .hero .small, .hero .actions > *", hero),
    lift(18),
    { ...landed, duration: 0.9, stagger: 0.07, clearProps: CLEAR },
    0.25,
  );
  // Two disciplines arrive from opposite sides and meet in the middle.
  tl.from(
    hero.querySelector(".specimen-labels .blue"),
    { autoAlpha: 0, x: -42, duration: 1.1, clearProps: CLEAR },
    0.35,
  );
  tl.from(
    hero.querySelector(".specimen-labels .red"),
    { autoAlpha: 0, x: 42, duration: 1.1, clearProps: CLEAR },
    0.35,
  );
  tl.from(
    hero.querySelector(".specimen .caption"),
    { autoAlpha: 0, duration: 0.8, clearProps: CLEAR },
    0.8,
  );
  const orbits = document.querySelector("#ambientOrbits svg");
  if (orbits)
    tl.from(
      orbits,
      {
        autoAlpha: 0,
        scale: 0.86,
        rotate: -6,
        duration: 1.6,
        transformOrigin: "50% 50%",
        clearProps: CLEAR,
      },
      0,
    );
  return tl;
}

function scrollReveals(signal: AbortSignal) {
  // Section headings: lines rise out of a mask, then the split is undone.
  for (const heading of $(".section h2, .project-page h1")) {
    if (!visible(heading) || heading.closest(".hero")) continue;
    const split = SplitText.create(heading, { type: "lines", mask: "lines" });
    gsap.from(split.lines, {
      yPercent: 108,
      duration: 1.05,
      ease: EASE,
      stagger: 0.09,
      scrollTrigger: { trigger: heading, start: "top 88%", once: true },
      onComplete: () => split.revert(),
    });
  }

  // Feature cards: the image frame lifts like a curtain, the photo settles.
  for (const item of $(".workitem")) {
    if (!visible(item)) continue;
    const frame = item.querySelector<HTMLElement>(".workimage");
    const img = frame?.querySelector<HTMLElement>("img, svg");
    const meta = item.querySelector(".workmeta");
    const tl = gsap.timeline({
      scrollTrigger: { trigger: item, start: "top 86%", once: true },
      defaults: { ease: EASE },
    });
    if (frame)
      tl.fromTo(
        frame,
        { clipPath: "inset(100% 0% 0% 0% round 8px)" },
        { clipPath: "inset(0% 0% 0% 0% round 8px)", duration: 1.2, clearProps: "clipPath" },
      );
    if (img)
      tl.add(() => {
        // WAAPI on the individual `scale` property: no inline leftovers,
        // and the CSS hover transform on the image still applies.
        img.animate([{ scale: "1.18" }, { scale: "1" }], {
          duration: 1400,
          easing: "cubic-bezier(0.23, 1, 0.32, 1)",
        });
      }, 0);
    if (meta)
      tl.fromTo(meta, lift(20), { ...landed, duration: 0.9, clearProps: CLEAR }, 0.25);
  }

  // Everything that simply needs to arrive, batched so rows cascade together.
  const batchTargets = $(
    [
      ".project-row",
      ".sectionhead > p",
      ".portfolio-tabs",
      ".panel-intro",
      ".skillslayout > div > p",
      ".skilltabs",
      ".about > div > p",
      ".about .textbtn",
      ".contact > p",
      ".contact .links > *",
      ".footer",
      ".project-page article > *",
    ].join(","),
  ).filter(visible);
  gsap.set(batchTargets, lift(26));
  // Keyboard users tabbing ahead of the scroll see the item immediately.
  const pending = new Set(batchTargets);
  document.addEventListener(
    "focusin",
    (e) => {
      const host = batchTargets.find((el) => el.contains(e.target as Node));
      if (host && pending.delete(host))
        gsap.to(host, { ...landed, duration: 0.25, overwrite: true, clearProps: CLEAR });
    },
    { signal },
  );
  ScrollTrigger.batch(batchTargets, {
    start: "top 90%",
    once: true,
    onEnter: (els) => {
      els.forEach((el) => pending.delete(el as HTMLElement));
      gsap.to(els, {
        ...landed,
        duration: 0.85,
        ease: EASE,
        stagger: { each: 0.06, ease: "power1.in" },
        overwrite: true,
        clearProps: CLEAR,
      });
    },
  });

  // Experience rows draw in left-to-right, like a ruled ledger filling up.
  const rows = $(".experience").filter(visible);
  if (rows.length)
    gsap.fromTo(
      rows,
      { clipPath: "inset(0% 100% 0% 0%)" },
      {
        clipPath: "inset(0% 0% 0% 0%)",
        duration: 1.1,
        ease: "power3.inOut",
        stagger: 0.12,
        clearProps: "clipPath",
        scrollTrigger: { trigger: rows[0], start: "top 88%", once: true },
      },
    );

  // The signature writes itself.
  const signature = document.querySelector(".about .signature");
  if (signature && visible(signature))
    gsap.fromTo(
      signature,
      { clipPath: "inset(0% 100% 0% 0%)" },
      {
        clipPath: "inset(0% 0% 0% 0%)",
        duration: 1.8,
        ease: "power2.inOut",
        clearProps: "clipPath",
        scrollTrigger: { trigger: signature, start: "top 90%", once: true },
      },
    );

  // Gentle parallax inside the feature frames (individual `translate`).
  for (const img of $(".workimage img")) {
    ScrollTrigger.create({
      trigger: img.parentElement,
      start: "top bottom",
      end: "bottom top",
      onUpdate: ({ progress }) => {
        img.style.translate = `0 ${((0.5 - progress) * 26).toFixed(1)}px`;
      },
      onKill: () => {
        img.style.translate = "";
      },
    });
  }
}

/** When a portfolio tab reveals a panel, cascade its contents in. */
function watchPanels(signal: AbortSignal) {
  const panels = $("#work > [role='tabpanel']");
  const observer = new MutationObserver((records) => {
    for (const { target } of records) {
      const panel = target as HTMLElement;
      if (panel.hidden) continue;
      let items = $(
        ".workitem, .project-row, .doc-card, .resume-section, :scope > section > *",
        panel,
      );
      if (!items.length) items = Array.from(panel.children) as HTMLElement[];
      gsap.fromTo(
        items.slice(0, 14),
        lift(22),
        {
          ...landed,
          duration: 0.7,
          ease: EASE,
          stagger: 0.04,
          overwrite: true,
          clearProps: CLEAR,
        },
      );
      requestAnimationFrame(() => ScrollTrigger.refresh());
    }
  });
  for (const panel of panels)
    observer.observe(panel, { attributes: true, attributeFilter: ["hidden"] });
  signal.addEventListener("abort", () => observer.disconnect());
}

/** Pointer-only flourishes: magnetic buttons, card tilt, spotlight, parallax. */
function pointerEffects(signal: AbortSignal) {
  const on = <K extends keyof HTMLElementEventMap>(
    el: EventTarget,
    type: K,
    fn: (e: HTMLElementEventMap[K]) => void,
  ) => el.addEventListener(type, fn as EventListener, { signal, passive: true });

  for (const el of $(".hero .actions .btn, .contact .links .btn, #theme, .brand")) {
    const spring = springTranslate(el);
    const strength = el.id === "theme" ? 0.35 : 0.22;
    let rect = el.getBoundingClientRect();
    on(el, "pointerenter", () => (rect = el.getBoundingClientRect()));
    on(el, "pointermove", (e) =>
      spring.to(
        (e.clientX - (rect.left + rect.width / 2)) * strength,
        (e.clientY - (rect.top + rect.height / 2)) * strength,
      ),
    );
    on(el, "pointerleave", () => spring.to(0, 0));
    signal.addEventListener("abort", spring.kill);
  }

  for (const frame of $(".workimage")) {
    gsap.set(frame, { transformPerspective: 1100 });
    const rx = gsap.quickTo(frame, "rotationX", { duration: 0.6, ease: "power3.out" });
    const ry = gsap.quickTo(frame, "rotationY", { duration: 0.6, ease: "power3.out" });
    on(frame, "pointermove", (e) => {
      const r = frame.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      rx((0.5 - py) * 5);
      ry((px - 0.5) * 6);
    });
    on(frame, "pointerleave", () => {
      rx(0);
      ry(0);
    });
  }

  for (const surface of $(".workimage, .project-preview")) {
    on(surface, "pointermove", (e) => {
      const r = surface.getBoundingClientRect();
      surface.style.setProperty("--mx", `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
      surface.style.setProperty("--my", `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
    });
  }

  // Hero: the two discipline labels drift apart/together with the pointer.
  const hero = document.querySelector<HTMLElement>(".hero");
  const blue = hero?.querySelector<HTMLElement>(".specimen-labels .blue");
  const red = hero?.querySelector<HTMLElement>(".specimen-labels .red");
  if (hero && blue && red) {
    const b = springTranslate(blue, 0.08),
      r = springTranslate(red, 0.08);
    on(hero, "pointermove", (e) => {
      const nx = e.clientX / innerWidth - 0.5,
        ny = e.clientY / innerHeight - 0.5;
      b.to(nx * -14, ny * -8);
      r.to(nx * 14, ny * 8);
    });
    on(hero, "pointerleave", () => {
      b.to(0, 0);
      r.to(0, 0);
    });
    signal.addEventListener("abort", () => {
      b.kill();
      r.kill();
    });
  }
}

export function MotionLayer({ waitForIntro = false }: { waitForIntro?: boolean }) {
  useEffect(() => {
    if (matchMedia(REDUCED).matches) {
      endBoot();
      return;
    }
    const abort = new AbortController();
    const mm = gsap.matchMedia();
    let introSeen = true;
    try {
      introSeen = sessionStorage.getItem(INTRO_SEEN) === "true";
    } catch {}

    const fonts = Promise.race([
      document.fonts.ready,
      new Promise((r) => setTimeout(r, 1500)),
    ]);

    fonts.then(async () => {
      if (abort.signal.aborted) return;
      mm.add(`not ${REDUCED}`, () => {
        scrollReveals(abort.signal);
        watchPanels(abort.signal);
      });
      mm.add(`${FINE_POINTER} and (not ${REDUCED})`, () => pointerEffects(abort.signal));
      if (waitForIntro && !introSeen) await introSettled(abort.signal);
      if (abort.signal.aborted) return;
      mm.add(`not ${REDUCED}`, () => {
        heroTimeline();
      });
      endBoot();
      ScrollTrigger.refresh();
    });

    // Never leave content hidden if something above throws.
    const safety = setTimeout(endBoot, 4000);
    return () => {
      clearTimeout(safety);
      abort.abort();
      mm.revert();
      endBoot();
    };
  }, [waitForIntro]);

  return <div className="scroll-progress" aria-hidden="true" />;
}
