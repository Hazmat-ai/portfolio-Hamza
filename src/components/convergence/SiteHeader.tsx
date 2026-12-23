"use client";
import Link from "next/link";
import { ThemeToggle } from "./Controls";
import type { ContentActions } from "./Content";

export function SiteHeader({ actions }: { actions: ContentActions }) {
  return (
    <header>
      <nav aria-label="Main navigation" className="wrap">
        <Link
          className="brand"
          href="/"
          aria-label="Hamza Rizvi home"
          onClick={(event) => {
            // Keep normal navigation and modified-click behavior on other routes.
            if (
              event.button !== 0 ||
              event.metaKey ||
              event.ctrlKey ||
              event.shiftKey ||
              event.altKey ||
              window.location.pathname !== "/"
            )
              return;
            event.preventDefault();
            actions.onTab("cs");
            window.history.replaceState(window.history.state, "", "/");
            window.scrollTo({
              top: 0,
              behavior: window.matchMedia("(prefers-reduced-motion: reduce)")
                .matches
                ? "instant"
                : "smooth",
            });
          }}
        >
          {"Hamza Rizvi"}
          <span aria-hidden="true" className="dot"></span>
        </Link>
        <div className="navlinks">
          <a href="#work">{"Work"}</a>
          <a href="#work" onClick={() => actions.onTab("ux")}>
            {"UX Design"}
          </a>
          <a href="#about">{"About"}</a>
          <a href="#contact">{"Contact"}</a>
          <button
            className="textbtn optional"
            id="resume"
            onClick={() => actions.onTab("resume")}
          >
            {"Résumé"}
          </button>
          <ThemeToggle />
        </div>
      </nav>
    </header>
  );
}
