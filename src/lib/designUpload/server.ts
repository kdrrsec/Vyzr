import { put } from "@vercel/blob";
import { randomBytes } from "crypto";
import {
  DESIGN_UPLOAD_EXT,
  DESIGN_UPLOAD_MAX_BYTES,
  DESIGN_UPLOAD_MIME,
  DESIGN_UPLOAD_PREFIX,
} from "./constants";
import { blobStorageConfigured, localDesignUploadEnabled, storeDesignFileLocally } from "./localStore";

export function isDesignUploadConfigured(): boolean {
  return blobStorageConfigured() || localDesignUploadEnabled();
}

export async function storeDesignFile(
  bytes: Buffer,
  contentType: string,
  meta: { setup: string; slot: string },
  opts?: { baseUrl?: string }
): Promise<string> {
  const mime = contentType.toLowerCase();
  if (!DESIGN_UPLOAD_MIME.has(mime)) {
    throw new Error("Unsupported file type. Use PNG, JPG, or SVG.");
  }
  if (bytes.length > DESIGN_UPLOAD_MAX_BYTES) {
    throw new Error("File is too large (max 8 MB).");
  }
  if (!contentMatchesType(bytes, mime)) {
    throw new Error("This file isn't a valid PNG, JPG or SVG image.");
  }

  if (localDesignUploadEnabled()) {
    const baseUrl = opts?.baseUrl?.trim() || "http://localhost:3001";
    return storeDesignFileLocally(bytes, mime, meta, baseUrl);
  }

  if (!blobStorageConfigured()) {
    console.error("[design-upload] No Vercel Blob store connected (BLOB_STORE_ID or BLOB_READ_WRITE_TOKEN missing).");
    throw new Error("Design upload is not configured.");
  }

  const ext = DESIGN_UPLOAD_EXT[mime] ?? "bin";
  const id = randomBytes(8).toString("hex");
  const pathname = `${DESIGN_UPLOAD_PREFIX}${meta.setup}/${meta.slot}/${Date.now()}-${id}.${ext}`;

  const blob = await put(pathname, bytes, {
    access: "public",
    contentType: mime,
    addRandomSuffix: false,
  });

  return blob.url;
}

/** Checks the file's actual bytes, so the store can't be used to host arbitrary files under an image type. */
function contentMatchesType(bytes: Buffer, mime: string): boolean {
  if (mime === "image/png") {
    return bytes.length > 8 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  }
  if (mime === "image/jpeg" || mime === "image/jpg") {
    return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (mime === "image/svg+xml") {
    const text = bytes.toString("utf8").replace(/^\uFEFF/, "").trimStart();
    if (!/^(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*(<!DOCTYPE[^>]*>\s*)?<svg[\s>]/i.test(text)) return false;
    // Public files must not carry script: no <script>, event handlers, javascript: URLs or embedded HTML.
    return !/<script|<foreignObject|\son[a-z]+\s*=|javascript:/i.test(text);
  }
  return false;
}
