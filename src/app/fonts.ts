import localFont from "next/font/local";

/**
 * The app's font lives here and nowhere else. To change it, swap the file and the name below;
 * every screen follows because the stylesheet reads `--font-app`.
 * Vazirmatn (SIL Open Font License) is served from our own server, not from a font CDN.
 */
export const appFont = localFont({
  src: "../fonts/Vazirmatn-Variable.woff2",
  variable: "--font-app",
  weight: "100 900",
  display: "swap",
});
