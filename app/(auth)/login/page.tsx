import { safeReturnPath } from "@/lib/nav/account";
import { LoginForm } from "./login-form";

/**
 * Login Page
 * Requirements: 1.9, 38.1, 38.2, 38.3
 *
 * Reads `?redirectTo=` on the server (set by the middleware and by the
 * favourite toggle, premium-redesign Requirement 18.3) and passes it to the
 * form only when it is a same-site relative path. Anything else is dropped,
 * and the form falls back to the role-based default (/dashboard or /admin).
 */
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const raw = Array.isArray(params.redirectTo)
    ? params.redirectTo[0]
    : params.redirectTo;
  const redirectTo = safeReturnPath(raw, "") || null;

  return <LoginForm redirectTo={redirectTo} />;
}
