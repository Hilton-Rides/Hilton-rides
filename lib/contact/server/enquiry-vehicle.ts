/**
 * Looks up the vehicle named by `/contact?vehicle=` (premium-redesign
 * Requirements 9.4, 14.6). Only non-inactive vehicles are returned; an
 * unknown, malformed or inactive reference yields null and the enquiry form
 * renders without a prefill. Lookup failures are logged and also yield null,
 * so the contact page always renders.
 */
import "server-only";
import { createClient } from "@/lib/supabase/server";
import {
  parseEnquiryVehicleParam,
  type EnquiryVehicle,
} from "@/lib/contact/enquiry";

export async function getEnquiryVehicle(
  raw: unknown,
): Promise<EnquiryVehicle | null> {
  const ref = parseEnquiryVehicleParam(raw);
  if (!ref) return null;

  try {
    const supabase = (await createClient()) as any;
    const { data, error } = await supabase
      .from("vehicles")
      .select("brand, model, year, status")
      .eq(ref.kind === "id" ? "id" : "current_slug", ref.value)
      .neq("status", "inactive")
      .maybeSingle();
    if (error) {
      console.error("Error fetching enquiry vehicle:", error);
      return null;
    }
    if (!data || typeof data.brand !== "string" || typeof data.model !== "string") {
      return null;
    }
    return { brand: data.brand, model: data.model, year: Number(data.year) };
  } catch (error) {
    console.error("Error fetching enquiry vehicle:", error);
    return null;
  }
}
