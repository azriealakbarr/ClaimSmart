"use client";

import React, { createContext, useContext, useMemo, useState } from "react";
import type { WorkspaceHref } from "@/lib/nav";

interface FolioState {
  /** True once the visitor applies the engine's suggested fix in the Audit Specimen. */
  corrected: boolean;
  setCorrected: (next: boolean) => void;
  /** Workspace row under the pointer or keyboard focus in the comparison ledger. */
  preview: WorkspaceHref | null;
  setPreview: (next: WorkspaceHref | null) => void;
}

const FolioContext = createContext<FolioState | null>(null);

/** Shares the Simulate FHIR Fix toggle and workspace preview between the sections and the folio. */
export function FolioStateProvider({ children }: { children: React.ReactNode }) {
  const [corrected, setCorrected] = useState(false);
  const [preview, setPreview] = useState<WorkspaceHref | null>(null);
  const value = useMemo(() => ({ corrected, setCorrected, preview, setPreview }), [corrected, preview]);
  return <FolioContext.Provider value={value}>{children}</FolioContext.Provider>;
}

export function useFolioState(): FolioState {
  const state = useContext(FolioContext);
  if (!state) throw new Error("useFolioState must be used inside FolioStateProvider");
  return state;
}
