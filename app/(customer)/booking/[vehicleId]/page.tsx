import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StateView } from "@/components/ui/state-view";
import { BookingWizard } from "@/components/customer/booking-wizard";
import { BookingStepRenderer } from "@/components/customer/booking-step-renderer";
import { getGuestCheckoutEnabled } from "@/lib/actions/quote";
import { allowedServiceModes, type ServiceMode } from "@/lib/booking/validation";
import { parseBookingPrefill } from "@/lib/fleet/booking-form";
import { loadSelfDriveEnabled } from "@/lib/settings/server";
import type { Vehicle } from "@/types/database.types";

interface BookingPageProps {
  params: Promise<{
    vehicleId: string;
  }>;
  /**
   * Optional prefill from the details-page booking form (Requirement 19.10):
   * `pickup` / `return` as Lagos `YYYY-MM-DDTHH:mm` and `service` as a
   * Service_Mode. Missing or invalid values are ignored.
   */
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

/**
 * Service_Modes this vehicle allows under the Self_Drive_Policy (Req 19.7,
 * 19.8). Used for both the URL prefill and the step 1 service options.
 */
async function vehicleServiceModes(vehicle: Vehicle): Promise<ServiceMode[]> {
  return allowedServiceModes(
    {
      selfDriveAvailable: vehicle.self_drive_available !== false,
      chauffeurAvailable: vehicle.chauffeur_available !== false,
    },
    await loadSelfDriveEnabled(),
  );
}

export default async function BookingPage({ params, searchParams }: BookingPageProps) {
  const { vehicleId } = await params;
  const query = (await searchParams) ?? {};
  const supabase = await createClient();

  // Fetch vehicle details
  const { data: vehicle, error } = await supabase
    .from("vehicles")
    .select("*")
    .eq("id", vehicleId)
    .single<Vehicle>();

  if (error || !vehicle) {
    notFound();
  }

  // Check if vehicle is available
  if (!vehicle.is_available) {
    return (
      <div className="container mx-auto px-4 py-16">
        <StateView
          kind="empty"
          headingLevel="h1"
          title="Vehicle Unavailable"
          description="This vehicle is currently not available for booking. Please check back later or browse other vehicles."
          action={
            <Link
              href="/vehicles"
              className="inline-flex min-h-11 items-center rounded-lg bg-accent-gold px-5 font-semibold text-accent-gold-foreground transition-colors duration-(--dur-fast) hover:bg-accent-gold/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Browse vehicles
            </Link>
          }
        />
      </div>
    );
  }

  // Get current user and their loyalty points
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let loyaltyPoints = 0;
  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("loyalty_points")
      .eq("id", user.id)
      .single<{ loyalty_points: number }>();

    if (profile) {
      loyaltyPoints = profile.loyalty_points;
    }
  }

  // Guest checkout is offered only to signed-out visitors, and only when enabled.
  const guestCheckoutEnabled = user ? false : await getGuestCheckoutEnabled();

  const serviceModes = await vehicleServiceModes(vehicle);
  const prefill = parseBookingPrefill(query, serviceModes);

  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="mx-auto max-w-4xl font-display text-3xl font-bold text-text-primary">
        Book the {vehicle.brand} {vehicle.model}
      </h1>
      <BookingWizard vehicle={vehicle} prefill={prefill}>
        <BookingStepRenderer
          vehicle={vehicle}
          serviceModes={serviceModes}
          loyaltyPoints={loyaltyPoints}
          isSignedIn={Boolean(user)}
          guestCheckoutEnabled={guestCheckoutEnabled}
        />
      </BookingWizard>
    </div>
  );
}
