"use client";

import Link from "next/link";
import React, { useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { BrandMark } from "@/components/shell/brand-mark";
import { ThemeToggle } from "@/components/shell/theme-toggle";
import { clamp01 } from "@/lib/landing/scroll";

const SECTION_LINKS = [
  { id: "overview", label: "Overview" },
  { id: "walkthrough", label: "Specimen" },
  { id: "context", label: "Context" },
  { id: "comparison", label: "Compare" },
] as const;

type SectionId = (typeof SECTION_LINKS)[number]["id"];

/** Scroll depth (px) at which the flush top bar becomes the floating capsule. */
const FLOAT_AT = 48;

/**
 * Landing navbar. Flush and full width over the paper canvas at the top of the page, then a
 * centered floating capsule with a hairline progress bar once the page scrolls past 48px.
 * `--page-p` is written per frame; React only renders when the state or active section flips.
 */
export function LandingHeader() {
  const headerRef = useRef<HTMLElement | null>(null);
  const [floating, setFloating] = useState(false);
  const [current, setCurrent] = useState<SectionId | null>(null);

  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      header.style.setProperty("--page-p", (scrollable > 0 ? clamp01(window.scrollY / scrollable) : 0).toFixed(4));
      setFloating(window.scrollY >= FLOAT_AT);
    };
    const schedule = () => {
      if (frame === 0) frame = window.requestAnimationFrame(update);
    };
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  useEffect(() => {
    const sections = SECTION_LINKS.map((link) => document.getElementById(link.id)).filter(
      (el): el is HTMLElement => el !== null
    );
    const observer = new IntersectionObserver(
      (entries) => {
        const hit = entries.find((entry) => entry.isIntersecting);
        const id = SECTION_LINKS.find((link) => link.id === hit?.target.id)?.id;
        if (id) setCurrent(id);
      },
      { rootMargin: "-45% 0px -54% 0px" }
    );
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  return (
    <header ref={headerRef} className="lh" data-floating={floating}>
      <div className="lh-bar">
        <Link href="/" className="lh-brand" aria-label="ClaimSmart home" data-splash-brand-target="">
          <BrandMark />
          <span className="lh-brand-name" data-splash-brand-name="">
            ClaimSmart
          </span>
        </Link>

        <nav aria-label="Page sections" className="lh-links">
          {SECTION_LINKS.map((link) => (
            <a
              key={link.id}
              href={`#${link.id}`}
              aria-current={current === link.id ? "location" : undefined}
              className="lh-link"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="lh-actions">
          <ThemeToggle className="lh-icon" />
          <Link href="/coder" className="lh-cta">
            <span>Launch Sandbox</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
        <span aria-hidden="true" className="lh-progress" />
      </div>
    </header>
  );
}
