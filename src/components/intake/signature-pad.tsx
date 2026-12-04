"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Finger or stylus signature. The person signs, then taps "Use this
 * signature", which uploads it as a PNG. Tapping "Sign again" clears it.
 */
export function SignaturePad({
  saved,
  onSave,
  onClear,
}: {
  saved: boolean;
  onSave: (png: Blob) => Promise<void>;
  onClear: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);
  const hasInkRef = useRef(false);
  const [hasInk, setHasInk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Size the canvas to its box at the screen's pixel density, so lines are sharp.
  useEffect(() => {
    const canvas = canvasRef.current!;
    const resize = () => {
      if (hasInkRef.current) return; // don't wipe a signature on rotate
      const rect = canvas.getBoundingClientRect();
      const ratio = window.devicePixelRatio || 1;
      canvas.width = Math.round(rect.width * ratio);
      canvas.height = Math.round(rect.height * ratio);
      const ctx = canvas.getContext("2d")!;
      ctx.scale(ratio, ratio);
      ctx.lineWidth = 2.5;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = "#111827";
    };
    resize();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);

  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const start = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (saved) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawing.current = true;
    last.current = point(e);
    const ctx = e.currentTarget.getContext("2d")!;
    ctx.beginPath();
    ctx.arc(last.current.x, last.current.y, 1.2, 0, Math.PI * 2);
    ctx.fillStyle = "#111827";
    ctx.fill();
  };

  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current || !last.current) return;
    const p = point(e);
    const ctx = e.currentTarget.getContext("2d")!;
    ctx.beginPath();
    ctx.moveTo(last.current.x, last.current.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    last.current = p;
    if (!hasInkRef.current) {
      hasInkRef.current = true;
      setHasInk(true);
    }
  };

  const end = () => {
    drawing.current = false;
    last.current = null;
  };

  const clear = () => {
    const canvas = canvasRef.current!;
    canvas.getContext("2d")!.clearRect(0, 0, canvas.width, canvas.height);
    hasInkRef.current = false;
    setHasInk(false);
    setError(null);
    onClear();
  };

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      // White background, so the PNG reads well anywhere it is shown.
      const src = canvasRef.current!;
      const out = document.createElement("canvas");
      out.width = src.width;
      out.height = src.height;
      const ctx = out.getContext("2d")!;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, out.width, out.height);
      ctx.drawImage(src, 0, 0);
      const blob = await new Promise<Blob | null>((r) => out.toBlob(r, "image/png"));
      if (!blob) throw new Error("Could not read the signature.");
      await onSave(blob);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className={`relative rounded-lg border-2 ${saved ? "border-green-500" : "border-dashed border-zinc-400"} bg-white`}>
        <canvas
          ref={canvasRef}
          className="block h-44 w-full touch-none"
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={end}
          aria-label="Signature area. Sign with your finger."
        />
        {!hasInk && !saved && (
          <span className="pointer-events-none absolute inset-x-0 bottom-3 text-center text-base text-zinc-400">
            Sign here with your finger
          </span>
        )}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        {!saved && (
          <button type="button" onClick={save} disabled={!hasInk || busy} className="rounded-lg bg-brand-700 px-4 py-2.5 text-base font-medium text-white disabled:opacity-50">
            {busy ? "Saving…" : "Use this signature"}
          </button>
        )}
        {(hasInk || saved) && (
          <button type="button" onClick={clear} disabled={busy} className="rounded-lg border border-zinc-300 px-4 py-2.5 text-base">
            Sign again
          </button>
        )}
        {saved && <span className="text-base font-medium text-green-700">Signature saved ✓</span>}
      </div>
      {error && <p className="mt-1 text-base text-red-600">{error}</p>}
    </div>
  );
}
