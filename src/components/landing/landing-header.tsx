"use client";

import Link from "next/link";
import React, { useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { BrandMark } from "@/components/shell/brand-mark";
import { ThemeToggle } from "@/components/shell/theme-toggle";
import { clamp01 } from "@/components/landing/use-scroll-scene";

const SECTION_LINKS = [
  { id: "overview", label: "Overview" },
  { id: "walkthrough", label: "Walkthrough" },
  { id: "comparison", label: "Comparison" },
  { id: "references", label: "References" },
] as const;

type SectionId = (typeof SECTION_LINKS)[number]["id"];

export function LandingHeader() {
  const headerRef = useRef<HTMLElement | null>(null);
  const [current, setCurrent] = useState<SectionId | null>("overview");
  const [overHero, setOverHero] = useState<boolean>(true);

  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      const progress = scrollable > 0 ? clamp01(window.scrollY / scrollable) : 0;
      header.style.setProperty("--scroll-progress", progress.toFixed(4));
      const hero = document.getElementById("overview");
      if (hero) {
        const rect = hero.getBoundingClientRect();
        setOverHero(rect.bottom > 84);
      } else {
        setOverHero(false);
      }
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
    <header ref={headerRef} className="landing-header" data-tone={overHero ? "chamber" : "surface"}>
      <div className="landing-header-row mx-auto max-w-7xl px-4 sm:px-6">
        <Link href="/" className="flex min-h-[44px] items-center gap-2.5" style={{ borderRadius: "var(--radius-sm)" }}>
          <BrandMark />
          <span className="flex flex-col">
            <span className="text-base font-bold leading-none tracking-tight">ClaimSmart</span>
            <span className="landing-brand-sub font-mono-code mt-1 hidden text-[11px] leading-none sm:block">
              HL7 FHIR R4 · DUR
            </span>
          </span>
        </Link>

        <nav aria-label="Page sections" className="landing-anchors">
          {SECTION_LINKS.map((link) => (
            <a
              key={link.id}
              href={`#${link.id}`}
              aria-current={current === link.id ? "location" : undefined}
              className="landing-anchor"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="landing-header-actions">
          <ThemeToggle className="shell-icon-button landing-icon-button" />
          <Link
            href="/coder"
            className="landing-cta tactile inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap px-3 text-[13px] font-semibold sm:px-4 sm:text-sm lg:min-h-[40px]"
          >
            <span>Launch Sandbox</span>
            <ArrowRight className="hidden h-4 w-4 sm:block" aria-hidden="true" />
          </Link>
        </div>
      </div>
      <div aria-hidden="true" className="landing-progress" />
    </header>
  );
}
