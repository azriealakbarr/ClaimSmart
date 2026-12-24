import Link from "next/link";
import React from "react";
import { ArrowRight } from "lucide-react";
import { BrandMark } from "@/components/shell/brand-mark";
import { ThemeToggle } from "@/components/shell/theme-toggle";

const SECTION_LINKS = [
  { href: "#fhir-pipeline", label: "Pipeline" },
  { href: "#routing", label: "Routing" },
] as const;

export function SiteHeader() {
  return (
    <header
      className="sticky top-0 z-40 border-b"
      style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link
          href="/"
          className="flex min-h-[44px] items-center gap-2.5"
          style={{ borderRadius: "var(--radius-sm)" }}
        >
          <BrandMark />
          <span className="flex flex-col">
            <span className="text-base font-bold leading-none tracking-tight">ClaimSmart</span>
            <span
              className="font-mono-code mt-1 hidden text-[11px] leading-none sm:block"
              style={{ color: "var(--text-muted)" }}
            >
              HL7 FHIR R4 · DUR
            </span>
          </span>
        </Link>

        <div className="flex items-center gap-2 sm:gap-4">
          <nav aria-label="Page sections" className="hidden items-center gap-1 md:flex">
            {SECTION_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="dossier-transition inline-flex min-h-[40px] items-center px-3 text-sm font-semibold hover:underline hover:underline-offset-4"
                style={{ color: "var(--text-primary)", borderRadius: "var(--radius-sm)" }}
              >
                {link.label}
              </a>
            ))}
          </nav>
          <ThemeToggle className="shell-icon-button" />
          <Link
            href="/coder"
            className="dossier-transition inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap px-3 text-sm font-semibold hover:-translate-y-0.5 active:translate-y-0 sm:px-4 lg:min-h-[40px]"
            style={{
              backgroundColor: "var(--accent-primary)",
              color: "var(--accent-on-primary)",
              borderRadius: "var(--radius-sm)",
            }}
          >
            <span>Open workspace</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </header>
  );
}
