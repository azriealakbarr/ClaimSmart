import "react";

declare module "react" {
  interface CSSProperties {
    /** Entrance order for `.ledger-rise` (multiplied by 60ms in globals.css). */
    "--stagger"?: number;
    /** Stagger slot for `.reveal` (multiplied by 70ms in globals.css). */
    "--delay"?: number;
    /** Share (0..1) of the walkthrough signal rail drawn in accent. */
    "--signal-reach"?: number | string;
  }
}
