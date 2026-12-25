import "react";

declare module "react" {
  interface CSSProperties {
    /** Entrance order for `.ledger-rise` (multiplied by 60ms in globals.css). */
    "--stagger"?: number;
    /** Stagger slot for `.reveal` (multiplied by 70ms in globals.css). */
    "--delay"?: number;
    /** Share (0..1) of the walkthrough signal rail drawn in accent. */
    "--signal-reach"?: number | string;
    /** Item index inside a scroll scene, read by `calc()` choreography in globals.css. */
    "--i"?: number;
    /** Pulse loop length and start offset for `SignalBeam`. */
    "--beam-duration"?: string;
    "--beam-delay"?: string;
    /** Scroll trajectory and resting tilt of a hero evidence chip. */
    "--chip-x"?: string;
    "--chip-y"?: string;
    "--chip-r"?: string;
    "--chip-depth"?: number;
    /** Meter target (0..1) for a cited benchmark card. */
    "--meter"?: number;
  }
}
