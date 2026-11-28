import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, JetBrains_Mono, Noto_Sans_Arabic, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

// Fonts are bundled with the site at build time; visitors' browsers never contact Google.
// Titles: Cormorant Garamond (serif, Title Case, 28 px and larger only). E5:
// only the semi-bold weight is used (.page-title), so only it is loaded.
// Everything else: Plus Jakarta Sans. Label numbers and codes: JetBrains Mono.
const title = Cormorant_Garamond({ variable: "--font-title", subsets: ["latin"], weight: ["600"] });
const body = Plus_Jakarta_Sans({ variable: "--font-body", subsets: ["latin"] });
const mono = JetBrains_Mono({ variable: "--font-code", subsets: ["latin"] });
// F3: Arabic text (names, policies, notes) in a font made for Arabic. Bundled
// like the others; only downloaded by a browser when Arabic is on the page.
const arabic = Noto_Sans_Arabic({ variable: "--font-arabic", subsets: ["arabic"], display: "swap" });

export const metadata: Metadata = {
  title: "ICCI Control Dashboard",
  description: "Admin dashboard for the Islamic Cultural Centre of Ireland",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false, noimageindex: true } },
};

/** E6: the dark green bar on phones (the browser's top bar and the home-screen app). */
export const viewport: Viewport = { themeColor: "#004236" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${title.variable} ${body.variable} ${mono.variable} ${arabic.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        {children}
      </body>
    </html>
  );
}
