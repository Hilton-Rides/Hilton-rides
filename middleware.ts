import { type NextRequest, NextResponse } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";
import { canAccessAdminPath } from "@/lib/auth/admin-nav";
import { getEffectivePermissions } from "@/lib/auth/server";
import { extractFleetSlug, goneHtml } from "@/lib/utils/vehicle-route";

/**
 * Authentication Middleware
 * Protects routes and manages session
 * Requirements: 1.8, 26.4, 26.9
 */
export async function middleware(request: NextRequest) {
  // CSRF Protection: Validate request origin for state-changing methods
  // Requirement: 26.9
  if (["POST", "PUT", "DELETE", "PATCH"].includes(request.method)) {
    const origin = request.headers.get("origin");
    const host = request.headers.get("host");

    // Allow requests from same origin or if no origin header (same-origin requests)
    if (origin && host) {
      const originUrl = new URL(origin);
      if (originUrl.host !== host) {
        return new NextResponse("Forbidden", { status: 403 });
      }
    }
  }

  const { supabaseResponse, user, supabase } = await updateSession(request);

  const path = request.nextUrl.pathname;

  // HTTP 410 for inactive vehicles (Requirement 5.13). Next.js pages cannot set
  // a 410 status, so it is decided here. A slug that exists in vehicle_slugs
  // (public read) whose vehicle is hidden from this session by RLS or marked
  // inactive is gone. Unknown slugs fall through to the page, which 404s.
  const fleetSlug = extractFleetSlug(path);
  if (fleetSlug) {
    try {
      const { data: slugRow } = await supabase
        .from("vehicle_slugs")
        .select("vehicle_id")
        .eq("slug", fleetSlug)
        .maybeSingle<{ vehicle_id: string }>();
      if (slugRow) {
        const { data: vehicle } = await supabase
          .from("vehicles")
          .select("status")
          .eq("id", slugRow.vehicle_id)
          .maybeSingle<{ status: string }>();
        if (!vehicle || vehicle.status === "inactive") {
          return new NextResponse(goneHtml(), {
            status: 410,
            headers: {
              "content-type": "text/html; charset=utf-8",
              "x-robots-tag": "noindex",
            },
          });
        }
      }
    } catch {
      // On lookup failure let the page decide (it re-checks with the service role).
    }
  }

  // Protected routes that require authentication
  const protectedRoutes = ["/dashboard", "/admin"];
  const isProtectedRoute = protectedRoutes.some((route) =>
    path.startsWith(route),
  );

  // Admin-only routes
  const isAdminRoute = path.startsWith("/admin");

  // Redirect unauthenticated users to login
  if (isProtectedRoute && !user) {
    const redirectUrl = new URL("/login", request.url);
    redirectUrl.searchParams.set("redirectTo", path);
    return NextResponse.redirect(redirectUrl);
  }

  // Check admin role for admin routes
  if (isAdminRoute && user) {
    // Permission-based check (Requirements 2.4, 2.5): the user must hold the
    // permission required by the requested admin page.
    let allowed = false;
    try {
      const permissions = await getEffectivePermissions(user.id, supabase);
      allowed = canAccessAdminPath(path, permissions);
    } catch {
      allowed = false;
    }

    if (!allowed) {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
  }

  // Redirect authenticated users away from auth pages
  if (user && (path === "/login" || path === "/register")) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public folder
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
