import type { WithContext, Organization, BreadcrumbList } from "schema-dts";

// Vehicle `Product` structured data lives in lib/seo/structured-data.ts
// (Requirement 26.2: Offer only for Live_Vehicles).

/**
 * Generate Organization structured data for Hilton-Rides
 */
export function generateOrganizationSchema(): WithContext<Organization> {
  const baseUrl =
    process.env.NEXT_PUBLIC_SITE_URL || "https://hilton-rides.com";

  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Hilton-Rides",
    description:
      "Premium luxury car rental exclusively for Transcorp Hilton Hotel Abuja guests",
    url: baseUrl,
    logo: `${baseUrl}/images/logo.png`,
    image: `${baseUrl}/images/og-image.png`,
    telephone: "+234-9-461-5000",
    email: "support@hilton-rides.com",
    address: {
      "@type": "PostalAddress",
      streetAddress: "1 Aguiyi Ironsi Street, Transcorp Hilton Hotel",
      addressLocality: "Maitama",
      addressRegion: "Abuja",
      addressCountry: "NG",
    },
    sameAs: [
      "https://www.facebook.com/hiltonrides",
      "https://www.instagram.com/hiltonrides",
      "https://twitter.com/hiltonrides",
    ],
    contactPoint: {
      "@type": "ContactPoint",
      telephone: "+234-9-461-5000",
      contactType: "customer service",
      availableLanguage: ["English"],
      areaServed: "NG",
    },
  };
}

/**
 * Generate BreadcrumbList structured data
 */
export function generateBreadcrumbSchema(
  items: Array<{ name: string; url: string }>,
): WithContext<BreadcrumbList> {
  const baseUrl =
    process.env.NEXT_PUBLIC_SITE_URL || "https://hilton-rides.com";

  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: `${baseUrl}${item.url}`,
    })),
  };
}

/**
 * Generate LocalBusiness structured data
 */
export function generateLocalBusinessSchema() {
  const baseUrl =
    process.env.NEXT_PUBLIC_SITE_URL || "https://hilton-rides.com";

  return {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    "@id": `${baseUrl}/#localbusiness`,
    name: "Hilton-Rides",
    description:
      "Premium luxury car rental exclusively for Transcorp Hilton Hotel Abuja guests",
    url: baseUrl,
    telephone: "+234-9-461-5000",
    email: "support@hilton-rides.com",
    priceRange: "₦₦₦₦",
    address: {
      "@type": "PostalAddress",
      streetAddress: "1 Aguiyi Ironsi Street, Transcorp Hilton Hotel",
      addressLocality: "Maitama",
      addressRegion: "Abuja",
      postalCode: "900001",
      addressCountry: "NG",
    },
    geo: {
      "@type": "GeoCoordinates",
      latitude: "9.0765",
      longitude: "7.4951",
    },
    openingHoursSpecification: {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: [
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
        "Sunday",
      ],
      opens: "00:00",
      closes: "23:59",
    },
    image: `${baseUrl}/images/og-image.png`,
    sameAs: [
      "https://www.facebook.com/hiltonrides",
      "https://www.instagram.com/hiltonrides",
      "https://twitter.com/hiltonrides",
    ],
  };
}
