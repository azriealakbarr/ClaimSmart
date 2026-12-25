import "react";

declare module "react" {
  interface CSSProperties {
    /** Item index inside a scroll scene, read by `calc()` choreography in globals.css. */
    "--i"?: number;
    /** Line count of a scrubbed landing passage (`--scene-p * --n - --i` lights each line). */
    "--n"?: number;
    /** Row slot inside an Audit Specimen step, staggers the row reveal. */
    "--j"?: number;
    /** Pulse loop length and start offset for `SignalBeam`. */
    "--beam-duration"?: string;
    "--beam-delay"?: string;
  }
}
