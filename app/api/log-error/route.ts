/**
 * Client-side Error Logging API
 *
 * Allows client components to log errors to the server.
 * Requirements: 27.5, 56.1
 */

import { NextRequest, NextResponse } from "next/server";
import { ErrorLoggingService } from "@/lib/services/error-logging.service";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { message, error, context } = body;

    // Get current user if authenticated
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    // Reconstruct error object
    const errorObj = error
      ? Object.assign(new Error(error.message), {
          name: error.name,
          stack: error.stack,
        })
      : undefined;

    // Log the error
    await ErrorLoggingService.logError({
      level: "error",
      message: message || "Client-side error",
      error: errorObj,
      context,
      userId: user?.id,
      timestamp: new Date(),
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error logging endpoint failed:", error);
    return NextResponse.json({ error: "Failed to log error" }, { status: 500 });
  }
}
