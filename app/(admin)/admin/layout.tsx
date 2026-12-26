/**
 * Admin Layout
 * Layout wrapper for admin panel with sidebar navigation
 * Requirements: 34.1-34.8, 23.1, 23.2
 */

import { AdminSidebar } from "@/components/admin/admin-sidebar";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/utils/auth";
import { createClient } from "@/lib/supabase/server";
import { getEffectivePermissions } from "@/lib/auth/server";
import { getVisibleAdminNav } from "@/lib/auth/admin-nav";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?redirectTo=/admin");
  const permissions = await getEffectivePermissions(user.id, supabase);
  const nav = getVisibleAdminNav(permissions);
  // Users without any admin permission are not staff: deny access.
  if (nav.length === 0) redirect("/dashboard");
  const profile = await getCurrentProfile();

  return (
    <div className="min-h-screen bg-surface text-text-primary">
      <div className="flex">
        <AdminSidebar
          userEmail={profile?.email}
          userName={profile?.full_name}
          allowedHrefs={nav.map((n) => n.href)}
        />
        {/* Responsive main content area with proper spacing */}
        <main
          id="main-content"
          className="flex-1 w-full min-w-0 p-4 sm:p-6 lg:p-8 overflow-x-hidden"
        >
          {children}
        </main>
      </div>
    </div>
  );
}

