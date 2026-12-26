/** Pure account-linking eligibility (Requirement 21.7). */
export interface LinkableUser {
  email?: string | null;
  email_confirmed_at?: string | null;
}

/** Pure eligibility check: verified, non-empty email. Returns the normalised email or null. */
export function linkableEmail(user: LinkableUser | null | undefined): string | null {
  if (!user?.email || !user.email_confirmed_at) return null;
  const email = user.email.trim().toLowerCase();
  return email || null;
}


