import type { Metadata, Viewport } from "next";
import { Amiri_Quran, Bricolage_Grotesque, Hanken_Grotesk, Noto_Naskh_Arabic, Noto_Nastaliq_Urdu } from "next/font/google";
import { Providers } from "@/components/layout/providers";
import { Shell } from "@/components/layout/shell";
import "./globals.css";

const body = Hanken_Grotesk({ subsets: ["latin"], variable: "--font-body", adjustFontFallback: false });
const title = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-title", adjustFontFallback: false });
const nastaliq = Noto_Nastaliq_Urdu({ subsets: ["arabic"], variable: "--font-nastaliq" });
const naskh = Noto_Naskh_Arabic({ subsets: ["arabic"], variable: "--font-naskh" });
const amiri = Amiri_Quran({ subsets: ["arabic"], weight: "400", variable: "--font-amiri", preload: false });

export const metadata: Metadata = {
  title: { default: "StudyVerse", template: "%s | StudyVerse" },
  description: "Textbooks, notes, tests and revision for 11th Class, Punjab Board.",
  applicationName: "StudyVerse",
  appleWebApp: { capable: true, title: "StudyVerse", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f3f4fa" },
    { media: "(prefers-color-scheme: dark)", color: "#10122a" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning className={`${body.variable} ${title.variable} ${nastaliq.variable} ${naskh.variable} ${amiri.variable} antialiased`}>
      <body>
        <Providers>
          <Shell>{children}</Shell>
        </Providers>
      </body>
    </html>
  );
}
