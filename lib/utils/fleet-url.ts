/**
 * Canonical public path for a vehicle: /fleet/{slug}. A vehicle that has no
 * slug yet falls back to the legacy /vehicles/{id} URL, which permanently
 * redirects to the slug page (Requirements 5.9, 5.10).
 */
export function vehiclePath(vehicle: { id: string; current_slug?: string | null }): string {
  return vehicle.current_slug ? `/fleet/${vehicle.current_slug}` : `/vehicles/${vehicle.id}`;
}
