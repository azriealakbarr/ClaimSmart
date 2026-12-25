import "@fontsource/instrument-serif/latin-400.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "@fontsource/plus-jakarta-sans/latin-400.css";
import "@fontsource/plus-jakarta-sans/latin-500.css";
import "@fontsource/plus-jakarta-sans/latin-600.css";
import "@fontsource/plus-jakarta-sans/latin-700.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "@fontsource/ibm-plex-mono/latin-600.css";
import { cancelRender, continueRender, delayRender } from "remotion";

/** Every face the video uses. Fonts are bundled from @fontsource, so rendering needs no network. */
const FACES = [
  "400 32px 'Instrument Serif'",
  "italic 400 32px 'Instrument Serif'",
  "400 32px 'Plus Jakarta Sans'",
  "500 32px 'Plus Jakarta Sans'",
  "600 32px 'Plus Jakarta Sans'",
  "700 32px 'Plus Jakarta Sans'",
  "400 32px 'IBM Plex Mono'",
  "500 32px 'IBM Plex Mono'",
  "600 32px 'IBM Plex Mono'",
];

/** Holds the first frame until every face is decoded, so no frame renders with fallback fonts. */
export function loadFonts(): void {
  const handle = delayRender("Loading ClaimSmart fonts");
  Promise.all(FACES.map((face) => document.fonts.load(face)))
    .then(() => continueRender(handle))
    .catch((error: unknown) => cancelRender(error));
}
