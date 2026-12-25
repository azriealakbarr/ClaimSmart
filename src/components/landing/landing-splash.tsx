"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { ClaimSeal } from "@/components/landing/claim-seal";
import { flipDelta, flipTransform, type Box } from "@/lib/landing/flip";

/** Readable beat with the seal, wordmark, sub-text and paper sheet assembled. */
const HOLD_MS = 1500;
/** FLIP flight of the seal, wordmark and sheet into the navbar brand and the hero folio slot. */
const MORPH_MS = 700;
/** Cross-fade from the landed splash copies to the live navbar brand and folio. */
const HANDOFF_MS = 200;
const MORPH_EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
/** Resting tilt of the splash sheet (matches `.splash-sheet` in globals.css). */
const SHEET_TILT = -3;
/** Corner radius of the live folio paper, kept constant while the sheet scales up. */
const FOLIO_RADIUS = 16;

type Phase = "hold" | "morph" | "handoff";

const rectBox = (el: Element): Box => {
  const { left, top, width, height } = el.getBoundingClientRect();
  return { left, top, width, height };
};

/** Layout box of a rotated element: the rect center is exact, the size comes from layout. */
const untiltedBox = (el: HTMLElement): Box => {
  const rect = el.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  return { left: cx - el.offsetWidth / 2, top: cy - el.offsetHeight / 2, width: el.offsetWidth, height: el.offsetHeight };
};

const fontSize = (el: Element) => Number.parseFloat(window.getComputedStyle(el).fontSize);

const visible = (box: Box) => box.width > 2 && box.height > 2;

function SplashOverlay({ onDone }: { onDone: () => void }) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const sealRef = useRef<HTMLSpanElement | null>(null);
  const wordRef = useRef<HTMLParagraphElement | null>(null);
  const subRef = useRef<HTMLParagraphElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const linesRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    const root = rootRef.current;
    const seal = sealRef.current;
    const word = wordRef.current;
    const sub = subRef.current;
    const sheet = sheetRef.current;
    const lines = linesRef.current;
    if (!root || !seal || !word || !sub || !sheet || !lines) return;

    const skipNow =
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      window.location.hash.length > 1 ||
      window.scrollY > 0 ||
      window.getComputedStyle(root).visibility === "hidden";
    if (skipNow) {
      onDone();
      return;
    }

    const html = document.documentElement;
    const timers: number[] = [];
    const animations: Animation[] = [];
    const later = (ms: number, run: () => void) => timers.push(window.setTimeout(run, ms));
    const play = (el: Element, keyframes: Keyframe[], options: KeyframeAnimationOptions) =>
      animations.push(el.animate(keyframes, { fill: "forwards", ...options }));
    const setPhase = (phase: Phase) => {
      html.dataset.splash = phase;
    };

    const handoff = () => {
      setPhase("handoff");
      for (const el of [seal, word, sheet]) {
        const from = window.getComputedStyle(el).opacity;
        play(el, [{ opacity: from }, { opacity: 0 }], { duration: HANDOFF_MS, easing: "linear" });
      }
      later(HANDOFF_MS + 40, onDone);
    };

    const morph = () => {
      const brand = document.querySelector<HTMLElement>("[data-splash-brand-target]");
      const mark = brand?.querySelector("svg");
      const name = brand?.querySelector("[data-splash-brand-name]");
      const slot = document.querySelector<HTMLElement>("[data-splash-folio-target]");
      const timing = { duration: MORPH_MS, easing: MORPH_EASE };
      setPhase("morph");

      play(root, [{ backgroundColor: window.getComputedStyle(root).backgroundColor }, { backgroundColor: "transparent" }], {
        duration: MORPH_MS * 0.6,
        easing: "ease-out",
      });
      play(sub, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(-6px)" }], {
        duration: 240,
        easing: "ease-out",
      });

      const markBox = mark ? rectBox(mark) : null;
      if (markBox && visible(markBox)) {
        const flight = flipDelta(rectBox(seal), markBox);
        play(seal, [{ transform: "translate3d(0px, 0px, 0) scale(1)" }, { transform: flipTransform(flight) }], timing);
      } else {
        play(seal, [{ opacity: 1 }, { opacity: 0 }], timing);
      }

      const nameBox = name ? rectBox(name) : null;
      if (name && nameBox && visible(nameBox)) {
        const flight = flipDelta(rectBox(word), nameBox, fontSize(name) / fontSize(word));
        play(word, [{ transform: "translate3d(0px, 0px, 0) scale(1)" }, { transform: flipTransform(flight) }], timing);
      } else if (markBox && visible(markBox)) {
        const flight = flipDelta(rectBox(word), markBox, 0.2);
        play(
          word,
          [
            { transform: "translate3d(0px, 0px, 0) scale(1)", opacity: 1 },
            { transform: flipTransform(flight), opacity: 0 },
          ],
          timing
        );
      } else {
        play(word, [{ opacity: 1 }, { opacity: 0 }], timing);
      }

      const slotBox = slot ? rectBox(slot) : null;
      if (slotBox && visible(slotBox)) {
        const flight = flipDelta(untiltedBox(sheet), slotBox);
        play(
          sheet,
          [
            { transform: `translate3d(0px, 0px, 0) scale(1) rotate(${SHEET_TILT}deg)` },
            {
              transform: `${flipTransform(flight)} rotate(0deg)`,
              borderRadius: `${(FOLIO_RADIUS / flight.scale).toFixed(2)}px`,
            },
          ],
          timing
        );
        play(lines, [{ opacity: 1 }, { opacity: 0 }], { duration: MORPH_MS * 0.35, easing: "ease-out" });
      } else {
        play(sheet, [{ opacity: 1 }, { opacity: 0 }], timing);
      }

      later(MORPH_MS, handoff);
    };

    const skipOnKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" || event.key === "Tab") onDone();
    };

    root.dataset.armed = "true";
    setPhase("hold");
    later(HOLD_MS, morph);
    window.addEventListener("keydown", skipOnKey);
    window.addEventListener("click", onDone);
    window.addEventListener("scroll", onDone, { passive: true });
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      animations.forEach((animation) => animation.cancel());
      window.removeEventListener("keydown", skipOnKey);
      window.removeEventListener("click", onDone);
      window.removeEventListener("scroll", onDone);
      delete html.dataset.splash;
    };
  }, [onDone]);

  return (
    <div ref={rootRef} className="landing-splash" aria-hidden="true">
      <div className="splash-lockup">
        <span ref={sealRef} className="splash-seal">
          <ClaimSeal pathId="splash-seal-legend" />
        </span>
        <p ref={wordRef} className="splash-word">
          <span className="font-editorial">Claim</span>
          <span className="splash-word-sans">Smart</span>
        </p>
        <p ref={subRef} className="splash-sub">
          Pre-payment FHIR R4 claim audit
        </p>
      </div>
      <div ref={sheetRef} className="splash-sheet">
        <span ref={linesRef} className="splash-sheet-lines">
          <span className="splash-sheet-id">CLM-2026-0104</span>
          <span className="splash-rule" />
          <span className="splash-rule" />
          <span className="splash-rule splash-rule-short" />
        </span>
      </div>
    </div>
  );
}

/**
 * Opening beat for `/`: the seal, wordmark, sub-text and a compact paper sheet assemble and hold
 * for 1500ms, then a 700ms FLIP flight carries the seal and wordmark into the navbar brand and the
 * sheet into the hero folio slot, where the live elements cross-fade in. Skipped at once under
 * `prefers-reduced-motion: reduce`, on a `#hash` landing, or on click, Escape, Tab or scroll.
 * Without JavaScript a CSS failsafe lifts the overlay after 4s.
 */
export function LandingSplash() {
  const [done, setDone] = useState(false);
  const finish = useCallback(() => setDone(true), []);
  return done ? null : <SplashOverlay onDone={finish} />;
}
