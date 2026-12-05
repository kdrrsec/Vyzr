import { storeDesignFile } from "@/lib/designUpload/server";
import type { CustomizerSetupId, VisorSlotId } from "@/lib/customizerSetup";

const SETUPS = new Set<CustomizerSetupId>(["single", "double", "full"]);
const SLOTS = new Set<VisorSlotId>(["left", "right", "top"]);

// Best-effort abuse guard: counts per server instance, so it caps bursts rather than enforcing a global quota.
const WINDOW_MS = 10 * 60 * 1000;
const MAX_UPLOADS_PER_WINDOW = 20;
const recentUploads = new Map<string, number[]>();

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const hits = (recentUploads.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (hits.length >= MAX_UPLOADS_PER_WINDOW) {
    recentUploads.set(ip, hits);
    return true;
  }
  hits.push(now);
  recentUploads.set(ip, hits);
  if (recentUploads.size > 5000) {
    for (const [key, times] of recentUploads) {
      if (times.every((t) => now - t >= WINDOW_MS)) recentUploads.delete(key);
    }
  }
  return false;
}

function clientIp(request: Request): string {
  return (
    request.headers.get("x-real-ip")?.trim() ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown"
  );
}

export async function POST(request: Request) {
  if (rateLimited(clientIp(request))) {
    return Response.json(
      { error: "Too many uploads. Please wait a few minutes and try again." },
      { status: 429, headers: { "Retry-After": "600" } }
    );
  }
  try {
    const form = await request.formData();
    const file = form.get("file");
    const setup = String(form.get("setup") ?? "").trim();
    const slot = String(form.get("slot") ?? "").trim();

    if (!(file instanceof File)) {
      return Response.json({ error: "Missing file." }, { status: 400 });
    }
    if (!SETUPS.has(setup as CustomizerSetupId)) {
      return Response.json({ error: "Invalid setup." }, { status: 400 });
    }
    if (!SLOTS.has(slot as VisorSlotId)) {
      return Response.json({ error: "Invalid slot." }, { status: 400 });
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    const baseUrl = new URL(request.url).origin;
    const url = await storeDesignFile(bytes, file.type || "application/octet-stream", {
      setup,
      slot,
    }, { baseUrl });

    return Response.json({ url });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Upload failed.";
    const status = message.includes("not configured") ? 503 : 400;
    return Response.json({ error: message }, { status });
  }
}
