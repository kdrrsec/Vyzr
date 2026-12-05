export const DESIGN_UPLOAD_MAX_BYTES = 8 * 1024 * 1024;

/** Blob path prefix for customer artwork; the cleanup cron only touches files under it. */
export const DESIGN_UPLOAD_PREFIX = "vyzr-designs/";

/** Uploaded artwork is deleted this many days after upload (well past production + shipping). */
export const DESIGN_RETENTION_DAYS = 90;

export const DESIGN_UPLOAD_MIME = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/svg+xml",
]);

export const DESIGN_UPLOAD_EXT: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/svg+xml": "svg",
};
