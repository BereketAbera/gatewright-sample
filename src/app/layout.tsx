import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Image from "next/image";
import Link from "next/link";
import { site } from "@/site";
import { Nav } from "@/components/nav";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL("https://gatewright-sample.vercel.app"),
  title: { default: `${site.name}: bot defense sample`, template: `%s · ${site.name}` },
  description: site.tagline,
  openGraph: { title: `${site.name}: bot defense sample`, description: site.tagline, images: ["/og.png"] },
};
export const viewport: Viewport = { themeColor: "#f7f5ef" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <a href="#main" className="btn sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-10">Skip to content</a>
        <header className="border-b border-line bg-surface">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-5 py-3">
            <Link href="/" className="flex items-center gap-2.5 font-semibold tracking-tight">
              <Image src="/mark.svg" alt="" width={28} height={28} />
              {site.name}
            </Link>
            <Nav items={site.nav} />
            <span className="badge ml-auto hidden md:inline-flex">Sample · measured on one laptop</span>
          </div>
        </header>
        <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-5 py-10">{children}</main>
        <footer className="border-t border-line">
          <div className="small mx-auto max-w-6xl px-5 py-5">
            Sample by Bereket A. The customer names and hostnames are fictional. The measurements are real, from one run on one laptop.
          </div>
        </footer>
      </body>
    </html>
  );
}
