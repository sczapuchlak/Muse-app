"use client";
import { uploadBoardImage } from "@/lib/data/constellation-images";
import type { Canvas, ImageElement } from "@/lib/vision-boards/model";
import { canvasForPhoto, flatSize, flatten, fullPhoto, realBoardElement, turnCorners, type Corners } from "@/lib/vision-boards/realBoard";

/** A photo of a board made in real life, ready to straighten. */
export type RealPhoto = { source: HTMLCanvasElement; name: string; corners: Corners };
// The photo is the whole board, so it keeps more detail than an ordinary piece (1600px).
const SOURCE_EDGE = 3200, BOARD_EDGE = 2800;

function makeCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas"); canvas.width = width; canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw Error("Photos can’t be prepared in this browser.");
  return { canvas, context };
}
const toBlob = (canvas: HTMLCanvasElement) => new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => b ? resolve(b) : reject(Error("That photo couldn’t be prepared. Try another one.")), "image/jpeg", 0.92));

/** Opens any photo the browser can read (HEIC in Safari too), whatever its file size, at a size phones can handle. */
export async function openRealPhoto(file: File): Promise<RealPhoto> {
  const original = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => { img.onload = () => resolve(); img.onerror = () => reject(Error("That photo couldn’t be opened. Try a JPEG or PNG.")); img.src = original; });
    const k = Math.min(1, SOURCE_EDGE / Math.max(img.naturalWidth, img.naturalHeight)), { canvas, context } = makeCanvas(Math.max(1, Math.round(img.naturalWidth * k)), Math.max(1, Math.round(img.naturalHeight * k)));
    context.fillStyle = "#ffffff"; context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(img, 0, 0, canvas.width, canvas.height);
    return { source: canvas, name: file.name, corners: fullPhoto };
  } finally { URL.revokeObjectURL(original); }
}
/** A quarter turn clockwise, for a board photographed from above. */
export function turnRealPhoto(p: RealPhoto): RealPhoto {
  const { canvas, context } = makeCanvas(p.source.height, p.source.width);
  context.translate(canvas.width, 0); context.rotate(Math.PI / 2); context.drawImage(p.source, 0, 0);
  return { ...p, source: canvas, corners: turnCorners(p.corners) };
}
/** Straightens the photo, uploads it to the board's private folder, and returns the canvas and piece it becomes. */
export async function uploadRealBoard(userId: string, boardId: string, p: RealPhoto): Promise<{ canvas: Canvas; element: ImageElement }> {
  const size = flatSize(p.corners, p.source, BOARD_EDGE), { canvas, context } = makeCanvas(size.width, size.height);
  if (p.corners.every((c, i) => c.x === fullPhoto[i].x && c.y === fullPhoto[i].y)) context.drawImage(p.source, 0, 0, size.width, size.height);
  else {
    const out = context.createImageData(size.width, size.height);
    flatten(p.source.getContext("2d")!.getImageData(0, 0, p.source.width, p.source.height), p.corners, out);
    context.putImageData(out, 0, 0);
  }
  const file = new File([await toBlob(canvas)], p.name, { type: "image/jpeg" });
  const up = await uploadBoardImage(userId, boardId, file, { allowJpeg: true, maxEdge: BOARD_EDGE }), box = canvasForPhoto(up);
  return { canvas: box, element: realBoardElement(crypto.randomUUID(), { path: up.path, thumbnailPath: up.thumbnailPath, width: up.width, height: up.height, mime: up.mime, name: up.name }, box) };
}
