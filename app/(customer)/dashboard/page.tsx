/**
 * Customer Dashboard Page
 *
 * Main dashboard for customers to manage bookings, view loyalty status, saved
 * favourites and update profile.
 * Requirements: 7.1, 7.2, 7.3; premium-redesign 18.6
 */

import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { DashboardContent, type DashboardTab } from "@/components/customer/dashboard-content";
import {
  FavouritesList,
  type FavouritesListResult,
} from "@/components/customer/favourites-list";
import { getFavouriteVehicles } from "@/lib/fleet/server/favourite-state";

const TABS: readonly DashboardTab[] = ["bookings", "loyalty", "favourites", "profile"];

async function loadFavourites(userId: string): Promise<FavouritesListResult> {
  try {
    return { status: "ok", vehicles: await getFavouriteVehicles(userId) };
  } catch (error) {
    console.error("Favourites unavailable:", error);
    return { status: "error" };
  }
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = (await searchParams) ?? {};
  const requested = Array.isArray(params.tab) ? params.tab[0] : params.tab;
  const initialTab: DashboardTab =
    TABS.find((tab) => tab === requested) ?? "bookings";

  const supabase = await createClient();

  // Get current user
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  // Fetch user profile and favourite vehicles
  const [{ data: profile }, favourites] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).single(),
    loadFavourites(user.id),
  ]);

  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="mb-6 font-display text-3xl font-bold text-text-primary">My Dashboard</h1>
      <DashboardContent
        key={initialTab}
        userId={user.id}
        userProfile={profile}
        initialTab={initialTab}
        favourites={<FavouritesList result={favourites} />}
      />
    </div>
  );
}
