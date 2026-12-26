import type { Metadata } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import "./globals.css";
import { QueryProvider } from "@/components/providers/query-provider";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { ToastProvider } from "@/components/providers/toast-provider";
import { Footer } from "@/components/shared/footer";
import { CookieConsent } from "@/components/shared/cookie-consent";
import { StructuredData } from "@/components/shared/structured-data";
import { generateOrganizationSchema } from "@/lib/utils/structured-data";

// Sans face for body text, controls and data. Exposed to CSS as --font-sans
// (see @theme in app/globals.css, which wraps --font-inter).
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

// Display face for page titles and section headings. Exposed as --font-display.
const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || "https://hilton-rides.com",
  ),
  title: {
    default: "Hilton-Rides | Luxury Car Rental in Abuja",
    template: "%s | Hilton-Rides",
  },
  description:
    "Premium luxury car rental exclusively for Transcorp Hilton Hotel Abuja guests. Book Mercedes, BMW, Range Rover and more with professional chauffeur service.",
  keywords: [
    "luxury car rental",
    "Transcorp Hilton Abuja",
    "premium vehicles",
    "chauffeur service",
    "Mercedes rental Abuja",
    "BMW rental Nigeria",
    "luxury SUV rental",
    "airport transfer Abuja",
  ],
  authors: [{ name: "Hilton-Rides" }],
  creator: "Hilton-Rides",
  publisher: "Hilton-Rides",
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  openGraph: {
    type: "website",
    locale: "en_NG",
    url: "/",
    siteName: "Hilton-Rides",
    title: "Hilton-Rides | Luxury Car Rental in Abuja",
    description:
      "Premium luxury car rental exclusively for Transcorp Hilton Hotel Abuja guests. Book Mercedes, BMW, Range Rover and more with professional chauffeur service.",
    images: [
      {
        url: "/images/og-image.png",
        width: 1200,
        height: 630,
        alt: "Hilton-Rides Luxury Car Rental",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Hilton-Rides | Luxury Car Rental in Abuja",
    description:
      "Premium luxury car rental exclusively for Transcorp Hilton Hotel Abuja guests.",
    images: ["/images/og-image.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  // Search-console ownership codes come from the environment. When a variable
  // is unset, Next.js omits that meta tag instead of publishing a placeholder.
  verification: {
    google: process.env.GOOGLE_SITE_VERIFICATION || undefined,
    yandex: process.env.YANDEX_VERIFICATION || undefined,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const organizationSchema = generateOrganizationSchema();

  return (
    <html
      lang="en"
      className={`${inter.variable} ${playfair.variable}`}
      suppressHydrationWarning
    >
      <head>
        <StructuredData data={organizationSchema} />
      </head>
      <body className="antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-[100] focus:px-4 focus:py-2 focus:bg-accent-gold focus:text-accent-gold-foreground focus:rounded-lg focus:font-semibold"
        >
          Skip to main content
        </a>
        <ThemeProvider>
          <QueryProvider>
            {children}
            <Footer />
            <CookieConsent />
            <ToastProvider />
          </QueryProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
