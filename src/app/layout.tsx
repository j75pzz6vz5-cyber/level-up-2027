import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import { AppProvider } from "@/components/app-provider";
import { AppShell } from "@/components/app-shell";
import { ToastProvider } from "@/components/xp-toast";
import { avecBase } from "@/lib/base-path";
import "./globals.css";

const geist = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Level Up 2027", template: "%s · Level Up 2027" },
  description: "Ton assistant personnel de progression : objectifs, sport, finances, habitudes.",
  applicationName: "Level Up 2027",
  appleWebApp: { capable: true, title: "Level Up", statusBarStyle: "black-translucent" },
  icons: {
    icon: [{ url: avecBase("/icons/icon.svg"), type: "image/svg+xml" }, { url: avecBase("/icons/icon-192.png"), sizes: "192x192" }],
    apple: [{ url: avecBase("/icons/apple-touch-icon.png"), sizes: "180x180" }],
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#090B10",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr" className={`${geist.variable} antialiased`}>
      <head>
        {/* Sécurité : l'app ne peut charger ni envoyer de données vers un autre site. */}
        <meta httpEquiv="Content-Security-Policy" content={CSP} />
        <meta name="referrer" content="no-referrer" />
      </head>
      <body>
        <AppProvider>
          <ToastProvider>
            <AppShell>{children}</AppShell>
          </ToastProvider>
        </AppProvider>
      </body>
    </html>
  );
}
