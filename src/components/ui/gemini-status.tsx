"use client";

import React from "react";
import { geminiIndicator } from "@/lib/demo/gemini-copy";
import { useSandbox } from "@/lib/demo/store";

/** Truthful Gemini status: live (model, latency), analyzing, fallback (exact reason), or lexicon only. */
export function GeminiStatus() {
  const { mode, gemini } = useSandbox();
  const indicator = geminiIndicator(mode, gemini);
  return (
    <span className="ai-status" data-tone={indicator.tone} title={indicator.detail} aria-live="polite">
      <span className="ai-status-dot" aria-hidden="true" />
      <span className="ai-status-label">{indicator.label}</span>
      <span className="sr-only">. {indicator.detail}</span>
    </span>
  );
}
