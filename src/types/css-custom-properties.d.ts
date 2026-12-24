import "react";

declare module "react" {
  interface CSSProperties {
    /** Entrance order for `.ledger-rise` (multiplied by 60ms in globals.css). */
    "--stagger"?: number;
  }
}
