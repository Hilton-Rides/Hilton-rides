/**
 * OAuth Callback Handler
 * Handles OAuth provider callbacks (Google)
 * Requirements: 1.3
 */

import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { ProfileInsert } from "@/types/database.types";
import { linkGuestBookingsToUser } from "@/lib/guest/link";
import { safeReturnPath } from "@/lib/nav/account";

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  // Same-site relative paths only; anything else would be an open redirect.
  const redirectTo = safeReturnPath(
    requestUrl.searchParams.get("redirectTo"),
    "/dashboard",
  );

  if (code) {
    const supabase = await createClient();

    // Exchange code for session
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
      return NextResponse.redirect(
        new URL(`/login?error=${error.message}`, requestUrl.origin),
      );
    }

    // Get user to check if profile exists
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      // Check if profile exists
      const { data: profile } = await supabase
        .from("profiles")
        .select("id")
        .eq("id", user.id)
        .single();

      // Create profile if it doesn't exist (for OAuth users)
      if (!profile) {
        const newProfile: ProfileInsert = {
          id: user.id,
          email: user.email!,
          full_name: user.user_metadata.full_name || user.email!.split("@")[0],
          phone: user.phone || null,
          role: "customer",
          loyalty_points: 0,
          loyalty_tier: "bronze",
          preferences: {},
        };

        const { error: insertError } = await supabase
          .from("profiles")
          .insert(newProfile as any);

        if (insertError) {
          console.error("Error creating profile:", insertError);
        }
      }

      // 21.7: attach guest bookings with the same verified email (idempotent).
      await linkGuestBookingsToUser(user.id);
    }
  }

  // Redirect to the specified page or dashboard
  return NextResponse.redirect(new URL(redirectTo, requestUrl.origin));
}
