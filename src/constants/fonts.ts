import { Fira_Mono as firaMono, Open_Sans as openSans } from "next/font/google";
import localFont from "next/font/local";

// `preload: false` lets the browser fetch only the styles actually rendered on a page (skipping
// the italic variable font and unused weights on pages that never render them) while keeping the
// `@font-face` declarations inline in the initial document.
export const openSansFont = openSans({
  weight: "variable",
  style: ["normal", "italic"],
  subsets: ["latin"],
  display: "swap",
  preload: false,
});

export const firaMonoFont = firaMono({
  weight: "400",
  subsets: ["latin"],
  display: "swap",
  preload: false,
});

// Uses the local Raleway Bold file (its glyphs, including 'q', differ from Google Fonts' build)
// and loads only weight 700, which is all the bold "Squonk" wordmark in the footer renders.
export const ralewayFont = localFont({
  src: [{ path: "../../assets/fonts/Raleway/Raleway-Bold.woff2", weight: "700", style: "normal" }],
  display: "swap",
  preload: false,
});
