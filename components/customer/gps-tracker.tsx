"use client";

/**
 * GPS Tracker Component
 *
 * Displays real-time vehicle location on Google Maps with live updates via Supabase Realtime.
 * Requirements: 7.4, 7.5, 20.1-20.9
 */

import { useEffect, useState, useCallback } from "react";
import { GoogleMap, Marker, useJsApiLoader } from "@react-google-maps/api";
import { MapPin, Navigation, Clock, AlertCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useGPSSubscription } from "@/lib/hooks/use-realtime";
import { createClient } from "@/lib/supabase/client";
import type { GPSLocation } from "@/types/database.types";
import { formatDateTime } from "@/lib/format/locale";

interface GPSTrackerProps {
  bookingId: string;
  vehicleId: string;
}

// Transcorp Hilton Hotel Abuja coordinates
const HILTON_LOCATION = {
  lat: 9.0643,
  lng: 7.4892,
};

const mapContainerStyle = {
  width: "100%",
  height: "400px",
  borderRadius: "0.5rem",
};

const mapOptions = {
  disableDefaultUI: false,
  zoomControl: true,
  mapTypeControl: false,
  streetViewControl: false,
  fullscreenControl: true,
};

export function GPSTracker({ bookingId, vehicleId }: GPSTrackerProps) {
  const [vehicleLocation, setVehicleLocation] = useState<GPSLocation | null>(
    null,
  );
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Marker sizes need the Maps API global, so they are built in the map's
  // onLoad callback rather than during render (Req 23.4).
  const [markerSizes, setMarkerSizes] = useState<{
    pickup: google.maps.Size;
    vehicle: google.maps.Size;
  } | null>(null);
  const handleMapLoad = useCallback(() => {
    setMarkerSizes({
      pickup: new window.google.maps.Size(32, 32),
      vehicle: new window.google.maps.Size(40, 40),
    });
  }, []);

  const { isLoaded, loadError } = useJsApiLoader({
    googleMapsApiKey: process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "",
  });

  // Fetch initial GPS location
  useEffect(() => {
    const fetchInitialLocation = async () => {
      try {
        const supabase = createClient();
        const { data, error: fetchError } = await supabase
          .from("gps_locations")
          .select("*")
          .eq("vehicle_id", vehicleId)
          .eq("booking_id", bookingId)
          .order("recorded_at", { ascending: false })
          .limit(1)
          .single<GPSLocation>();

        if (fetchError) {
          if (fetchError.code === "PGRST116") {
            // No GPS data yet
            setError("GPS tracking not yet available for this booking");
          } else {
            console.error("Error fetching GPS location:", fetchError);
            setError("Failed to load GPS location");
          }
        } else if (data) {
          setVehicleLocation(data);
          setLastUpdate(new Date(data.recorded_at));
        }
      } catch (err) {
        console.error("Unexpected error fetching GPS location:", err);
        setError("An unexpected error occurred");
      } finally {
        setIsLoading(false);
      }
    };

    fetchInitialLocation();
  }, [vehicleId, bookingId]);

  // Subscribe to real-time GPS updates
  const handleGPSUpdate = useCallback(
    (payload: any) => {
      if (payload.new && payload.new.booking_id === bookingId) {
        setVehicleLocation(payload.new as GPSLocation);
        setLastUpdate(new Date(payload.new.recorded_at));
        setError(null);
      }
    },
    [bookingId],
  );

  useGPSSubscription(vehicleId, handleGPSUpdate);

  // Calculate map center
  const mapCenter = vehicleLocation
    ? { lat: vehicleLocation.latitude, lng: vehicleLocation.longitude }
    : HILTON_LOCATION;

  if (loadError) {
    return (
      <Card className="border-destructive/50 bg-destructive/10">
        <CardContent className="p-6">
          <div className="flex items-center gap-2 text-destructive">
            <AlertCircle className="h-5 w-5" />
            <p>Failed to load Google Maps. Please check your API key.</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!isLoaded) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center justify-center h-[400px]">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-accent-gold mx-auto mb-4"></div>
              <p className="text-muted-foreground">Loading map...</p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden border-border bg-card/50 backdrop-blur-sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-xl">
          <Navigation className="h-5 w-5 text-accent-gold" />
          Live Vehicle Tracking
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Map */}
        <div className="overflow-hidden rounded-lg border border-border">
          <GoogleMap
            mapContainerStyle={mapContainerStyle}
            center={mapCenter}
            zoom={vehicleLocation ? 15 : 13}
            options={mapOptions}
            onLoad={handleMapLoad}
          >
            {/* Pickup Location Marker (Hilton Hotel) */}
            <Marker
              position={HILTON_LOCATION}
              icon={{
                url:
                  "data:image/svg+xml;charset=UTF-8," +
                  encodeURIComponent(`
                  <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="#D4AF37">
                    <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
                  </svg>
                `),
                scaledSize: markerSizes?.pickup,
              }}
              title="Transcorp Hilton Hotel Abuja"
            />

            {/* Vehicle Location Marker */}
            {vehicleLocation && (
              <Marker
                position={{
                  lat: vehicleLocation.latitude,
                  lng: vehicleLocation.longitude,
                }}
                icon={{
                  url:
                    "data:image/svg+xml;charset=UTF-8," +
                    encodeURIComponent(`
                    <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24" fill="#000000" stroke="#D4AF37" stroke-width="2">
                      <path d="M5 17h14v2H5v-2zm0-4h14v2H5v-2zm0-4h14v2H5V9zm0-4h14v2H5V5z"/>
                      <path d="M18.92 6.01C18.72 5.42 18.16 5 17.5 5h-11c-.66 0-1.21.42-1.42 1.01L3 12v8c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h12v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-8l-2.08-5.99zM6.5 16c-.83 0-1.5-.67-1.5-1.5S5.67 13 6.5 13s1.5.67 1.5 1.5S7.33 16 6.5 16zm11 0c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zM5 11l1.5-4.5h11L19 11H5z"/>
                    </svg>
                  `),
                  scaledSize: markerSizes?.vehicle,
                }}
                title="Vehicle Location"
              />
            )}
          </GoogleMap>
        </div>

        {/* Status Information */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex items-center gap-3 rounded-lg border border-border bg-muted/50 p-3">
            <MapPin className="h-5 w-5 text-accent-gold" />
            <div>
              <p className="text-xs text-muted-foreground">Pickup Location</p>
              <p className="text-sm font-medium">Transcorp Hilton Hotel</p>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-lg border border-border bg-muted/50 p-3">
            <Clock className="h-5 w-5 text-accent-gold" />
            <div>
              <p className="text-xs text-muted-foreground">Last Update</p>
              <p className="text-sm font-medium">
                {lastUpdate ? formatDateTime(lastUpdate.toISOString()) : "No updates yet"}
              </p>
            </div>
          </div>
        </div>

        {/* Error or No Data Message */}
        {error && (
          <div className="flex items-center gap-2 rounded-lg border border-accent-gold/40 bg-accent-gold/10 p-3 text-accent-gold">
            <AlertCircle className="h-5 w-5" />
            <p className="text-sm">{error}</p>
          </div>
        )}

        {!error && !vehicleLocation && !isLoading && (
          <div className="flex items-center gap-2 rounded-lg border border-accent-blue/30 bg-accent-blue/10 p-3 text-accent-blue">
            <AlertCircle className="h-5 w-5" />
            <p className="text-sm">
              GPS tracking will be available once your rental begins.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
