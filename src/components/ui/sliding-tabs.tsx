"use client";

/**
 * SlidingTabs: segmented single-choice control with a sliding active pill.
 * Pattern source: 21st.dev and shadcn/ui animated tab indicators (docs/DESIGN-RESOURCES.md).
 * WAI-ARIA radio group: one tab stop, Arrow keys / Home / End move and select. The pill is
 * placed with `translate3d` from the checked option's box and re-measured by a ResizeObserver,
 * so it follows wrapping rows and changing counts without React renders.
 */
import React, { useLayoutEffect, useRef } from "react";

export interface SlidingTabOption<T extends string> {
  id: T;
  label: React.ReactNode;
  /** Accessible name when the visible label is terse (for example `0104`). */
  ariaLabel?: string;
  tone?: "crit";
}

interface SlidingTabsProps<T extends string> {
  options: readonly SlidingTabOption<T>[];
  /** `null` leaves every option unchecked and hides the pill. */
  value: T | null;
  onChange: (id: T) => void;
  ariaLabel: string;
  className?: string;
}

/** Index the roving focus moves to for a key press, or `null` when the key is not handled. */
export function nextTabIndex(current: number, key: string, count: number): number | null {
  if (!Number.isInteger(count) || count < 1) return null;
  const from = Math.min(count - 1, Math.max(0, Math.trunc(current)));
  switch (key) {
    case "ArrowRight":
    case "ArrowDown":
      return (from + 1) % count;
    case "ArrowLeft":
    case "ArrowUp":
      return (from - 1 + count) % count;
    case "Home":
      return 0;
    case "End":
      return count - 1;
    default:
      return null;
  }
}

export function SlidingTabs<T extends string>({ options, value, onChange, ariaLabel, className }: SlidingTabsProps<T>) {
  const listRef = useRef<HTMLDivElement | null>(null);
  const pillRef = useRef<HTMLSpanElement | null>(null);
  const activeIndex = options.findIndex((option) => option.id === value);
  const activeTone = options[activeIndex]?.tone;

  useLayoutEffect(() => {
    const list = listRef.current;
    const pill = pillRef.current;
    if (!list || !pill) return;
    const place = () => {
      const target = list.querySelector<HTMLElement>('[role="radio"][aria-checked="true"]');
      if (!target) {
        pill.style.opacity = "0";
        return;
      }
      pill.style.opacity = "1";
      pill.style.width = `${target.offsetWidth}px`;
      pill.style.height = `${target.offsetHeight}px`;
      pill.style.transform = `translate3d(${target.offsetLeft}px, ${target.offsetTop}px, 0)`;
    };
    place();
    const frame = window.requestAnimationFrame(() => list.setAttribute("data-ready", "true"));
    const observer = new ResizeObserver(place);
    observer.observe(list);
    list.querySelectorAll('[role="radio"]').forEach((node) => observer.observe(node));
    return () => {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [activeIndex, options.length]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    const next = nextTabIndex(index, event.key, options.length);
    const option = next === null ? undefined : options[next];
    if (next === null || !option) return;
    event.preventDefault();
    onChange(option.id);
    listRef.current?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[next]?.focus();
  };

  return (
    <div
      ref={listRef}
      role="radiogroup"
      aria-label={ariaLabel}
      className={className ? `slide-tabs ${className}` : "slide-tabs"}
    >
      <span ref={pillRef} className="slide-tabs-pill" data-tone={activeTone} aria-hidden="true" />
      {options.map((option, index) => {
        const checked = index === activeIndex;
        const focusable = checked || (activeIndex === -1 && index === 0);
        return (
          <button
            key={option.id}
            type="button"
            role="radio"
            aria-checked={checked}
            aria-label={option.ariaLabel}
            tabIndex={focusable ? 0 : -1}
            data-tone={option.tone}
            className="slide-tab"
            onClick={() => onChange(option.id)}
            onKeyDown={(event) => handleKeyDown(event, index)}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
