/**
 * Image_Resolver (Requirements 11.1, 11.2, 11.3). Pure: no I/O, no logging.
 * Callers that need the server warning (11.3) learn about rejected refs from
 * a null result.
 */
import type { ResolvedImage } from "./types";

export const VEHICLE_IMAGES_BUCKET = "vehicle-images";
export const WIKIMEDIA_HOST = "upload.wikimedia.org";

/**
 * Wikimedia's standard thumbnail widths ($wgThumbnailSteps). Hotlinked
 * thumbnails at any other width are rejected, and server-side requests for
 * original files are rate-limited (HTTP 429 "use thumbnail steps").
 * See https://www.mediawiki.org/wiki/Common_thumbnail_sizes
 */
export const WIKIMEDIA_THUMB_STEPS = [20, 40, 60, 120, 250, 330, 500, 960, 1280, 1920, 3840] as const;

/**
 * Width of the Wikimedia thumbnail used for vehicle images. A standard step;
 * Wikimedia also serves it for files narrower than 1280px.
 * Migration 021 hard-codes the same value: change both together.
 */
export const WIKIMEDIA_THUMB_WIDTH = 1280;

/** /wikipedia/commons/<a>/<ab>/<File>, where <a><b> are the first two hex digits of md5(<File>). */
const COMMONS_ORIGINAL_PATH = /^\/wikipedia\/commons\/([0-9a-f])\/(\1[0-9a-f])\/([^/]+)$/;

/** Thumbnail file name for a Commons file, or null for formats left as originals. */
function commonsThumbName(file: string, width: number): string | null {
  const ext = /\.([a-z0-9]+)$/i.exec(file)?.[1].toLowerCase();
  switch (ext) {
    case "jpg":
    case "jpeg":
    case "png":
    case "gif":
    case "webp":
      return `${width}px-${file}`;
    case "svg":
      return `${width}px-${file}.png`; // SVGs are rasterised to PNG
    case "tif":
    case "tiff":
      return `lossy-page1-${width}px-${file}.jpg`; // first page as JPEG
    default:
      // PDF/DjVu (page documents), video, audio and unknown formats: not vehicle photos.
      return null;
  }
}

function commonsThumbnail(u: URL, width: number): string | null {
  if (u.protocol !== "https:" || u.hostname !== WIKIMEDIA_HOST) return null;
  if (u.username !== "" || u.password !== "" || u.port !== "") return null;
  const m = COMMONS_ORIGINAL_PATH.exec(u.pathname);
  if (!m) return null; // already a thumbnail, an archive/other path, or another wiki
  const [, a, ab, file] = m;
  const name = commonsThumbName(file, width);
  if (!name) return null;
  // `file` is the already percent-encoded path segment; reusing it verbatim keeps
  // the encoding Wikimedia expects. Query and fragment (e.g. utm_*) are dropped.
  return `https://${WIKIMEDIA_HOST}/wikipedia/commons/thumb/${a}/${ab}/${file}/${name}`;
}

/**
 * The standard-width thumbnail URL for a Wikimedia Commons original
 * (`https://upload.wikimedia.org/wikipedia/commons/<a>/<ab>/<File>`), or null
 * when `url` is not such an original (thumbnails, other hosts, unsupported
 * formats). Pure; migration 021 applies the same rewrite to stored rows.
 */
export function wikimediaThumbnailUrl(url: string, width: number = WIKIMEDIA_THUMB_WIDTH): string | null {
  try {
    return commonsThumbnail(new URL(url), width);
  } catch {
    return null;
  }
}

/** /wikipedia/commons/thumb/<a>/<ab>/<File>/<thumb name>. */
const COMMONS_THUMB_PATH = /^\/wikipedia\/commons\/thumb\/([0-9a-f])\/(\1[0-9a-f])\/([^/]+)\/([^/]+)$/;
const THUMB_NAME_WIDTH = /^(?:lossy-page1-)?([1-9][0-9]*)px-/;

/**
 * The Commons thumbnail of the same file at `width`, for either a Commons
 * original or a thumbnail in the form this module produces
 * (`<W>px-<File>`, `<W>px-<File>.png` for SVG, `lossy-page1-<W>px-<File>.jpg`
 * for TIFF). Null for anything else, including thumbnails whose name does not
 * follow those rules (e.g. other page or quality prefixes), other hosts and
 * unsupported formats. `width` is used as given: callers pick a standard step.
 */
export function wikimediaThumbnailAt(url: string, width: number): string | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  const fromOriginal = commonsThumbnail(u, width);
  if (fromOriginal) return fromOriginal;

  if (u.protocol !== "https:" || u.hostname !== WIKIMEDIA_HOST) return null;
  if (u.username !== "" || u.password !== "" || u.port !== "") return null;
  const m = COMMONS_THUMB_PATH.exec(u.pathname);
  if (!m) return null;
  const [, a, ab, file, name] = m;
  const current = THUMB_NAME_WIDTH.exec(name);
  if (!current || name !== commonsThumbName(file, Number(current[1]))) return null;
  const next = commonsThumbName(file, width);
  if (!next) return null;
  return `https://${WIKIMEDIA_HOST}/wikipedia/commons/thumb/${a}/${ab}/${file}/${next}`;
}

export interface ResolverOptions {
  /** Project URL, e.g. https://abc.supabase.co. Defaults to NEXT_PUBLIC_SUPABASE_URL. */
  supabaseUrl?: string | null;
}

function configuredSupabaseUrl(options?: ResolverOptions): string | null {
  if (options && "supabaseUrl" in options) return options.supabaseUrl ?? null;
  return process.env.NEXT_PUBLIC_SUPABASE_URL || null;
}

function parseHttpsBase(raw: string | null): URL | null {
  if (!raw) return null;
  try {
    const u = new URL(raw);
    return u.protocol === "https:" ? u : null;
  } catch {
    return null;
  }
}

/** Hosts a vehicle image may be served from: the Supabase project host and Wikimedia. */
export function allowedImageHosts(options?: ResolverOptions): string[] {
  const hosts = [WIKIMEDIA_HOST];
  const base = parseHttpsBase(configuredSupabaseUrl(options));
  if (base) hosts.unshift(base.hostname);
  return hosts;
}

/**
 * Public URL of an object in the `vehicle-images` bucket. Each path segment is
 * percent-encoded; separators are preserved. Throws when no https Supabase URL
 * is configured.
 */
export function storagePathToPublicUrl(path: string, options?: ResolverOptions): string {
  const base = parseHttpsBase(configuredSupabaseUrl(options));
  if (!base) throw new Error("Supabase URL is not configured");
  const encoded = path.split("/").map(encodeURIComponent).join("/");
  return `${base.origin}/storage/v1/object/public/${VEHICLE_IMAGES_BUCKET}/${encoded}`;
}

function isSafeStoragePath(ref: string): boolean {
  if (ref.includes("\\") || /[\u0000-\u001f]/.test(ref)) return false;
  if (/^[a-z][a-z0-9+.-]*:/i.test(ref)) return false; // any scheme
  return ref.split("/").every((seg) => seg !== "" && seg !== "." && seg !== "..");
}

/**
 * Resolve a stored reference to a validated URL, or null when it must be excluded:
 * - absolute URL: kept only when HTTPS, no credentials, and the host is exactly allow-listed;
 *   a Wikimedia Commons original is rewritten to its standard-width thumbnail;
 * - rooted ("/images/...") or protocol-relative refs: null (files absent from public/);
 * - anything else is treated as a Supabase Storage object path.
 */
export function resolveImageRef(
  ref: string | null | undefined,
  options?: ResolverOptions,
): ResolvedImage | null {
  if (typeof ref !== "string") return null;
  const value = ref.trim();
  if (value === "" || value.startsWith("/")) return null;

  if (/^[a-z][a-z0-9+.-]*:/i.test(value)) {
    let u: URL;
    try {
      u = new URL(value);
    } catch {
      return null;
    }
    if (u.protocol !== "https:" || u.username !== "" || u.password !== "" || u.port !== "") {
      return null;
    }
    if (!allowedImageHosts(options).includes(u.hostname)) return null;
    return { url: commonsThumbnail(u, WIKIMEDIA_THUMB_WIDTH) ?? u.href };
  }

  if (!isSafeStoragePath(value)) return null;
  try {
    return { url: storagePathToPublicUrl(value, options) };
  } catch {
    return null;
  }
}
