import { Navbar } from "@/components/shared/navbar";
import { getNavbarState } from "@/lib/auth/navbar-session";

/**
 * Marketing layout (legal pages). Mirrors the customer layout so legal pages
 * share the Navbar, the page surface token and the `main` landmark that the
 * skip link targets (Requirements 21.1, 26.4). `getNavbarState` never throws.
 */
export default async function MarketingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { session, isStaff, unreadCount, selfDriveEnabled } =
    await getNavbarState();

  return (
    <div className="min-h-screen bg-surface text-text-primary">
      <Navbar
        session={session}
        isStaff={isStaff}
        unreadCount={unreadCount}
        selfDriveEnabled={selfDriveEnabled}
      />
      <main id="main-content">{children}</main>
    </div>
  );
}
