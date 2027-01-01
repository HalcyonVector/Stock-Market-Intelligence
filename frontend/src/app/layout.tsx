import type { Metadata, Viewport } from "next";
import { Schibsted_Grotesk } from "next/font/google";
import "@/styles/globals.css";
import { Providers } from "@/lib/providers";
import { ShellLayout } from "@/components/layout/ShellLayout";

const ui = Schibsted_Grotesk({ subsets: ["latin", "latin-ext"], variable: "--font-ui" });

export const metadata: Metadata = {
  title: "Stock Discovery & Intelligence",
  description: "AI-powered market intelligence. Educational use only.",
  appleWebApp: { capable: true, title: "StockIntel", statusBarStyle: "black-translucent" },
};

// viewportFit "cover" lets env(safe-area-inset-*) keep the phone tab bar above the home indicator.
export const viewport: Viewport = { themeColor: "#0a0506", viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={ui.variable}>
      <body>
        <Providers>
          <ShellLayout>{children}</ShellLayout>
        </Providers>
      </body>
    </html>
  );
}
