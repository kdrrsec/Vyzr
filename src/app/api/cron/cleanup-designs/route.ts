import { del, list } from "@vercel/blob";
import { DESIGN_RETENTION_DAYS, DESIGN_UPLOAD_PREFIX } from "@/lib/designUpload/constants";
import { blobStorageConfigured } from "@/lib/designUpload/localStore";

export const dynamic = "force-dynamic";

/** Daily Vercel Cron job: deletes uploaded artwork older than the retention period. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  if (!blobStorageConfigured()) {
    return Response.json({ deleted: 0, skipped: "no blob store connected" });
  }

  const cutoff = Date.now() - DESIGN_RETENTION_DAYS * 24 * 60 * 60 * 1000;
  let cursor: string | undefined;
  let scanned = 0;
  let deleted = 0;

  do {
    const page = await list({ prefix: DESIGN_UPLOAD_PREFIX, cursor, limit: 1000 });
    scanned += page.blobs.length;
    const expired = page.blobs.filter((b) => b.uploadedAt.getTime() < cutoff).map((b) => b.url);
    if (expired.length) {
      await del(expired);
      deleted += expired.length;
    }
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);

  console.info(`[cleanup-designs] scanned ${scanned}, deleted ${deleted} older than ${DESIGN_RETENTION_DAYS} days`);
  return Response.json({ scanned, deleted });
}
