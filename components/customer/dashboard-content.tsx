"use client";

/**
 * Dashboard Content Component
 *
 * Client component with tabs for Bookings, Loyalty, Favourites and Profile.
 * The favourites list is rendered on the server and passed in as a node.
 * Requirements: 7.1, 7.2, 7.3; premium-redesign 18.6
 */

import { useState, type ReactNode } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Calendar, Award, Heart, User } from "lucide-react";
import { BookingsTab } from "./bookings-tab";
import { LoyaltyTab } from "./loyalty-tab";
import { ProfileTab } from "./profile-tab";
import type { Profile } from "@/types/database.types";

export type DashboardTab = "bookings" | "loyalty" | "favourites" | "profile";

interface DashboardContentProps {
  userId: string;
  userProfile: Profile | null;
  /** Tab selected on first render (from `?tab=`, resolved on the server). */
  initialTab?: DashboardTab;
  /** Server-rendered favourites list (Requirement 18.6). */
  favourites?: ReactNode;
}

const triggerClass =
  "flex items-center gap-2 min-h-11 text-text-muted data-[state=active]:bg-surface-raised data-[state=active]:text-accent-gold data-[state=active]:shadow-sm";

export function DashboardContent({
  userId,
  userProfile,
  initialTab = "bookings",
  favourites,
}: DashboardContentProps) {
  const [activeTab, setActiveTab] = useState<string>(initialTab);

  return (
    <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
      <TabsList className="grid h-auto w-full grid-cols-4 bg-surface-muted p-1">
        <TabsTrigger value="bookings" className={triggerClass}>
          <Calendar className="h-4 w-4" aria-hidden="true" />
          <span className="sr-only sm:not-sr-only">Bookings</span>
        </TabsTrigger>
        <TabsTrigger value="loyalty" className={triggerClass}>
          <Award className="h-4 w-4" aria-hidden="true" />
          <span className="sr-only sm:not-sr-only">Loyalty</span>
        </TabsTrigger>
        <TabsTrigger value="favourites" className={triggerClass}>
          <Heart className="h-4 w-4" aria-hidden="true" />
          <span className="sr-only sm:not-sr-only">Favourites</span>
        </TabsTrigger>
        <TabsTrigger value="profile" className={triggerClass}>
          <User className="h-4 w-4" aria-hidden="true" />
          <span className="sr-only sm:not-sr-only">Profile</span>
        </TabsTrigger>
      </TabsList>

      <TabsContent value="bookings" className="mt-6">
        <BookingsTab />
      </TabsContent>

      <TabsContent value="loyalty" className="mt-6">
        <LoyaltyTab userId={userId} />
      </TabsContent>

      <TabsContent value="favourites" className="mt-6">
        {favourites}
      </TabsContent>

      <TabsContent value="profile" className="mt-6">
        <ProfileTab userId={userId} userProfile={userProfile} />
      </TabsContent>
    </Tabs>
  );
}
