"use client";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { cornerNames, fullPhoto, moveCorner } from "@/lib/vision-boards/realBoard";
import { MuseIcon } from "../../MuseIcon";
import { MuseModal } from "../../MuseModal";
import { MuseSegmented } from "../../design/MuseSegmented";
import { openRealPhoto, turnRealPhoto, type RealPhoto } from "./realPhoto";

/**
 * Choose or take a photo of a board made in real life, then drag its four corners to the board's edges so it's
 * straightened and the wall around it is left out. Leaving the corners alone uses the whole photo.
 */
export function RealBoardPhoto({ photo, onChange, disabled }: { photo: RealPhoto | null; onChange: (p: RealPhoto | null) => void; disabled?: boolean }) {
  const fileRef = useRef<HTMLInputElement>(null), stageRef = useRef<HTMLDivElement>(null), dragging = useRef<number | null>(null);
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  // The preview is a small copy; the full-size photo stays in `source` until it's straightened.
  const preview = useRef<HTMLCanvasElement>(null), source = photo?.source;
  useEffect(() => {
    const el = preview.current; if (!el || !source) return;
    const k = Math.min(1, 1400 / Math.max(source.width, source.height));
    el.width = Math.round(source.width * k); el.height = Math.round(source.height * k);
    el.getContext("2d")?.drawImage(source, 0, 0, el.width, el.height);
    stageRef.current?.scrollIntoView({ block: "nearest" });
  }, [source]);
  async function open(file: File) {
    setBusy(true); setError("");
    try { onChange(await openRealPhoto(file)); } catch (e) { setError(e instanceof Error ? e.message : "That photo couldn’t be opened. Try another one."); }
    finally { setBusy(false); }
  }
  const move = (i: number, x: number, y: number) => photo && onChange({ ...photo, corners: moveCorner(photo.corners, i, { x, y }) });
  function drag(ev: PointerEvent) {
    const r = stageRef.current?.getBoundingClientRect();
    if (dragging.current !== null && r) move(dragging.current, (ev.clientX - r.left) / r.width, (ev.clientY - r.top) / r.height);
  }
  function nudge(ev: KeyboardEvent, i: number) {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key];
    if (!d || !photo) return;
    ev.preventDefault();
    const step = ev.shiftKey ? 0.05 : 0.01, c = photo.corners[i];
    move(i, c.x + d[0] * step, c.y + d[1] * step);
  }
  const off = busy || disabled, pts = photo?.corners.map((c) => `${c.x * 100},${c.y * 100}`).join(" ");
  return <div className="muse-real-board">
    <input ref={fileRef} type="file" accept="image/*" hidden aria-label="Photo of your board" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void open(f); }} />
    {!photo ? <button type="button" className="muse-real-board-drop" disabled={off} onClick={() => fileRef.current?.click()}
      onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f && !off) void open(f); }}>
      <MuseIcon name="plus" size={20} /><strong>{busy ? "Opening your photo…" : "Add a photo of your board"}</strong><span>Stand straight in front of it, in good light, with all four corners showing.</span></button>
      : <>
        <div className="muse-real-board-frame"><div ref={stageRef} className="muse-real-board-stage" style={{ ["--ratio" as string]: photo.source.width / photo.source.height }}>
          <canvas ref={preview} role="img" aria-label="Your photo" />
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path fillRule="evenodd" d={`M0 0H100V100H0Z M${pts}Z`} /><polygon points={pts} /></svg>
          {photo.corners.map((c, i) => <button key={cornerNames[i]} type="button" className="muse-real-board-corner" aria-label={`${cornerNames[i]} corner of your board. Drag it, or use the arrow keys.`} disabled={off} style={{ left: `${c.x * 100}%`, top: `${c.y * 100}%` }}
            onPointerDown={(ev) => { ev.currentTarget.setPointerCapture(ev.pointerId); dragging.current = i; }} onPointerMove={drag} onPointerUp={() => { dragging.current = null; }} onPointerCancel={() => { dragging.current = null; }} onKeyDown={(ev) => nudge(ev, i)} />)}
        </div></div>
        <p className="small-label">Drag the corners to the edges of your board. Muse straightens it and leaves out everything around it.</p>
        <div className="muse-real-board-tools">
          <button type="button" className="muse-button" disabled={off} onClick={() => onChange(turnRealPhoto(photo))}>Turn</button>
          <button type="button" className="muse-button" disabled={off || photo.corners === fullPhoto} onClick={() => onChange({ ...photo, corners: fullPhoto })}>Whole photo</button>
          <button type="button" className="muse-button" disabled={off} onClick={() => fileRef.current?.click()}>Choose another</button>
        </div>
      </>}
    {error && <p role="alert" className="muse-aspiration-error">{error}</p>}
  </div>;
}

/** The same step for a board that already exists: the photo becomes its canvas. `pieces` is how much is on it now. */
export function RealBoardSheet({ pieces, onPlace, onClose }: { pieces: number; onPlace: (p: RealPhoto, keep: boolean) => Promise<void>; onClose: () => void }) {
  const [photo, setPhoto] = useState<RealPhoto | null>(null), [keep, setKeep] = useState(true), [busy, setBusy] = useState(false), [error, setError] = useState("");
  async function place() {
    if (!photo) return;
    setBusy(true); setError("");
    try { await onPlace(photo, keep); onClose(); } catch (e) { setError(e instanceof Error ? e.message : "Your board didn’t upload. Try again."); setBusy(false); }
  }
  return <MuseModal id="vision-real-board" label="Your real-life board" title="Your real-life board" returnFocus={null} onClose={() => { if (!busy) onClose(); }}>
    <div className="muse-real-board-sheet">
      <RealBoardPhoto photo={photo} onChange={setPhoto} disabled={busy} />
      {pieces > 0 && <div className="muse-real-board-keep"><p>{pieces === 1 ? "One piece is" : `${pieces} pieces are`} on this board now. Undo brings everything back.</p>
        <MuseSegmented label="What’s on this board now" value={keep ? "keep" : "clear"} options={[{ id: "keep", label: "Keep on top" }, { id: "clear", label: "Clear the board" }]} onChange={(v) => setKeep(v === "keep")} /></div>}
      {error && <p role="alert" className="muse-aspiration-error">{error}</p>}
      <div className="muse-aspiration-actions"><button type="button" className="muse-button button-primary" disabled={!photo || busy} onClick={() => void place()}>{busy ? "Uploading…" : "Fill the canvas"}</button><button type="button" className="text-button" disabled={busy} onClick={onClose}>Cancel</button></div>
    </div>
  </MuseModal>;
}
