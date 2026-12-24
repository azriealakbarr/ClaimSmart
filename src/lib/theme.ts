export const THEME_STORAGE_KEY = "claimsmart_theme";

/**
 * Runs before hydration so a saved dark theme is applied on first paint.
 * Light is the default and lives on :root, so nothing is written for it.
 */
export const THEME_BOOT_SCRIPT = `try{if(localStorage.getItem("${THEME_STORAGE_KEY}")==="dark"){document.documentElement.setAttribute("data-theme","dark")}}catch(e){}`;
