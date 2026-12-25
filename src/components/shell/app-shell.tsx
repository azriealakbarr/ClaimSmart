"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  AlertTriangle,
  Building2,
  FileCheck2,
  FileCode2,
  House,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Stethoscope,
  X,
  type LucideIcon,
} from "lucide-react";
import { BrandMark } from "@/components/shell/brand-mark";
import { RoleSwitcher } from "@/components/shell/role-switcher";
import { SimulatedSandboxBadge } from "@/components/shell/sandbox-badge";
import { SyncIndicator } from "@/components/shell/sync-indicator";
import { ThemeToggle } from "@/components/shell/theme-toggle";
import { OPERATORS, SANDBOX_SHIFT } from "@/lib/demo/operators";
import { useSandbox } from "@/lib/demo/store";
import { CLAIMSMART_ENGINE_VERSION } from "@/lib/engine/audit-claim";
import { WORKSPACE_NAV, workspaceRouteFor, type WorkspaceHref } from "@/lib/nav";

const NAV_ICONS: Record<WorkspaceHref, LucideIcon> = {
  "/coder": Stethoscope,
  "/auditor": FileCheck2,
  "/fhir-inspector": FileCode2,
};

const DESKTOP_QUERY = "(min-width: 1200px)";

function subscribeToDesktop(onChange: () => void) {
  const query = window.matchMedia(DESKTOP_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function readDesktop(): boolean | null {
  return window.matchMedia(DESKTOP_QUERY).matches;
}

function unknownOnServer(): boolean | null {
  return null;
}

function WorkspaceNav({
  pathname,
  pendedCount,
  onNavigate,
}: {
  pathname: string;
  pendedCount: number;
  onNavigate?: () => void;
}) {
  return (
    <nav aria-label="Workspaces" className="shell-nav">
      {WORKSPACE_NAV.map((route) => {
        const Icon = NAV_ICONS[route.href];
        const active = pathname === route.href;
        const badge = route.href === "/auditor" && pendedCount > 0 ? pendedCount : null;
        return (
          <div key={route.href} className="nav-group">
            <p className="nav-group-title">
              <span className="nav-fade">{route.group}</span>
            </p>
            <div className="nav-row">
              <Link
                href={route.href}
                className="nav-item"
                aria-current={active ? "page" : undefined}
                onClick={onNavigate}
              >
                <span className="nav-icon">
                  <Icon className="h-[19px] w-[19px]" aria-hidden="true" />
                  {badge ? <span className="nav-icon-dot" aria-hidden="true" /> : null}
                </span>
                <span className="nav-label nav-fade">{route.title}</span>
                {badge ? (
                  <span className="nav-badge nav-fade">
                    {badge}
                    <span className="sr-only"> pended for payer review</span>
                  </span>
                ) : null}
              </Link>
              <span className="rail-tip" aria-hidden="true">
                {route.title}
                {badge ? ` · ${badge} pended` : ""}
              </span>
            </div>
          </div>
        );
      })}
    </nav>
  );
}

function OverviewLink({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <div className="nav-row">
      <Link href="/" className="nav-item" onClick={onNavigate}>
        <span className="nav-icon">
          <House className="h-[19px] w-[19px]" aria-hidden="true" />
        </span>
        <span className="nav-label nav-fade">Overview</span>
      </Link>
      <span className="rail-tip" aria-hidden="true">
        Overview
      </span>
    </div>
  );
}

function BrandLink({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <Link href="/coder" className="shell-brand" aria-label="ClaimSmart workspaces" onClick={onNavigate}>
      <span className="shell-brand-mark">
        <BrandMark />
      </span>
      <span className="shell-brand-text nav-fade">
        <span className="shell-brand-name">ClaimSmart</span>
        <span className="shell-brand-caption">Pre-payment claim audit</span>
      </span>
    </Link>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { items, activeRole, resetSandbox, resetPending, shellError, dismissShellError, retry } =
    useSandbox();
  const [sidebarOverride, setSidebarOverride] = useState<"expanded" | "rail" | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [resetDone, setResetDone] = useState(false);
  const drawerRef = useRef<HTMLDialogElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const drawerCloseRef = useRef<HTMLButtonElement>(null);
  const isDesktop = useSyncExternalStore(subscribeToDesktop, readDesktop, unknownOnServer);

  const sidebarExpanded = sidebarOverride ? sidebarOverride === "expanded" : isDesktop;
  const pageTitle = workspaceRouteFor(pathname)?.title ?? "Workspace";
  const operator = OPERATORS[activeRole];
  const contextLabel = `${operator.organization} · ${SANDBOX_SHIFT.shift} · Snapshot ${SANDBOX_SHIFT.snapshot}`;
  const pendedCount = items.filter(
    (item) => item.report.tier.code === "TIER_2_AUDITOR_FLAG" && item.verdict === "PENDING_REVIEW"
  ).length;

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  useEffect(() => {
    const dialog = drawerRef.current;
    if (!drawerOpen || !dialog) return;
    const trigger = menuButtonRef.current;
    const root = document.documentElement;
    const previousOverflow = root.style.overflow;
    dialog.showModal();
    drawerCloseRef.current?.focus();
    root.style.overflow = "hidden";

    const wide = window.matchMedia("(min-width: 768px)");
    const closeWhenWide = () => {
      if (wide.matches) setDrawerOpen(false);
    };
    wide.addEventListener("change", closeWhenWide);
    return () => {
      wide.removeEventListener("change", closeWhenWide);
      root.style.overflow = previousOverflow;
      if (dialog.open) dialog.close();
      trigger?.focus();
    };
  }, [drawerOpen]);

  useEffect(() => {
    if (!resetDone) return;
    const timer = window.setTimeout(() => setResetDone(false), 1800);
    return () => window.clearTimeout(timer);
  }, [resetDone]);

  const closeDrawer = () => setDrawerOpen(false);

  const handleReset = async () => {
    if (await resetSandbox()) setResetDone(true);
  };

  const keepFocusInDrawer = (event: React.KeyboardEvent<HTMLDialogElement>) => {
    if (event.key !== "Tab") return;
    const focusable = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>("a[href], button:not([disabled])")
    );
    const first = focusable[0];
    const last = focusable.at(-1);
    if (!first || !last) return;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const resetLabel = resetPending ? "Resetting seed" : resetDone ? "Seed restored" : "Reset seed";

  return (
    <div className="app-frame" data-sidebar={sidebarOverride ?? "auto"}>
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>

      <aside id="workspace-sidebar" className="app-sidebar" aria-label="Sidebar">
        <BrandLink />
        <WorkspaceNav pathname={pathname} pendedCount={pendedCount} />
        <div className="shell-sidebar-bottom">
          <OverviewLink />
        </div>
      </aside>

      <div className="app-workspace">
        <header className="app-topbar">
          <div className="topbar-start">
            <button
              type="button"
              className="shell-icon-button sidebar-toggle"
              aria-controls="workspace-sidebar"
              aria-expanded={sidebarExpanded ?? undefined}
              aria-label={sidebarExpanded === false ? "Expand sidebar" : "Collapse sidebar"}
              title={sidebarExpanded === false ? "Expand sidebar" : "Collapse sidebar"}
              onClick={() => setSidebarOverride(sidebarExpanded === false ? "expanded" : "rail")}
            >
              {sidebarExpanded === false ? (
                <PanelLeftOpen className="h-[18px] w-[18px]" aria-hidden="true" />
              ) : (
                <PanelLeftClose className="h-[18px] w-[18px]" aria-hidden="true" />
              )}
            </button>
            <button
              ref={menuButtonRef}
              type="button"
              className="shell-icon-button drawer-toggle"
              aria-controls="workspace-drawer"
              aria-expanded={drawerOpen}
              aria-label="Open navigation"
              onClick={() => setDrawerOpen(true)}
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <h1 className="topbar-title">{pageTitle}</h1>
            <p className="context-pill topbar-context">
              <Building2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{contextLabel}</span>
            </p>
          </div>

          <div className="topbar-actions">
            <span className="topbar-sandbox">
              <SimulatedSandboxBadge />
              <SyncIndicator />
            </span>
            <RoleSwitcher />
            <button
              type="button"
              className="shell-pill-button reset-button"
              disabled={resetPending}
              aria-busy={resetPending}
              onClick={() => void handleReset()}
              aria-label={resetLabel}
              title="Restore the 5 golden claims and the decision log"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="reset-label">{resetLabel}</span>
            </button>
            <ThemeToggle className="shell-icon-button" />
          </div>
        </header>

        <div className="context-strip">
          <SimulatedSandboxBadge />
          <SyncIndicator />
          <span className="context-strip-text">{contextLabel}</span>
        </div>

        {shellError ? (
          <div className="shell-alert" role="alert">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="shell-alert-text">{shellError}</span>
            <button type="button" className="shell-alert-action" onClick={retry}>
              Retry
            </button>
            <button
              type="button"
              className="shell-alert-action"
              aria-label="Dismiss alert"
              onClick={dismissShellError}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ) : null}

        <p className="sr-only" role="status" aria-live="polite">
          {resetDone ? "Sandbox seed restored." : ""}
        </p>

        <main id="main-content" tabIndex={-1} className="app-main">
          <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">{children}</div>
        </main>

        <footer className="app-footer">
          <span>
            ClaimSmart <span aria-hidden="true">/</span> Pre-payment claim audit
          </span>
          <span className="font-mono-code">
            Rules {CLAIMSMART_ENGINE_VERSION} · Risk index 0-100, not fraud probability
          </span>
        </footer>
      </div>

      <dialog
        ref={drawerRef}
        id="workspace-drawer"
        className="app-drawer"
        aria-label="Workspace navigation"
        onClose={closeDrawer}
        onKeyDown={keepFocusInDrawer}
        onClick={(event) => {
          if (event.target === event.currentTarget) closeDrawer();
        }}
      >
        <div className="drawer-body">
          <div className="drawer-head">
            <BrandLink onNavigate={closeDrawer} />
            <button
              ref={drawerCloseRef}
              type="button"
              className="shell-icon-button"
              aria-label="Close navigation"
              onClick={closeDrawer}
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          <p className="drawer-context">
            <Building2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{contextLabel}</span>
          </p>
          <WorkspaceNav pathname={pathname} pendedCount={pendedCount} onNavigate={closeDrawer} />
          <div className="shell-sidebar-bottom">
            <button
              type="button"
              className="shell-pill-button drawer-reset"
              disabled={resetPending}
              aria-busy={resetPending}
              onClick={() => void handleReset()}
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{resetLabel}</span>
            </button>
            <OverviewLink onNavigate={closeDrawer} />
          </div>
        </div>
      </dialog>
    </div>
  );
}
