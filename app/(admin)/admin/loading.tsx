import { Loader2 } from "lucide-react";
import { StateView } from "@/components/ui/state-view";

/**
 * Admin route loading state (Req 21.5), shown inside the Admin_Shell while an
 * admin page loads. Uses the shared State_View on the page surface token.
 *
 * Loading UI lives only on segments whose pages never call redirect(),
 * permanentRedirect() or notFound(). A loading boundary makes the response
 * stream, so those calls would reach the browser as HTTP 200 with a meta
 * refresh instead of a real 307/308/404. The admin layout's redirects sit
 * outside this boundary and keep their status codes.
 */
export default function AdminLoading() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center bg-surface px-4">
      <StateView
        kind="loading"
        title="Loading"
        description="Preparing your page…"
        icon={<Loader2 className="size-6 animate-spin" />}
        className="w-full"
      />
    </div>
  );
}
