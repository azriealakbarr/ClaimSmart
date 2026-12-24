"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import React, { useEffect, useState } from "react";
import { AlertTriangle, Menu, Moon, RotateCcw, Sun, X } from "lucide-react";
import { useSandbox } from "@/lib/demo/store";

const NAV_ITEMS = [
  { href: "/", label: "Overview" },
  { href: "/coder", label: "Tier 1: Coder & DUR", roleTag: "HC" },
  { href: "/auditor", label: "Tier 2: Payer Cockpit", roleTag: "PA" },
  { href: "/fhir-inspector", label: "FHIR & Privacy" },
] as const;

function ClaimSmartLogoMark() {
  return (
    <svg
      width="26"
      height="26"
      viewBox="0 0 26 26"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect
        x="1.5"
        y="1.5"
        width="23"
        height="23"
        rx="6"
        stroke="var(--accent-primary)"
        strokeWidth="2"
        fill="var(--accent-soft)"
      />
      <path
        d="M13 6.5V19.5M6.5 13H19.5"
        stroke="var(--accent-primary)"
        strokeWidth="2.4"
        strokeLinecap="round"
        opacity="0.28"
      />
      <path
        d="M8 13.5L11.4 16.8L18.2 9.5"
        stroke="var(--accent-primary)"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function SimulatedSandboxBadge() {
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold"
      style={{
        backgroundColor: "var(--tier-warn-bg)",
        color: "var(--tier-warn-fg)",
        borderRadius: "var(--radius-pill)",
      }}
      title="All patient records, encounters, and DRG figures in this app are synthetic sandbox fixtures."
    >
      <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>Simulated FHIR Sandbox</span>
    </span>
  );
}

export function SiteHeader() {
  const pathname = usePathname();
  const { items, resetSandbox } = useSandbox();
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [resetFeedback, setResetFeedback] = useState(false);

  const flaggedCount = items.filter(
    (item) => item.report.tier.code === "TIER_2_AUDITOR_FLAG" && item.verdict === "PENDING_REVIEW"
  ).length;

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("claimsmart_theme");
      if (saved === "dark" || saved === "light") {
        setTheme(saved);
        document.documentElement.setAttribute("data-theme", saved);
      }
    } catch {
      // Ignore storage access restrictions
    }
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen]);

  const toggleTheme = () => {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
    try {
      window.localStorage.setItem("claimsmart_theme", next);
    } catch {
      // Ignore
    }
  };

  const handleReset = () => {
    resetSandbox();
    setResetFeedback(true);
    setTimeout(() => setResetFeedback(false), 1800);
  };

  return (
    <header
      className="sticky top-0 z-40 border-b"
      style={{
        backgroundColor: "var(--bg-surface)",
        borderColor: "var(--border-subtle)",
      }}
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="dossier-transition flex items-center gap-2.5 rounded-lg px-1 py-1 hover:opacity-90"
          >
            <ClaimSmartLogoMark />
            <div className="flex flex-col">
              <span className="text-base font-bold tracking-tight leading-none">
                ClaimSmart
              </span>
              <span
                className="font-mono-code mt-0.5 text-[11px] leading-none"
                style={{ color: "var(--text-muted)" }}
              >
                HL7 FHIR R4 · DUR
              </span>
            </div>
          </Link>
          <div className="hidden xl:block">
            <SimulatedSandboxBadge />
          </div>
        </div>

        <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-1.5">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className="dossier-transition inline-flex min-h-[40px] items-center gap-2 px-3.5 py-1.5 text-sm font-semibold"
                style={{
                  borderRadius: "var(--radius-sm)",
                  backgroundColor: active ? "var(--accent-soft)" : "transparent",
                  color: active ? "var(--accent-on-soft)" : "var(--text-primary)",
                  border: active
                    ? "1px solid var(--accent-primary)"
                    : "1px solid transparent",
                }}
              >
                {"roleTag" in item && item.roleTag ? (
                  <span
                    className="font-mono-code inline-flex h-5 w-5 items-center justify-center text-[10px] font-bold"
                    style={{
                      borderRadius: "var(--radius-xs)",
                      backgroundColor: "var(--bg-subtle)",
                      color: "var(--text-primary)",
                    }}
                  >
                    {item.roleTag}
                  </span>
                ) : null}
                <span>{item.label}</span>
                {item.href === "/auditor" && flaggedCount > 0 ? (
                  <span
                    className="tabular-nums inline-flex items-center px-1.5 py-0.5 text-xs font-bold"
                    style={{
                      borderRadius: "var(--radius-pill)",
                      backgroundColor: "var(--tier-crit-bg)",
                      color: "var(--tier-crit-fg)",
                    }}
                  >
                    {flaggedCount}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleReset}
            className="dossier-transition hidden sm:inline-flex min-h-[40px] items-center gap-1.5 border px-3 py-1.5 text-xs font-semibold hover:-translate-y-0.5 active:translate-y-0"
            style={{
              borderRadius: "var(--radius-sm)",
              borderColor: "var(--border-strong)",
              backgroundColor: "var(--bg-subtle)",
              color: "var(--text-primary)",
            }}
            title="Restore all 5 Golden FHIR claims to their initial state"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{resetFeedback ? "Sandbox Reset" : "Reset Seed"}</span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === "light" ? "Switch to dark theme" : "Switch to light theme"}
            className="dossier-transition inline-flex min-h-[44px] min-w-[44px] lg:min-h-[40px] lg:min-w-[40px] items-center justify-center border p-2 hover:-translate-y-0.5 active:translate-y-0"
            style={{
              borderRadius: "var(--radius-sm)",
              borderColor: "var(--border-strong)",
              backgroundColor: "var(--bg-subtle)",
              color: "var(--text-primary)",
            }}
          >
            {theme === "light" ? (
              <Moon className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Sun className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-primary-nav"
            aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
            className="dossier-transition inline-flex lg:hidden min-h-[44px] min-w-[44px] items-center justify-center border p-2"
            style={{
              borderRadius: "var(--radius-sm)",
              borderColor: "var(--border-strong)",
              backgroundColor: "var(--bg-subtle)",
              color: "var(--text-primary)",
            }}
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {mobileMenuOpen ? (
        <div
          id="mobile-primary-nav"
          className="border-t px-4 py-3 lg:hidden"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <SimulatedSandboxBadge />
            <button
              type="button"
              onClick={handleReset}
              className="dossier-transition inline-flex min-h-[44px] items-center gap-1.5 border px-3 py-2 text-xs font-semibold"
              style={{
                borderRadius: "var(--radius-sm)",
                borderColor: "var(--border-strong)",
                backgroundColor: "var(--bg-subtle)",
                color: "var(--text-primary)",
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{resetFeedback ? "Sandbox Reset" : "Reset Seed"}</span>
            </button>
          </div>
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1.5">
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className="dossier-transition flex min-h-[44px] items-center justify-between px-3.5 py-2.5 text-sm font-semibold"
                  style={{
                    borderRadius: "var(--radius-sm)",
                    backgroundColor: active ? "var(--accent-soft)" : "var(--bg-subtle)",
                    color: active ? "var(--accent-on-soft)" : "var(--text-primary)",
                    border: active
                      ? "1px solid var(--accent-primary)"
                      : "1px solid var(--border-subtle)",
                  }}
                >
                  <span>{item.label}</span>
                  {item.href === "/auditor" && flaggedCount > 0 ? (
                    <span
                      className="tabular-nums inline-flex items-center px-2 py-0.5 text-xs font-bold"
                      style={{
                        borderRadius: "var(--radius-pill)",
                        backgroundColor: "var(--tier-crit-bg)",
                        color: "var(--tier-crit-fg)",
                      }}
                    >
                      {flaggedCount} flagged
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </nav>
        </div>
      ) : null}
    </header>
  );
}
