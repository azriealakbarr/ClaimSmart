"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { Network } from "lucide-react";
import { FhirRefTag } from "@/components/ui/risk-badge";
import { SignalBeam } from "@/components/ui/signal-beam";
import type { ExplainableAuditReport } from "@/lib/engine/audit-claim";
import {
  buildEvidenceGraph,
  EVIDENCE_LAYERS,
  evidencePathFor,
  type EvidenceGraphNode,
  type EvidenceStatus,
} from "@/lib/engine/evidence-graph";
import type { ClaimBundle } from "@/lib/fhir/schemas";

const NODE_HEIGHT = 58;
const ROW_GAP = 10;
const HEADER_HEIGHT = 26;
const HORIZONTAL_MIN_WIDTH = 660;

const STATUS_TAG: Record<EvidenceStatus, string | null> = {
  neutral: null,
  met: "MET",
  unmet: "NOT MET",
  missing: "MISSING",
  conflict: "CONFLICT",
};

/** Contradicted or unsupported links carry a travelling pulse from claim to evidence. */
const FLAGGED_EDGE = new Set<EvidenceStatus>(["unmet", "missing", "conflict"]);

const MONO_KINDS = new Set<EvidenceGraphNode["kind"]>(["token", "claim", "condition"]);

interface PlacedNode extends EvidenceGraphNode {
  x: number;
  y: number;
  w: number;
}

interface LayerLabel {
  text: string;
  x: number;
  y: number;
}

interface GraphLayout {
  orientation: "horizontal" | "vertical";
  height: number;
  nodes: PlacedNode[];
  labels: LayerLabel[];
}

/**
 * Clip to the pixels available, using an average glyph width for the font size in use.
 * Identifiers keep both ends (`sha256:f3c6906e…28cd6e`) because the tail is what auditors compare.
 */
function fit(raw: string, widthPx: number, glyphPx: number, keepTail = false): string {
  const max = Math.max(4, Math.floor(widthPx / glyphPx));
  const text = keepTail ? raw.replace("...", "…") : raw;
  if (text.length <= max) return text;
  if (!keepTail) return `${text.slice(0, max - 1)}…`;
  const tail = Math.floor((max - 1) / 2);
  return `${text.slice(0, max - 1 - tail)}…${text.slice(-tail)}`;
}

function layoutGraph(nodes: readonly EvidenceGraphNode[], width: number): GraphLayout {
  const layers = EVIDENCE_LAYERS.map((_, layer) => nodes.filter((n) => n.layer === layer));

  if (width >= HORIZONTAL_MIN_WIDTH) {
    const gap = 32;
    const w = (width - gap * 3) / 4;
    const tallest = Math.max(...layers.map((l) => l.length));
    const bodyHeight = tallest * NODE_HEIGHT + (tallest - 1) * ROW_GAP;
    const placed = layers.flatMap((layer, col) => {
      const columnHeight = layer.length * NODE_HEIGHT + (layer.length - 1) * ROW_GAP;
      const offset = HEADER_HEIGHT + (bodyHeight - columnHeight) / 2;
      return layer.map((node, row) => ({
        ...node,
        x: col * (w + gap),
        y: offset + row * (NODE_HEIGHT + ROW_GAP),
        w,
      }));
    });
    return {
      orientation: "horizontal",
      height: HEADER_HEIGHT + bodyHeight,
      nodes: placed,
      labels: EVIDENCE_LAYERS.map((text, col) => ({ text, x: col * (w + gap), y: 12 })),
    };
  }

  const columns = width >= 420 ? 3 : 2;
  const gap = 10;
  const layerGap = 30;
  const maxNodeWidth = 280;
  const placed: PlacedNode[] = [];
  const labels: LayerLabel[] = [];
  let cursor = 0;
  layers.forEach((layer, index) => {
    labels.push({ text: EVIDENCE_LAYERS[index] ?? "", x: 0, y: cursor + 12 });
    cursor += HEADER_HEIGHT;
    const rows = Math.ceil(layer.length / columns);
    for (let row = 0; row < rows; row += 1) {
      const slice = layer.slice(row * columns, row * columns + columns);
      const w = Math.min(maxNodeWidth, (width - gap * (slice.length - 1)) / slice.length);
      const rowStart = (width - (slice.length * w + (slice.length - 1) * gap)) / 2;
      slice.forEach((node, i) => {
        placed.push({ ...node, x: rowStart + i * (w + gap), y: cursor + row * (NODE_HEIGHT + ROW_GAP), w });
      });
    }
    cursor += rows * NODE_HEIGHT + (rows - 1) * ROW_GAP + layerGap;
  });
  return { orientation: "vertical", height: cursor - layerGap, nodes: placed, labels };
}

function edgePath(a: PlacedNode, b: PlacedNode, orientation: GraphLayout["orientation"]): string {
  if (orientation === "horizontal") {
    const x1 = a.x + a.w;
    const y1 = a.y + NODE_HEIGHT / 2;
    const x2 = b.x;
    const y2 = b.y + NODE_HEIGHT / 2;
    const dx = Math.max(24, (x2 - x1) / 2);
    return `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
  }
  const x1 = a.x + a.w / 2;
  const y1 = a.y + NODE_HEIGHT;
  const x2 = b.x + b.w / 2;
  const y2 = b.y;
  const dy = Math.max(16, (y2 - y1) / 2);
  return `M ${x1} ${y1} C ${x1} ${y1 + dy}, ${x2} ${y2 - dy}, ${x2} ${y2}`;
}

function GraphNode({ node, onPath }: { node: PlacedNode; onPath: boolean }) {
  const tag = STATUS_TAG[node.status];
  const tagWidth = tag ? tag.length * 6.2 + 6 : 0;
  const inner = node.w - 20;
  const mono = MONO_KINDS.has(node.kind);
  return (
    <g
      className="eg-node"
      data-status={node.status}
      data-on-path={onPath}
      transform={`translate(${node.x} ${node.y})`}
    >
      <title>{`${node.caption}: ${node.label} (${node.detail}). ${node.id}`}</title>
      <rect width={node.w} height={NODE_HEIGHT} rx={10} />
      <text className="eg-node-caption" x={10} y={17}>
        {fit(node.caption, inner - tagWidth, 5.6)}
      </text>
      {tag ? (
        <text className="eg-node-status" data-status={node.status} x={node.w - 10} y={17} textAnchor="end">
          {tag}
        </text>
      ) : null}
      <text className="eg-node-label" data-mono={mono} x={10} y={34}>
        {fit(node.label, inner, mono ? 7 : 6.7, mono)}
      </text>
      <text className="eg-node-detail" x={10} y={49}>
        {fit(node.detail, inner, 5.9)}
      </text>
    </g>
  );
}

export function EvidenceGraph({
  bundle,
  report,
}: {
  bundle: ClaimBundle;
  report: ExplainableAuditReport;
}) {
  const titleId = useId();
  const canvasId = useId();
  const descId = useId();
  const canvasRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [activeFindingId, setActiveFindingId] = useState<string | null>(
    () => report.findings[0]?.id ?? null
  );

  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const measure = () => {
      const styles = getComputedStyle(el);
      const padding = parseFloat(styles.paddingLeft) + parseFloat(styles.paddingRight);
      setWidth(Math.max(0, Math.floor(el.clientWidth - padding)));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const graph = useMemo(() => buildEvidenceGraph(bundle, report), [bundle, report]);
  const layout = useMemo(() => (width > 0 ? layoutGraph(graph.nodes, width) : null), [graph, width]);

  const activeFinding = report.findings.find((f) => f.id === activeFindingId) ?? null;
  const path = useMemo(
    () => (activeFinding ? evidencePathFor(graph, activeFinding.fhirReferences) : null),
    [graph, activeFinding]
  );
  const focused = path !== null && path.nodeIds.size > 0;
  const byId = new Map(layout?.nodes.map((n) => [n.id, n]) ?? []);

  const pathSummary = focused
    ? `${activeFinding?.title}: ${graph.nodes
        .filter((n) => path.nodeIds.has(n.id))
        .map((n) => `${n.caption} ${n.label}`)
        .join(", ")}.`
    : "All evidence paths shown.";

  return (
    <section aria-labelledby="evidence-graph-heading" className="ws-sheet">
      <div className="ws-sheet-head">
        <div className="ws-sheet-title">
          <Network className="h-4 w-4" style={{ color: "var(--accent-primary)" }} aria-hidden="true" />
          <h2 id="evidence-graph-heading">FHIR &amp; cross-claim evidence graph</h2>
          <span className="ws-resource">Patient · Encounter · Condition · Observation · MedicationRequest</span>
        </div>
      </div>

      <div className="eg-layout">
        <div>
          <h3 className="mb-2 text-xs font-bold" style={{ color: "var(--text-muted)" }}>
            Evidence trail ({report.findings.length})
          </h3>
          {report.findings.length === 0 ? (
            <p className="ws-empty">No findings on this claim. Every evidence path is shown.</p>
          ) : (
            <ul className="eg-findings" aria-label="Audit findings">
              {report.findings.map((f) => {
                const active = f.id === activeFindingId;
                return (
                  <li key={f.id}>
                    <button
                      type="button"
                      aria-pressed={active}
                      aria-controls={canvasId}
                      onClick={() => setActiveFindingId(f.id)}
                      onFocus={() => setActiveFindingId(f.id)}
                      className="eg-finding"
                    >
                      <span className="flex w-full items-start justify-between gap-2">
                        <span className="font-bold">{f.title}</span>
                        <span className="font-mono-code tabular-nums shrink-0 font-bold">+{f.scoreContribution}</span>
                      </span>
                      <span className="eg-finding-meta">{f.explanation}</span>
                      <span className="mt-1 flex flex-wrap gap-1">
                        {f.fhirReferences.map((ref) => (
                          <FhirRefTag key={ref} reference={ref} />
                        ))}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="min-w-0">
          <div className="eg-toolbar">
            <span className="tabular-nums">
              {graph.nodes.length} resources · {graph.edges.length} links
              {focused ? ` · ${path.nodeIds.size} on path` : ""}
            </span>
            <button
              type="button"
              onClick={() => setActiveFindingId(null)}
              aria-disabled={!focused}
              className="dossier-transition inline-flex min-h-[44px] items-center border px-3 text-xs font-bold lg:min-h-[36px]"
              style={{
                borderRadius: "var(--radius-sm)",
                borderColor: "var(--border-strong)",
                backgroundColor: "var(--bg-surface)",
                color: "var(--text-primary)",
              }}
            >
              Show all paths
            </button>
          </div>

          <div ref={canvasRef} id={canvasId} className="eg-canvas">
            {layout ? (
              <svg
                className="eg-graph"
                data-focus={focused}
                width={width}
                height={layout.height}
                viewBox={`0 0 ${width} ${layout.height}`}
                role="img"
                aria-labelledby={`${titleId} ${descId}`}
              >
                <title id={titleId}>{`Evidence graph for ${report.claimId}`}</title>
                <desc id={descId}>{pathSummary}</desc>
                <g>
                  {graph.edges.map((edge) => {
                    const a = byId.get(edge.source);
                    const b = byId.get(edge.target);
                    if (!a || !b) return null;
                    const d = edgePath(a, b, layout.orientation);
                    const onPath = focused ? path.edgeIds.has(edge.id) : true;
                    return (
                      <React.Fragment key={edge.id}>
                        <path className="eg-edge" data-status={edge.status} data-on-path={onPath} d={d} />
                        {FLAGGED_EDGE.has(edge.status) ? (
                          <SignalBeam d={d} tone="crit" showTrack={false} active={onPath} durationMs={2200} />
                        ) : null}
                      </React.Fragment>
                    );
                  })}
                </g>
                {layout.labels.map((label) => (
                  <text key={label.text} className="eg-layer-label" x={label.x} y={label.y}>
                    {label.text}
                  </text>
                ))}
                {layout.nodes.map((node) => (
                  <GraphNode key={node.id} node={node} onPath={focused ? path.nodeIds.has(node.id) : true} />
                ))}
              </svg>
            ) : (
              <p className="text-xs" role="status" style={{ color: "var(--text-muted)" }}>
                Laying out graph
              </p>
            )}
          </div>

          <p className="sr-only" aria-live="polite">
            {pathSummary}
          </p>

          <div className="eg-legend">
            <span>
              <i className="eg-swatch" aria-hidden="true" />
              Evidence path
            </span>
            <span>
              <i className="eg-swatch" data-kind="context" aria-hidden="true" />
              Other context
            </span>
            <span>
              <i className="eg-swatch" data-kind="met" aria-hidden="true" />
              Met
            </span>
            <span>
              <i className="eg-swatch" data-kind="crit" aria-hidden="true" />
              Not met or conflict
            </span>
            <span>
              <i className="eg-swatch" data-kind="missing" aria-hidden="true" />
              Missing from bundle
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
