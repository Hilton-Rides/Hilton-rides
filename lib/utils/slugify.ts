/**
 * Slug Generation Utilities
 * 
 * Pure functions for generating URL-friendly slugs for vehicles.
 * Validates: Requirements 5.7, 5.8
 */

/**
 * Converts a brand and model to a URL-friendly slug.
 * - Converts to lowercase
 * - Removes special characters
 * - Replaces spaces and non-alphanumeric chars with hyphens
 * - Removes duplicate hyphens
 * - Trims leading/trailing hyphens
 * 
 * @param brand - The vehicle brand (e.g., "Mercedes-Benz")
 * @param model - The vehicle model (e.g., "S-Class")
 * @returns A URL-friendly slug (e.g., "mercedes-benz-s-class")
 */
export function slugify(brand: string, model: string): string {
  // Combine brand and model
  const combined = `${brand} ${model}`.trim();
  
  // Convert to lowercase
  let slug = combined.toLowerCase();
  
  // Replace spaces and special characters with hyphens
  // Keep only alphanumeric characters and hyphens
  slug = slug
    .replace(/[^a-z0-9\s-]/g, '')  // Remove special chars except spaces and hyphens
    .replace(/\s+/g, '-')          // Replace spaces with hyphens
    .replace(/-+/g, '-')           // Remove duplicate hyphens
    .replace(/^-|-$/g, '');        // Trim leading/trailing hyphens
  
  return slug;
}

/**
 * Ensures a slug is unique by appending a numeric suffix if it already exists.
 * Starts with -2, then -3, etc.
 * 
 * @param base - The base slug (typically from slugify)
 * @param existing - Set of existing slugs to check against
 * @returns A unique slug not in the existing set
 * 
 * @example
 * slugify('Mercedes', 'S-Class') // "mercedes-s-class"
 * uniquifySlug("mercedes-s-class", new Set(["mercedes-s-class"])) // "mercedes-s-class-2"
 * uniquifySlug("mercedes-s-class", new Set(["mercedes-s-class", "mercedes-s-class-2"])) // "mercedes-s-class-3"
 */
export function uniquifySlug(base: string, existing: Set<string>): string {
  // If the base slug doesn't exist, return it as-is
  if (!existing.has(base)) {
    return base;
  }
  
  // Try suffixes -2, -3, -4, etc. until we find an unused one
  let counter = 2;
  let candidate = `${base}-${counter}`;
  
  while (existing.has(candidate)) {
    counter++;
    candidate = `${base}-${counter}`;
    
    // Safety limit to prevent infinite loops
    if (counter > 10000) {
      // Fallback: use a timestamp-based suffix
      candidate = `${base}-${Date.now()}`;
      break;
    }
  }
  
  return candidate;
}

/**
 * Validates that a slug matches the expected format.
 * 
 * @param slug - The slug to validate
 * @returns true if the slug is valid, false otherwise
 * 
 * Valid slugs: lowercase alphanumeric characters separated by hyphens
 * Examples: "mercedes-benz-s-class", "toyota-camry-2"
 */
export function isValidSlug(slug: string): boolean {
  // Must be non-empty
  if (!slug || slug.length === 0) {
    return false;
  }
  
  // Must match pattern: alphanumeric and hyphens only, no leading/trailing hyphens
  const slugPattern = /^[a-z0-9]+(-[a-z0-9]+)*$/;
  return slugPattern.test(slug);
}

/**
 * Generates a complete vehicle slug from brand and model, ensuring uniqueness.
 * Combines slugify and uniquifySlug in one call.
 * 
 * @param brand - The vehicle brand
 * @param model - The vehicle model
 * @param existing - Set of existing slugs to check against
 * @returns A unique, valid slug
 * 
 * @example
 * generateVehicleSlug('Mercedes-Benz', 'S-Class', new Set(["mercedes-benz-s-class"]))
 * // Returns "mercedes-benz-s-class-2"
 */
export function generateVehicleSlug(
  brand: string, 
  model: string, 
  existing: Set<string>
): string {
  const base = slugify(brand, model);
  return uniquifySlug(base, existing);
}