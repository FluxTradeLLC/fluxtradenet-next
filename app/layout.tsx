import type { Metadata } from "next";
import Script from "next/script";
import { Inter } from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import { AuthSessionMonitor } from "@/components/auth/AuthSessionMonitor";
import { ClerkSessionSync } from "@/components/auth/ClerkSessionSync";
import { CookieBanner } from "@/components/CookieBanner";
import { GoogleAnalytics } from "@/components/GoogleAnalytics";
import { PREVIEW_IMAGE, SHARED_OPEN_GRAPH, SITE_URL } from "@/lib/seo";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "FluxTrade — Advanced Trading Software & Strategies",
  description:
    "Prop-firm friendly trading systems built for consistency, risk management, and discipline. Automated strategies and professional indicators for NinjaTrader.",
  keywords: [
    "FluxTrade",
    "trading software",
    "automated trading",
    "NinjaTrader",
    "prop firm trading",
    "backtested strategies",
  ],
  openGraph: {
    ...SHARED_OPEN_GRAPH,
    title: "FluxTrade — Advanced Trading Software & Strategies",
    description:
      "Prop-firm friendly systems built for consistency, risk management, and discipline.",
    url: SITE_URL,
  },
  twitter: {
    card: "summary_large_image",
    title: "FluxTrade — Advanced Trading Software & Strategies",
    description:
      "Prop-firm friendly systems built for consistency, risk management, and discipline.",
    images: [PREVIEW_IMAGE],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} h-full antialiased`}>
      <head>
        <Script
          src="https://widget.trustpilot.com/bootstrap/v5/tp.widget.bootstrap.min.js"
          strategy="afterInteractive"
        />
      </head>
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <CookieBanner />
        <ClerkProvider
          signInFallbackRedirectUrl="/account"
          signUpFallbackRedirectUrl="/account"
          signInForceRedirectUrl="/account"
          signUpForceRedirectUrl="/account"
        >
          <ClerkSessionSync />
          <AuthSessionMonitor />
          {children}
        </ClerkProvider>
        {/* Only the built site, so development isn't counted. */}
        {process.env.NODE_ENV === "production" && <GoogleAnalytics />}
      </body>
    </html>
  );
}
