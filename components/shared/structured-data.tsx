/**
 * StructuredData Component
 * Injects JSON-LD structured data into the page. The JSON is serialised with
 * `<`, `>` and `&` escaped so data values cannot close the script element.
 */
import { serializeJsonLd } from "@/lib/seo/structured-data";

type StructuredDataProps = {
  data: object;
};

export function StructuredData({ data }: StructuredDataProps) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  );
}
