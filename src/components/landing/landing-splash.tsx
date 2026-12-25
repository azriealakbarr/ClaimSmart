"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { ClaimSeal } from "@/components/landing/claim-seal";
import { BrandMark } from "@/components/shell/brand-mark";
import { flipDelta, flipTransform, prefixOffset, type Box, type Point } from "@/lib/landing/flip";

/** Readable beat with the seal, wordmark, sub-text and compact claim folio assembled. */
const HOLD_MS = 1500;
/** Flight of the mark, wordmark and folio into the navbar brand and the hero folio slot. */
const MORPH_MS = 700;
/** The seal ring and legend dissolve over the start of the flight; only the bare mark travels. */
const RING_FADE_MS = 220;
/** Rise-in of the compact folio once the splash is armed. */
const FOLIO_ENTRY_MS = 600;
const MORPH_EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
/** Resting tilt (deg) of the compact folio under the lockup. */
const COMPACT_TILT = -3;
/** Folio parts that reveal during the flight; the claim ID stays visible throughout. */
const FOLIO_ROWS = ".lf-paper > :not(.lf-id), .lf-id > :not(.lf-claim)";

type Phase = "arming" | "hold" | "morph";

const rectBox = (el: Element): Box => {
  const { left, top, width, height } = el.getBoundingClientRect();
  return { left, top, width, height };
};

const center = (box: Box): Point => ({ x: box.left + box.width / 2, y: box.top + box.height / 2 });

const visible = (box: Box) => box.width > 2 && box.height > 2;

const px = (value: string) => Number.parseFloat(value);

/** `translate3d scale rotate` prefix in front of the folio's own (scroll driver) transform. */
const folioTransform = (offset: Point, scale: number, tilt: number, base: string) =>
  `translate3d(${offset.x.toFixed(2)}px, ${offset.y.toFixed(2)}px, 0) scale(${scale.toFixed(4)}) rotate(${tilt}deg) ${base}`.trim();

/**
 * Copies the navbar wordmark's type onto the destination layer of the splash wordmark, divided by
 * the flight scale, so the layer lands pixel-identical to the real `ClaimSmart` in the navbar.
 */
function matchType(layer: HTMLElement, target: Element, scale: number) {
  const style = window.getComputedStyle(target);
  layer.style.fontFamily = style.fontFamily;
  layer.style.fontWeight = style.fontWeight;
  layer.style.color = style.color;
  layer.style.fontSize = `${px(style.fontSize) / scale}px`;
  if (style.letterSpacing !== "normal") layer.style.letterSpacing = `${px(style.letterSpacing) / scale}px`;
  if (style.lineHeight !== "normal") layer.style.lineHeight = `${px(style.lineHeight) / scale}px`;
}

function SplashOverlay({ onDone }: { onDone: () => void }) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const ringRef = useRef<HTMLSpanElement | null>(null);
  const markRef = useRef<HTMLSpanElement | null>(null);
  const wordRef = useRef<HTMLParagraphElement | null>(null);
  const serifRef = useRef<HTMLSpanElement | null>(null);
  const sansRef = useRef<HTMLSpanElement | null>(null);
  const subRef = useRef<HTMLParagraphElement | null>(null);
  const slotRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const root = rootRef.current;
    const ring = ringRef.current;
    const mark = markRef.current;
    const word = wordRef.current;
    const serif = serifRef.current;
    const sans = sansRef.current;
    const sub = subRef.current;
    const compactSlot = slotRef.current;
    if (!root || !ring || !mark || !word || !serif || !sans || !sub || !compactSlot) return;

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
    const frames: number[] = [];
    const animations: Animation[] = [];
    const later = (ms: number, run: () => void) => timers.push(window.setTimeout(run, ms));
    const play = (el: Element, keyframes: Keyframe[], options: KeyframeAnimationOptions) => {
      const animation = el.animate(keyframes, { fill: "forwards", ...options });
      animations.push(animation);
      return animation;
    };
    const setPhase = (phase: Phase) => {
      html.dataset.splash = phase;
    };
    const flight = { duration: MORPH_MS, easing: MORPH_EASE };

    const brand = document.querySelector<HTMLElement>("[data-splash-brand-target]");
    const brandMark = brand?.querySelector("svg") ?? null;
    const brandName = brand?.querySelector<HTMLElement>("[data-splash-brand-name]") ?? null;
    const heroSlot = document.querySelector<HTMLElement>("[data-splash-folio-target]");
    const folio = heroSlot?.querySelector<HTMLElement>(":scope > .lf-folio") ?? null;
    let folioPose: { base: string; offset: Point; scale: number } | null = null;

    const release = () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      frames.forEach((frame) => window.cancelAnimationFrame(frame));
      animations.forEach((animation) => animation.cancel());
      window.removeEventListener("keydown", skipOnKey);
      window.removeEventListener("click", finish);
      window.removeEventListener("scroll", finish);
      delete html.dataset.splash;
    };

    /** Same frame for every swap: the live brand and folio show as the splash copies vanish. */
    function finish() {
      release();
      root?.style.setProperty("display", "none");
      onDone();
    }

    function skipOnKey(event: KeyboardEvent) {
      if (event.key === "Escape" || event.key === "Tab") finish();
    }

    /**
     * True FLIP on the live folio: a prefix transform maps it from its hero pose onto the compact
     * slot under the lockup, so the sheet in the splash is already the real CLM-2026-0104 folio.
     */
    const placeFolio = () => {
      if (!folio || !heroSlot) return;
      const hero = rectBox(heroSlot);
      const compact = rectBox(compactSlot);
      if (!visible(hero) || !visible(compact)) return;
      const base = folio.style.transform;
      const origin: Point =
        folio.dataset.travel === "true" ? { x: folio.offsetWidth / 2, y: folio.offsetHeight / 2 } : center(rectBox(folio));
      const scale = compact.width / hero.width;
      const offset = prefixOffset(origin, center(hero), center(compact), scale, COMPACT_TILT);
      folioPose = { base, offset, scale };
      play(
        folio,
        [
          { opacity: 0, transform: folioTransform({ x: offset.x, y: offset.y + 20 }, scale, COMPACT_TILT, base) },
          { opacity: 1, transform: folioTransform(offset, scale, COMPACT_TILT, base) },
        ],
        { duration: FOLIO_ENTRY_MS, easing: "ease-out" }
      );
    };

    const morph = () => {
      setPhase("morph");
      const landings: Promise<Animation>[] = [];

      play(root, [{ backgroundColor: window.getComputedStyle(root).backgroundColor }, { backgroundColor: "transparent" }], {
        duration: MORPH_MS * 0.6,
        easing: "ease-out",
      });
      play(sub, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(-6px)" }], {
        duration: 240,
        easing: "ease-out",
      });
      play(ring, [{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(1.16)" }], {
        duration: RING_FADE_MS,
        easing: "ease-out",
      });

      const markBox = brandMark ? rectBox(brandMark) : null;
      if (markBox && visible(markBox)) {
        const delta = flipDelta(rectBox(mark), markBox);
        landings.push(play(mark, [{ transform: "translate3d(0px, 0px, 0) scale(1)" }, { transform: flipTransform(delta) }], flight).finished);
      } else {
        play(mark, [{ opacity: 1 }, { opacity: 0 }], flight);
      }

      const nameBox = brandName ? rectBox(brandName) : null;
      if (brandName && nameBox && visible(nameBox)) {
        const scale = px(window.getComputedStyle(brandName).fontSize) / px(window.getComputedStyle(word).fontSize);
        matchType(sans, brandName, scale);
        const delta = flipDelta(rectBox(word), nameBox, scale);
        landings.push(play(word, [{ transform: "translate3d(0px, 0px, 0) scale(1)" }, { transform: flipTransform(delta) }], flight).finished);
        play(serif, [{ opacity: 1, offset: 0 }, { opacity: 0, offset: 0.55 }, { opacity: 0, offset: 1 }], flight);
        play(sans, [{ opacity: 0, offset: 0 }, { opacity: 0, offset: 0.25 }, { opacity: 1, offset: 0.75 }, { opacity: 1, offset: 1 }], flight);
      } else if (markBox && visible(markBox)) {
        const delta = flipDelta(rectBox(word), markBox, 0.2);
        play(
          word,
          [
            { transform: "translate3d(0px, 0px, 0) scale(1)", opacity: 1 },
            { transform: flipTransform(delta), opacity: 0 },
          ],
          flight
        );
      } else {
        play(word, [{ opacity: 1 }, { opacity: 0 }], flight);
      }

      if (folio && folioPose) {
        const { base, offset, scale } = folioPose;
        landings.push(
          play(
            folio,
            [
              { opacity: 1, transform: folioTransform(offset, scale, COMPACT_TILT, base) },
              { opacity: 1, transform: folioTransform({ x: 0, y: 0 }, 1, 0, base) },
            ],
            flight
          ).finished
        );
        folio.querySelectorAll(FOLIO_ROWS).forEach((row) => {
          play(row, [{ opacity: 0, offset: 0 }, { opacity: 0, offset: 0.2 }, { opacity: 1, offset: 0.85 }, { opacity: 1, offset: 1 }], flight);
        });
      }

      if (landings.length > 0) Promise.all(landings).then(finish, () => undefined);
      else later(MORPH_MS, finish);
    };

    root.dataset.armed = "true";
    setPhase("arming");
    window.addEventListener("keydown", skipOnKey);
    window.addEventListener("click", finish);
    window.addEventListener("scroll", finish, { passive: true });
    // Two frames so the folio scroll driver has written its hero pose before it is measured.
    frames.push(
      window.requestAnimationFrame(() => {
        frames.push(
          window.requestAnimationFrame(() => {
            placeFolio();
            setPhase("hold");
            later(HOLD_MS, morph);
          })
        );
      })
    );
    return release;
  }, [onDone]);

  return (
    <div ref={rootRef} className="landing-splash" aria-hidden="true">
      <div className="splash-lockup">
        <span className="splash-seal">
          <span ref={ringRef} className="splash-ring">
            <ClaimSeal pathId="splash-seal-legend" mark={false} />
          </span>
          <span ref={markRef} className="splash-mark">
            <BrandMark />
          </span>
        </span>
        <p ref={wordRef} className="splash-word">
          <span ref={serifRef} className="splash-word-serif">
            <span className="font-editorial">Claim</span>
            <span className="splash-word-sans">Smart</span>
          </span>
          <span ref={sansRef} className="splash-word-nav">
            ClaimSmart
          </span>
        </p>
        <p ref={subRef} className="splash-sub">
          Pre-payment FHIR R4 claim audit
        </p>
      </div>
      <div ref={slotRef} className="splash-slot" />
    </div>
  );
}

/**
 * Opening beat for `/`: the seal, wordmark and sub-text assemble while the live Living Claim Folio
 * is FLIP-mapped onto a compact slot below them, showing CLM-2026-0104. After a 1500ms hold, a
 * 700ms flight carries the bare mark and the wordmark (cross-fading from the splash serif to the
 * navbar sans) onto the navbar brand while the seal ring dissolves, and expands the folio into
 * the hero as its rows and backing sheets reveal. Everything swaps on the frame the flight lands.
 * Skipped at once under `prefers-reduced-motion: reduce`, on a `#hash` landing, or on click,
 * Escape, Tab or scroll. Without JavaScript a CSS failsafe lifts the overlay after 4s.
 */
export function LandingSplash() {
  const [done, setDone] = useState(false);
  const close = useCallback(() => setDone(true), []);
  return done ? null : <SplashOverlay onDone={close} />;
}
