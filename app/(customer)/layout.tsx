import { Navbar } from "@/components/shared/navbar";
import { WhatsAppButton } from "@/components/shared/whatsapp-button";
import { getNavbarState } from "@/lib/auth/navbar-session";

/**
 * Customer layout. An async Server Component so the signed-in state, staff
 * status, unread count and self-drive policy are resolved on the server and
 * passed to the client Navbar as props (Requirement 8.6). `getNavbarState`
 * never throws: any lookup failure renders the signed-out navbar.
 */
export default async function CustomerLayout({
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
      {/* No top padding here: the Navbar renders its own in-flow spacer on
          pages without a full-bleed hero. */}
      <main id="main-content">{children}</main>
      <WhatsAppButton />
    </div>
  );
}
