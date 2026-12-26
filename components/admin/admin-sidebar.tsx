"use client";

/**
 * Admin Sidebar Component
 * Fixed-dark sidebar (surface-inverse / on-inverse tokens) with navigation links
 * Requirements: 34.1-34.8, 23.2, 23.7
 */

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Car,
  Calendar,
  BarChart3,
  Users,
  UserCog,
  DollarSign,
  Ticket,
  MessageSquare,
  Wrench,
  Handshake,
  Bell,
  Settings,
  FileText,
  CreditCard,
  Menu,
  X,
  LogOut,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { signOut } from "@/lib/actions/auth";

interface AdminSidebarProps {
  userEmail?: string;
  userName?: string;
  /** Hrefs the current user may see; links not listed are hidden. */
  allowedHrefs?: string[];
}

const navigationLinks = [
  { href: "/admin", label: "Dashboard", icon: BarChart3 },
  { href: "/admin/vehicles", label: "Vehicles", icon: Car },
  { href: "/admin/bookings", label: "Bookings", icon: Calendar },
  { href: "/admin/payments", label: "Payments", icon: CreditCard },
  { href: "/admin/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/admin/customers", label: "Customers", icon: Users },
  { href: "/admin/drivers", label: "Drivers", icon: UserCog },
  { href: "/admin/pricing", label: "Pricing", icon: DollarSign },
  { href: "/admin/discount-codes", label: "Discount Codes", icon: Ticket },
  { href: "/admin/support", label: "Support", icon: MessageSquare },
  { href: "/admin/maintenance", label: "Maintenance", icon: Wrench },
  { href: "/admin/partners", label: "Partners", icon: Handshake },
  { href: "/admin/notifications", label: "Notifications", icon: Bell },
  { href: "/admin/settings", label: "Settings", icon: Settings },
  { href: "/admin/activity-log", label: "Activity Log", icon: FileText },
];

export function AdminSidebar({
  userEmail,
  userName,
  allowedHrefs,
}: AdminSidebarProps) {
  const visibleLinks = allowedHrefs
    ? navigationLinks.filter((l) => allowedHrefs.includes(l.href))
    : [];
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);

  const handleSignOut = async () => {
    await signOut();
  };

  const closeSidebar = () => setIsOpen(false);

  return (
    <>
      {/* Mobile Menu Button - Fixed position with proper touch target */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="fixed top-4 left-4 z-50 lg:hidden p-3 rounded-lg bg-surface-inverse text-accent-gold-on-inverse border border-accent-gold-on-inverse/30 shadow-lg min-w-[44px] min-h-[44px] flex items-center justify-center"
        aria-label={isOpen ? "Close admin menu" : "Open admin menu"}
        aria-expanded={isOpen}
        aria-controls="admin-sidebar"
      >
        {isOpen ? (
          <X size={24} aria-hidden="true" />
        ) : (
          <Menu size={24} aria-hidden="true" />
        )}
      </button>

      {/* Sidebar: fixed-dark section (surface-inverse + on-inverse tokens) */}
      <aside
        id="admin-sidebar"
        className={`
          fixed lg:sticky top-0 left-0 h-screen
          w-64 sm:w-72 bg-surface-inverse text-text-on-inverse
          border-r border-accent-gold-on-inverse/20
          transition-transform duration-300 ease-in-out z-40
          flex flex-col
          ${isOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}
        `}
        aria-label="Admin sidebar"
      >
        {/* Header */}
        <div className="p-4 sm:p-6 border-b border-accent-gold-on-inverse/20">
          <h2 className="text-xl sm:text-2xl font-bold text-accent-gold-on-inverse">
            Hilton Rides
          </h2>
          <p className="text-xs sm:text-sm text-text-on-inverse-muted mt-1">
            Admin Panel
          </p>
        </div>

        {/* Navigation Links - Scrollable on mobile */}
        <nav
          className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-1"
          aria-label="Admin navigation"
        >
          {visibleLinks.map((link) => {
            const Icon = link.icon;
            const isActive = pathname === link.href;

            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={closeSidebar}
                className={`
                  flex items-center gap-3 px-3 sm:px-4 py-3 rounded-lg
                  transition-all duration-200 min-h-[44px]
                  ${
                    isActive
                      ? "bg-accent-gold-on-inverse text-surface-inverse font-semibold"
                      : "text-text-on-inverse hover:bg-accent-gold-on-inverse/10 hover:text-accent-gold-on-inverse"
                  }
                `}
                aria-current={isActive ? "page" : undefined}
              >
                <Icon size={20} className="shrink-0" aria-hidden="true" />
                <span className="text-sm sm:text-base">{link.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* User Info & Logout */}
        <div className="p-3 sm:p-4 border-t border-accent-gold-on-inverse/20">
          <div className="flex items-center gap-3 mb-3 px-2">
            <div
              className="w-10 h-10 rounded-full bg-accent-gold-on-inverse/20 flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <User size={20} className="text-accent-gold-on-inverse" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-text-on-inverse truncate">
                {userName || "Admin User"}
              </p>
              <p className="text-xs text-text-on-inverse-muted truncate">
                {userEmail || "admin@hiltonrides.com"}
              </p>
            </div>
          </div>
          <Button
            onClick={handleSignOut}
            variant="outline"
            className="w-full bg-transparent border-accent-gold-on-inverse/30 text-text-on-inverse hover:bg-accent-gold-on-inverse hover:text-surface-inverse min-h-[44px]"
            aria-label="Sign out of admin panel"
          >
            <LogOut size={16} className="mr-2" aria-hidden="true" />
            Logout
          </Button>
        </div>
      </aside>

      {/* Overlay for mobile - Improved touch target */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-surface-inverse/60 z-30 lg:hidden"
          onClick={closeSidebar}
          aria-hidden="true"
        />
      )}
    </>
  );
}

