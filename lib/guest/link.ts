/**
 * Link guest bookings to a newly verified account. Requirement: 21.7
 *
 * Only runs for an account whose email is verified (confirmed by Supabase Auth,
 * read with the service role, not from client input). Matches guest bookings by
 * the lower-cased email stored at creation. Idempotent: only rows with
 * customer_id IS NULL are touched, so repeat calls link nothing further.
 * The guest access token hash is kept so the emailed link keeps working.
 */
import "server-only";
import { createServiceRoleClient } from "@/lib/supabase/service";
import { linkableEmail } from "./link-core";

/** Returns the number of bookings linked (0 if the email is unverified or none match). */
export async function linkGuestBookingsToUser(userId: string): Promise<number> {
  try {
    const supabase = createServiceRoleClient() as any;
    const { data, error } = await supabase.auth.admin.getUserById(userId);
    if (error || !data?.user) return 0;
    const email = linkableEmail(data.user);
    if (!email) return 0;

    const { data: linked, error: updateError } = await supabase
      .from("bookings")
      .update({ customer_id: userId })
      .is("customer_id", null)
      .not("guest_access_token_hash", "is", null)
      .eq("guest_info->>email", email)
      .select("id");
    if (updateError) {
      console.error("Failed to link guest bookings:", updateError);
      return 0;
    }
    return (linked ?? []).length;
  } catch (error) {
    console.error("Unexpected error linking guest bookings:", error);
    return 0;
  }
}
