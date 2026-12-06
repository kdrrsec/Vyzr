"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { Environment, Lightformer, OrbitControls, useGLTF } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import { useLocale, useTranslations } from "next-intl";
import { defaultTransform, useCustomizerStore } from "@/store/useCustomizerStore";
import { slotsForSetup, type VisorSlotId } from "@/lib/customizerSetup";
import { ViewerErrorBoundary } from "./ViewerErrorBoundary";
import { WebGLGate } from "./WebGLGate";

// UV coordinates belong to the authored visor surface, not the helmet shell.
const zones = { left: [270, 170, 300, 300], top: [760, 24, 528, 130], right: [1478, 170, 300, 300] };
const CAMERA_PRESETS: { slot: VisorSlotId; labelKey: "cameraLeft" | "cameraFront" | "cameraRight" }[] = [
  { slot: "left", labelKey: "cameraLeft" },
  { slot: "top", labelKey: "cameraFront" },
  { slot: "right", labelKey: "cameraRight" },
];

const ENGRAVING_MAX_PX = 1024;
const ENGRAVING_CACHE_LIMIT = 8;
const engravingCache = new Map<string, Promise<HTMLCanvasElement | null>>();

/**
 * Engraving preview: converts artwork to a white "frosted" mark whose strength follows the
 * artwork's tones, so line work and shading stay visible instead of one solid silhouette.
 * - Transparent artwork keeps its alpha; dark tones engrave strongest. Mostly light artwork
 *   (white ink on transparent) is mapped the other way round so it doesn't fade out.
 * - Opaque artwork (e.g. black on white paper) treats light pixels as background.
 * Images are downscaled first; the zone is at most a few hundred pixels on the texture.
 */
function toWhiteEngraving(img: HTMLImageElement): HTMLCanvasElement {
  const ratio = Math.min(1, ENGRAVING_MAX_PX / Math.max(img.width, img.height));
  const out = document.createElement("canvas");
  out.width = Math.max(1, Math.round(img.width * ratio));
  out.height = Math.max(1, Math.round(img.height * ratio));
  const ctx = out.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, out.width, out.height);
  const data = ctx.getImageData(0, 0, out.width, out.height);
  const p = data.data;

  let hasTransparency = false;
  let lumSum = 0;
  let lumWeight = 0;
  for (let i = 0; i < p.length; i += 4) {
    const a = p[i + 3];
    if (a < 250) hasTransparency = true;
    if (a > 32) {
      lumSum += ((0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2]) / 255) * a;
      lumWeight += a;
    }
  }
  const lightArtwork = lumWeight > 0 && lumSum / lumWeight > 0.72;

  for (let i = 0; i < p.length; i += 4) {
    const l = (0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2]) / 255;
    let strength: number;
    if (!hasTransparency) strength = 1 - l;
    else strength = 0.3 + 0.7 * (lightArtwork ? l : 1 - l);
    p[i + 3] = Math.round(p[i + 3] * strength);
    p[i] = p[i + 1] = p[i + 2] = 238;
  }
  ctx.putImageData(data, 0, 0);
  return out;
}

/** Decodes and converts each upload once; slider changes only redraw. */
function engravingFor(dataUrl: string): Promise<HTMLCanvasElement | null> {
  const cached = engravingCache.get(dataUrl);
  if (cached) return cached;
  const job = (async () => {
    const img = new Image();
    img.src = dataUrl;
    try {
      await img.decode();
      return toWhiteEngraving(img);
    } catch {
      return null;
    }
  })();
  engravingCache.set(dataUrl, job);
  if (engravingCache.size > ENGRAVING_CACHE_LIMIT) {
    const oldest = engravingCache.keys().next().value;
    if (oldest !== undefined) engravingCache.delete(oldest);
  }
  return job;
}

function Helmet({ texture }: { texture: THREE.CanvasTexture }) {
  const { scene } = useGLTF("/models/arai-rx7gp.glb");
  const model = useMemo(() => {
    const root = scene.clone(true);
    root.traverse(o => {
      if (!(o instanceof THREE.Mesh)) return;
      o.material = Array.isArray(o.material) ? o.material.map(m => m.clone()) : o.material.clone();
      if (o.name === "Visor_design_surface") {
        o.material.dispose();
        o.material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, side: THREE.FrontSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
        o.renderOrder = 2;
      } else {
        const materials = Array.isArray(o.material) ? o.material : [o.material];
        materials.forEach(m => { m.side = THREE.DoubleSide; });
      }
    });
    return root;
  }, [scene, texture]);
  useEffect(() => () => model.traverse(o => { if (o instanceof THREE.Mesh) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose()); }), [model]);
  return <primitive object={model} dispose={null} />;
}

const CAMERA_TARGET_Y = -0.35;
/** Polar angle limit (0 = from above, 90° = eye level): about 14° below eye level at most. */
const MAX_POLAR_ANGLE = THREE.MathUtils.degToRad(104);

function Camera({ slot, controlsRef }: { slot: VisorSlotId; controlsRef: React.MutableRefObject<OrbitControlsImpl | null> }) {
  const { camera } = useThree();
  useEffect(() => {
    camera.position.set(slot === "left" ? -5 : slot === "right" ? 5 : 0, .8, slot === "top" ? 6.2 : 2.7);
    camera.lookAt(0, CAMERA_TARGET_Y, 0);
  }, [slot, camera]);
  return (
    <OrbitControls
      ref={controlsRef}
      key={slot}
      makeDefault
      enablePan={false}
      minDistance={3.5}
      maxDistance={8}
      // Stop just below eye level so customers can't orbit underneath and look up into the helmet.
      maxPolarAngle={MAX_POLAR_ANGLE}
      target={[0, CAMERA_TARGET_Y, 0]}
    />
  );
}

/** Nudges the camera's azimuthal angle around its current target, for the rotate-left/right buttons. */
function nudgeRotation(controlsRef: React.MutableRefObject<OrbitControlsImpl | null>, deltaDeg: number) {
  const controls = controlsRef.current;
  if (!controls) return;
  const camera = controls.object;
  const target = controls.target;
  const offset = camera.position.clone().sub(target);
  const spherical = new THREE.Spherical().setFromVector3(offset);
  spherical.theta += THREE.MathUtils.degToRad(deltaDeg);
  offset.setFromSpherical(spherical);
  camera.position.copy(target.clone().add(offset));
  camera.lookAt(target);
  controls.update();
}

type ViewerProps = { disabled?: boolean; /** Shorter on mobile, e.g. while pinned above the artwork controls. */ compact?: boolean };

/** The 3D canvas: model, camera presets, drag-rotate/zoom, rotation nudge and fullscreen. */
export function HelmetViewer({ disabled = false, compact = false }: ViewerProps) {
  const nl = useLocale() === "nl";
  const t = useTranslations("Customizer");
  const setup = useCustomizerStore((s) => s.setup);
  const singleSide = useCustomizerStore((s) => s.singleSide);
  const uploads = useCustomizerStore((s) => s.uploads);
  const transforms = useCustomizerStore((s) => s.transforms);
  const activeSlot = useCustomizerStore((s) => s.activeSlot);
  const setActiveSlot = useCustomizerStore((s) => s.setActiveSlot);
  const slots = useMemo(() => (setup ? slotsForSetup(setup, singleSide) : []), [setup, singleSide]);
  const containerRef = useRef<HTMLDivElement>(null);
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [guides, setGuides] = useState(true);

  useEffect(() => {
    const onChange = () => setIsFullscreen(document.fullscreenElement === containerRef.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void containerRef.current?.requestFullscreen();
    }
  };

  const canvas = useMemo(() => Object.assign(document.createElement("canvas"), { width: 2048, height: 640 }), []);
  const texture = useMemo(() => { const tex = new THREE.CanvasTexture(canvas); tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; return tex; }, [canvas]);
  useEffect(() => () => texture.dispose(), [texture]);

  useEffect(() => {
    let cancelled = false;
    let frame = 0;
    async function draw() {
      const images = await Promise.all(slots.map(async id => {
        const url = uploads[id];
        if (!url) return null;
        const img = await engravingFor(url);
        return img ? { id, img } : null;
      }));
      if (cancelled) return;
      const ctx = canvas.getContext("2d")!; ctx.clearRect(0, 0, 2048, 640);
      for (const item of images) {
        if (!item) continue;
        const { id, img } = item; const [x, y, w, h] = zones[id]; const v = transforms[id];
        const angle = v.rotation * Math.PI / 180;
        const fit = Math.min(w / (Math.abs(Math.cos(angle)) * img.width + Math.abs(Math.sin(angle)) * img.height), h / (Math.abs(Math.sin(angle)) * img.width + Math.abs(Math.cos(angle)) * img.height)) * v.scale / 100;
        const iw = img.width * fit, ih = img.height * fit;
        const bw = Math.abs(Math.cos(angle)) * iw + Math.abs(Math.sin(angle)) * ih, bh = Math.abs(Math.sin(angle)) * iw + Math.abs(Math.cos(angle)) * ih;
        ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
        ctx.translate(x + w / 2 + v.x / 100 * Math.abs(w - bw) / 2, y + h / 2 + v.y / 100 * Math.abs(h - bh) / 2); ctx.rotate(angle); ctx.drawImage(img, -iw / 2, -ih / 2, iw, ih); ctx.restore();
      }
      if (guides) for (const id of slots) { const [x, y, w, h] = zones[id]; ctx.strokeStyle = id === activeSlot ? "#e01e1e" : "#ffffff80"; ctx.lineWidth = 3; ctx.setLineDash([12, 9]); ctx.strokeRect(x, y, w, h); }
      texture.needsUpdate = true;
    }
    // One redraw per animation frame, however fast a slider fires.
    frame = requestAnimationFrame(() => { void draw(); });
    return () => { cancelled = true; cancelAnimationFrame(frame); };
  }, [uploads, transforms, setup, singleSide, activeSlot, guides, canvas, texture, slots]);

  const fallback = <div role="status" className="flex h-full items-center justify-center p-8 text-center text-sm text-muted">{nl ? "3D-voorbeeld niet beschikbaar. Herlaad de pagina of probeer een browser met WebGL." : "3D preview unavailable. Reload or use a WebGL-enabled browser."}</div>;

  return (
    <div>
      <div
        ref={containerRef}
        className={`relative overflow-hidden rounded-2xl border border-black/10 bg-black/[0.03] dark:border-white/10 dark:bg-white/[0.03] ${isFullscreen ? "h-screen w-screen" : compact ? "h-[260px] md:h-[620px]" : "h-[380px] md:h-[620px]"}`}
      >
        <WebGLGate pending={fallback} fallback={fallback}><ViewerErrorBoundary fallback={fallback}>
          <Canvas camera={{ position: [-5, .8, 2.7], fov: 35 }} dpr={[1, 1.5]} gl={{ antialias: true }}>
            <ambientLight intensity={.8} /><directionalLight position={[3, 5, 4]} intensity={3} />
            <Suspense fallback={null}>
              <Helmet texture={texture} />
              <Environment resolution={128}><Lightformer position={[-4, 3, 3]} intensity={5} scale={[3, 6, 1]} /><Lightformer position={[4, 2, 1]} intensity={4} scale={[2, 5, 1]} /><Lightformer position={[0, 5, -1]} rotation={[Math.PI / 2, 0, 0]} intensity={4} scale={[5, 2, 1]} /></Environment>
            </Suspense>
            <Camera slot={activeSlot} controlsRef={controlsRef} />
          </Canvas>
        </ViewerErrorBoundary></WebGLGate>

        <span className="pointer-events-none absolute left-5 top-5 hidden font-mono text-[10px] uppercase tracking-[.2em] text-muted sm:block">VYZR / DESIGN STUDIO</span>

        <div className="absolute right-4 top-4 flex gap-2">
          <button
            type="button"
            onClick={() => nudgeRotation(controlsRef, -30)}
            aria-label={nl ? "Draai linksom" : "Rotate left"}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-black/10 bg-background/80 text-foreground backdrop-blur-sm transition hover:border-accent/50 dark:border-white/10"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 10a8 8 0 1 1 2.5 6" /><path d="M3 4v6h6" /></svg>
          </button>
          <button
            type="button"
            onClick={() => nudgeRotation(controlsRef, 30)}
            aria-label={nl ? "Draai rechtsom" : "Rotate right"}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-black/10 bg-background/80 text-foreground backdrop-blur-sm transition hover:border-accent/50 dark:border-white/10"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 10a8 8 0 1 0-2.5 6" /><path d="M21 4v6h-6" /></svg>
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? t("fullscreenExit") : t("fullscreenEnter")}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-black/10 bg-background/80 text-foreground backdrop-blur-sm transition hover:border-accent/50 dark:border-white/10"
          >
            {isFullscreen ? (
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 3v4a2 2 0 0 1-2 2H3M15 3v4a2 2 0 0 0 2 2h4M3 15h4a2 2 0 0 1 2 2v4M15 21v-4a2 2 0 0 1 2-2h4" /></svg>
            ) : (
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3" /></svg>
            )}
          </button>
        </div>

        <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 gap-1.5 rounded-full border border-black/10 bg-background/80 p-1.5 backdrop-blur-sm dark:border-white/10">
          {CAMERA_PRESETS.map(({ slot, labelKey }) => (
            <button
              key={slot}
              type="button"
              aria-pressed={activeSlot === slot}
              onClick={() => setActiveSlot(slot)}
              className={`rounded-full px-4 py-2 text-[10px] font-semibold uppercase tracking-wider transition ${
                activeSlot === slot ? "bg-accent text-white" : "text-muted hover:text-foreground"
              }`}
            >
              {t(labelKey)}
            </button>
          ))}
        </div>
      </div>
      <div className={`mt-3 flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs text-muted ${compact ? "hidden md:flex" : "flex"}`}>
        <span>{nl ? "Sleep om te draaien · scroll om te zoomen" : "Drag to rotate · scroll to zoom"}</span>
        <label className="flex cursor-pointer items-center gap-2">
          <input type="checkbox" checked={guides} onChange={e => setGuides(e.target.checked)} className="accent-accent" />
          {nl ? "Ontwerpzones" : "Design zones"}
        </label>
      </div>
    </div>
  );
}

type ControlsProps = { disabled?: boolean };

const SLIDERS = [
  ["scale", "Size", "Grootte", 20, 200],
  ["x", "Horizontal", "Horizontaal", -100, 100],
  ["y", "Vertical", "Verticaal", -100, 100],
  ["rotation", "Rotation", "Draaien", -180, 180],
] as const;

/** Zone tabs for the chosen package, upload per zone, and placement controls once a zone has artwork. */
export function DesignControls({ disabled = false }: ControlsProps) {
  const nl = useLocale() === "nl";
  const t = useTranslations("Customizer");
  const tc = useTranslations("Configurator");
  const setup = useCustomizerStore((s) => s.setup);
  const singleSide = useCustomizerStore((s) => s.singleSide);
  const uploads = useCustomizerStore((s) => s.uploads);
  const transforms = useCustomizerStore((s) => s.transforms);
  const activeSlot = useCustomizerStore((s) => s.activeSlot);
  const setActiveSlot = useCustomizerStore((s) => s.setActiveSlot);
  const setSlotUpload = useCustomizerStore((s) => s.setSlotUpload);
  const setTransform = useCustomizerStore((s) => s.setTransform);
  const [error, setError] = useState("");
  const request = useRef(0);

  const slots = useMemo(() => (setup ? slotsForSetup(setup, singleSide) : []), [setup, singleSide]);
  const zone: VisorSlotId | null = slots.includes(activeSlot) ? activeSlot : slots[0] ?? null;

  async function upload(file: File | undefined, target: VisorSlotId) {
    if (!file) return;
    const id = ++request.current; setError("");
    if (!["image/png", "image/jpeg", "image/svg+xml"].includes(file.type) || file.size > 8 * 1024 * 1024) { setError(nl ? "Gebruik PNG, JPG of SVG van maximaal 8 MB." : "Use PNG, JPG or SVG up to 8 MB."); return; }
    try {
      const data = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = reject; reader.readAsDataURL(file); });
      const img = new Image(); img.src = data; await img.decode();
      if (img.width * img.height > 40000000) throw new Error("size");
      if (id === request.current) { setSlotUpload(target, data); setTransform(target, defaultTransform); }
    } catch { setError(nl ? "Deze afbeelding kan niet worden geopend of is te groot." : "This image cannot be opened or is too large."); }
  }

  if (!zone) return null;
  const hasArtwork = Boolean(uploads[zone]);

  return (
    <div>
      {slots.length > 1 ? (
        <div role="tablist" aria-label={tc("step_artwork")} className="mb-4 flex gap-1.5">
          {slots.map((slot) => {
            const active = slot === zone;
            return (
              <button
                key={slot}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveSlot(slot)}
                className={`flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full border text-xs font-medium transition-colors ${
                  active ? "border-foreground bg-foreground text-background" : "border-black/12 text-muted hover:text-foreground dark:border-white/12"
                }`}
              >
                {uploads[slot] ? <span aria-hidden className={active ? "text-background" : "text-accent"}>✓</span> : null}
                {tc(`zone_${slot}`)}
              </button>
            );
          })}
        </div>
      ) : null}

      <label
        className={`flex min-h-[3.5rem] cursor-pointer items-center justify-between gap-4 rounded-xl border px-4 py-3 transition-colors focus-within:ring-2 focus-within:ring-accent ${
          hasArtwork ? "border-black/12 dark:border-white/12" : "border-dashed border-black/25 hover:border-accent dark:border-white/25"
        } ${disabled ? "pointer-events-none opacity-40" : ""}`}
      >
        <span className="min-w-0">
          <span className="block text-sm font-medium text-foreground">
            {hasArtwork ? (
              <>
                <span className="mr-1.5 text-accent" aria-hidden>✓</span>
                {t("slotDesignAdded")}
              </>
            ) : (
              tc("upload")
            )}
          </span>
          {!hasArtwork ? <span className="mt-0.5 block text-xs text-muted">{tc("artworkHint")}</span> : null}
        </span>
        <span className="shrink-0 text-xs font-semibold uppercase tracking-wider text-foreground">{hasArtwork ? tc("replace") : "+"}</span>
        <input
          key={zone}
          type="file"
          disabled={disabled}
          accept="image/png,image/jpeg,image/svg+xml"
          onChange={(e) => { void upload(e.target.files?.[0], zone); e.target.value = ""; }}
          className="sr-only"
        />
      </label>
      {error ? <p role="alert" className="mt-3 text-sm text-accent">{error}</p> : null}

      {hasArtwork ? (
        <fieldset disabled={disabled} className="mt-6 space-y-5">
          {SLIDERS.map(([key, en, nlLabel, min, max]) => (
            <label key={key} className="block text-xs text-muted">
              <span className="flex justify-between"><span>{nl ? nlLabel : en}</span><span className="tabular-nums">{transforms[zone][key]}{key === "rotation" ? "°" : "%"}</span></span>
              <input type="range" min={min} max={max} value={transforms[zone][key]} onChange={(e) => setTransform(zone, { [key]: Number(e.target.value) })} className="mt-2 h-6 w-full accent-accent" />
            </label>
          ))}
          <div className="flex gap-5 text-xs">
            <button type="button" onClick={() => setTransform(zone, defaultTransform)} className="text-muted underline underline-offset-2 hover:text-foreground">Reset</button>
            <button type="button" onClick={() => setSlotUpload(zone, null)} className="text-accent underline underline-offset-2">{t("slotDesignRemove")}</button>
          </div>
        </fieldset>
      ) : null}
    </div>
  );
}
