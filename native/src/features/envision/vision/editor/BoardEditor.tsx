import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Modal, PanResponder, Pressable, ScrollView, TextInput, View, type GestureResponderEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  boardSizes, canvasOf, emptyHistory, fitImage, isBook, MAX_ELEMENTS, MAX_PAGES, nextPlacement, periodLabel, record, redo, undo,
  type Background, type BoardElement, type BookPage, type ElementLink, type History, type ImageElement, type PieceElement, type ShapeElement, type Snapshot, type StickerElement, type TextElement, type TextRole, type VisionBoard,
} from '@/lib/vision-boards/model';
import {
  alignElements, boundsOf, copyStyle, distributeElements, duplicateElements, expandCanvas, expandSelection, groupElements, isGrouped, moveLayers, pasteElements, pasteStyle, removeElements, resizeCanvas, snapBox, unionBox, ungroupElements,
  type Align, type Expand, type Guide, type StyleClip,
} from '@/lib/vision-boards/editing';
import { decorShapes, type DecorShape } from '@/lib/vision-boards/decor';
import { collectPaths, defaultShadow, type Asset } from '@/lib/vision-boards/paint';
import { libraryItem, pieceSize, searchLibrary } from '@/lib/vision-boards/library';
import { sticker as stickerDef } from '@/lib/vision-boards/shapes';
import { addPage, duplicatePage, movePage, removePage, renamePage } from '@/lib/vision-boards/book';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { Sheet } from '@native/components/Screen';
import { MuseButton, mixColor } from '@native/components/MusePrimitives';
import { tap } from '@native/components/Controls';
import { useAtlas } from '@native/features/envision/atlas/store';
import { useBucketEntries } from '@native/features/envision/BucketList';
import { useTheme } from '@native/theme/ThemeProvider';
import { accentColor } from '@native/theme/accent';
import { fonts } from '@native/theme/tokens';
import { BoardBackground, ElementBody, shadowOf, shadowStyle, type Ctx } from '../BoardPreview';
import { Boards } from '../store';
import { currentProfile } from '@native/data/stores';
import { pickBoardPhotos } from './photos';
import { CropSheet } from './CropSheet';
import { AssetLibrary, markStickers, measureText, textPresets, type LibraryPick } from './Library';
import { Inspector, type InspectorActions } from './Inspector';
import { Small, TextAction } from './kit';

/**
 * components/envision/vision/BoardEditor.tsx, the collage studio, on iPhone and iPad. Edits apply to a local copy with
 * undo and redo; it autosaves shortly after each change through the web's revision-checked persistence, and keeps a
 * recovery copy on this device until the save is confirmed. Touch: tap to select, drag to move, pinch to resize and
 * turn, the corner handle resizes, the round handle turns, touch and hold adds a piece to the selection.
 */
type View2 = { scale: number; x: number; y: number };
type Patch = { id: string; patch: Partial<BoardElement> };
type Panel = '' | 'text' | 'library' | 'layers' | 'pages' | 'style' | 'board';
type Draft = { revision: number; at: string; elements: BoardElement[]; background: Background; size?: VisionBoard['size']; canvas?: VisionBoard['canvas']; format?: VisionBoard['format']; pages?: VisionBoard['pages']; cover?: VisionBoard['cover'] };
const draftKey = (id: string) => `muse.vision.draft.${id}`;
const uid = () => Boards.newId();
let styleClip: StyleClip | null = null;
/** Pieces copied from a board (the web keeps the same in-memory clip). Pieces with photos paste only into their own board. */
let elementClip: { boardId: string; elements: BoardElement[] } | null = null;

export function elementLabel(e: BoardElement): string {
  if (e.kind === 'image') return `Photo${e.image.name ? ` · ${e.image.name}` : ''}`;
  if (e.kind === 'text') return `${e.role === 'p' ? 'Paragraph' : e.role ? 'Heading' : 'Text'} “${e.text.trim().slice(0, 32) || '…'}”`;
  if (e.kind === 'shape') return `${e.role === 'backing' ? 'Backing · ' : ''}${decorShapes.find((s) => s.id === e.shape)?.label ?? 'Shape'}`;
  if (e.kind === 'piece') return libraryItem(e.piece)?.name ?? 'Library piece';
  return stickerDef(e.sticker)?.label ?? markStickers.find((m) => m.id === e.sticker)?.label ?? 'Sticker';
}
const rot = (x: number, y: number, deg: number) => { const r = (deg * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r); return { x: x * c - y * s, y: x * s + y * c }; };
const hit = (e: BoardElement, px: number, py: number) => { const l = rot(px - e.x, py - e.y, -e.rotation); return Math.abs(l.x) <= e.w / 2 && Math.abs(l.y) <= e.h / 2; };
const fitView = (c: { w: number; h: number }, W: number, H: number, m = 18): View2 => { const scale = Math.min((W - m * 2) / c.w, (H - m * 2) / c.h); return { scale, x: (W - c.w * scale) / 2, y: (H - c.h * scale) / 2 }; };

export function BoardEditor({ initial, onClose }: { initial: VisionBoard; onClose: (saved: VisionBoard) => void }) {
  const { theme } = useTheme(), c = theme.c, insets = useSafeAreaInsets();
  const book = isBook(initial) && !!initial.pages?.length;
  const [board, setBoard] = useState<VisionBoard>(() => (book ? { ...initial, elements: initial.pages![0]!.elements, background: initial.pages![0]!.background } : initial));
  const [history, setHistory] = useState<History>(emptyHistory), [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [save, setSave] = useState({ dirty: false, saving: false, error: '', conflict: false }), [panel, setPanel] = useState<Panel>(''), [announce, setAnnounce] = useState('');
  const [page, setPageState] = useState(0), [recovery, setRecovery] = useState<Draft | null>(null);
  const [guides, setGuides] = useState<Guide[]>([]), [cropOpen, setCropOpen] = useState(false), [uploading, setUploading] = useState(''), [, setClipTick] = useState(0);
  const boardRef = useRef(board); boardRef.current = board;
  const historyRef = useRef(history); historyRef.current = history;
  const selRef = useRef(selectedIds); selRef.current = selectedIds;
  const pageRef = useRef(page), rev = useRef(initial.revision), seq = useRef(0), saving = useRef(false), again = useRef(false), lastKey = useRef<{ key: string; at: number } | null>(null);
  const selected = useMemo(() => board.elements.filter((e) => selectedIds.includes(e.id)), [board.elements, selectedIds]);
  const box = canvasOf(board);

  // ---------- Viewport ----------
  const [size, setSize] = useState({ width: 0, height: 0 }), [view, setView] = useState<View2 | null>(null), autoFit = useRef(true);
  const viewRef = useRef(view); viewRef.current = view;
  const fit = useCallback(() => { if (!size.width) return; autoFit.current = true; setView(fitView(box, size.width, size.height)); }, [box.w, box.h, size]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (size.width && autoFit.current) fit(); }, [size, fit]);
  const moveView = (v: View2) => { autoFit.current = false; setView(v); };
  const zoomBy = (f: number) => view && moveView((() => { const cx = size.width / 2, cy = size.height / 2, scale = Math.min(4, Math.max(0.03, view.scale * f)), bx = (cx - view.x) / view.scale, by = (cy - view.y) / view.scale; return { scale, x: cx - bx * scale, y: cy - by * scale }; })());

  // ---------- Editing with history ----------
  const snapshot = (b: VisionBoard = boardRef.current): Snapshot => ({ elements: b.elements, background: b.background, size: b.size, canvas: b.canvas, ...(isBook(b) ? { pages: b.pages, page: pageRef.current, cover: b.cover } : {}) });
  const syncPage = (s: Snapshot): Snapshot => {
    const at = s.page ?? pageRef.current;
    if (!s.pages || at < 0 || !s.pages[at]) return s;
    const p = s.pages[at]!;
    return p.elements === s.elements && p.background === s.background ? s : { ...s, pages: s.pages.map((x, k) => (k === at ? { ...x, elements: s.elements, background: s.background } : x)) };
  };
  const setPage = (i: number) => { pageRef.current = i; setPageState(i); };
  const dirty = () => { seq.current++; setSave((s) => ({ ...s, dirty: true })); };
  const apply = useCallback((change: (s: Snapshot) => Snapshot, key?: string) => {
    const before = snapshot(), changed = change(before);
    if (changed === before) return;
    const next = syncPage(changed);
    if (next.page !== undefined && next.page !== pageRef.current) setPage(next.page);
    const now = Date.now(), merge = key && lastKey.current?.key === key && now - lastKey.current.at < 1500;
    lastKey.current = key ? { key, at: now } : null;
    if (!merge) setHistory((h) => record(h, before));
    const b = { ...boardRef.current, ...next } as VisionBoard;
    boardRef.current = b; setBoard(b); dirty();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const changeElements = (fn: (els: BoardElement[]) => BoardElement[], key?: string) => apply((s) => { const elements = fn(s.elements); return elements === s.elements ? s : { ...s, elements }; }, key);
  const onChangeMany = (patches: Patch[], key?: string) => { const by = new Map(patches.map((p) => [p.id, p.patch])); changeElements((els) => els.map((e) => (by.has(e.id) ? ({ ...e, ...by.get(e.id) } as BoardElement) : e)), key); };
  const restore = (s: Snapshot) => {
    const b = { ...boardRef.current, ...s, size: s.size ?? boardRef.current.size, canvas: s.size ? s.canvas : boardRef.current.canvas } as VisionBoard;
    if (s.page !== undefined && s.page !== pageRef.current) setPage(s.page);
    boardRef.current = b; setBoard(b); dirty(); lastKey.current = null;
    setSelectedIds((ids) => ids.filter((id) => s.elements.some((e) => e.id === id)));
  };
  const doUndo = () => { const r = undo(historyRef.current, snapshot()); if (r) { setHistory(r.history); restore(r.snapshot); setAnnounce('Undone'); } };
  const doRedo = () => { const r = redo(historyRef.current, snapshot()); if (r) { setHistory(r.history); restore(r.snapshot); setAnnounce('Redone'); } };

  // ---------- Book pages ----------
  const goToPage = (i: number) => {
    const b = boardRef.current; if (!isBook(b) || !b.pages?.length) return;
    const s = syncPage(snapshot(b)), pages = s.pages ?? b.pages, at = Math.max(0, Math.min(pages.length - 1, i)), src = pages[at]!;
    const nb = { ...b, pages, elements: src.elements, background: src.background };
    boardRef.current = nb; setBoard(nb); setPage(at); setSelectedIds([]); lastKey.current = null; autoFit.current = true; fit();
    setAnnounce(`Page ${at + 1} of ${pages.length}: ${src.title}`);
  };
  const pageOp = (fn: (pages: BookPage[]) => { pages: BookPage[]; at: number }, label: string) => {
    apply((s) => { if (!s.pages) return s; const r = fn(s.pages); if (r.pages === s.pages) return s; const p = r.pages[r.at]!; return { ...s, pages: r.pages, page: r.at, elements: p.elements, background: p.background }; });
    setSelectedIds([]); setAnnounce(label);
  };
  const pageActions = {
    add: (after: number) => (board.pages?.length ?? 0) >= MAX_PAGES ? setAnnounce(`A book holds up to ${MAX_PAGES} pages.`) : pageOp((ps) => ({ pages: addPage(ps, after, uid()), at: Math.min(after + 1, ps.length) }), 'Page added'),
    duplicate: (i: number) => pageOp((ps) => ({ pages: duplicatePage(ps, i, uid(), uid), at: i + 1 }), 'Page duplicated'),
    remove: (i: number) => pageOp((ps) => { const next = removePage(ps, i); return { pages: next, at: Math.min(Math.max(0, pageRef.current > i ? pageRef.current - 1 : pageRef.current), next.length - 1) }; }, 'Page deleted. Undo brings it back.'),
    move: (from: number, to: number) => pageOp((ps) => { const id = ps[Math.max(0, pageRef.current)]?.id, next = movePage(ps, from, to); return { pages: next, at: Math.max(0, next.findIndex((p) => p.id === id)) }; }, `Page moved to position ${to + 1}`),
    rename: (i: number, title: string) => apply((s) => (s.pages ? { ...s, pages: renamePage(s.pages, i, title) } : s), `rename:${i}`),
  };

  // ---------- Saving (autosave, recovery copy, conflicts) ----------
  const fullBoard = (): VisionBoard => { const b = boardRef.current, s = syncPage(snapshot(b)); return { ...b, ...(s.pages ? { pages: s.pages } : {}), revision: rev.current }; };
  const writeDraft = useCallback(() => { const b = fullBoard(); void AsyncStorage.setItem(draftKey(b.id), JSON.stringify({ revision: rev.current, at: new Date().toISOString(), elements: b.elements, background: b.background, size: b.size, canvas: b.canvas, ...(isBook(b) ? { format: b.format, pages: b.pages, cover: b.cover } : {}) } satisfies Draft)).catch(() => undefined); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const clearDraft = useCallback(() => void AsyncStorage.removeItem(draftKey(boardRef.current.id)).catch(() => undefined), []);
  const flush = useCallback(async (): Promise<boolean> => {
    if (saving.current) { again.current = true; return false; }
    saving.current = true; setSave((s) => ({ ...s, saving: true }));
    const at = seq.current; let ok = false;
    try {
      const saved = await Boards.persist(fullBoard()); rev.current = saved.revision;
      const clean = seq.current === at; if (clean) clearDraft();
      setSave({ dirty: !clean, saving: false, error: '', conflict: false }); ok = clean;
    } catch (e) {
      const message = e instanceof Error ? e.message : 'This board didn’t save. Your changes are kept on this device; try again.';
      setSave((s) => ({ ...s, saving: false, error: message, conflict: message.includes('another device') }));
    } finally { saving.current = false; if (again.current) { again.current = false; void flush(); } }
    return ok;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!save.dirty || save.conflict) return; const t = setTimeout(() => { writeDraft(); void flush(); }, 1200); return () => clearTimeout(t); }, [board, save.dirty, save.conflict, flush, writeDraft]);
  useEffect(() => { void AsyncStorage.getItem(draftKey(initial.id)).then((v) => { if (!v) return; try { const d = JSON.parse(v) as Draft; if (d.revision === initial.revision && Array.isArray(d.elements)) setRecovery(d); else clearDraft(); } catch { clearDraft(); } }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  async function leave() {
    if (save.dirty || save.saving) { writeDraft(); const ok = await flush(); if (!ok && boardRef.current) { Alert.alert('Not saved yet', 'Your changes are kept on this device and will be offered next time you open this board.', [{ text: 'Stay', style: 'cancel' }, { text: 'Leave', style: 'destructive', onPress: () => onClose(fullBoard()) }]); return; } }
    onClose(fullBoard());
  }
  async function keepMine() { const latest = (await Boards.latest(initial.id)); if (latest) { rev.current = latest.revision; setSave((s) => ({ ...s, conflict: false, error: '' })); void flush(); } }
  async function reloadLatest() {
    const latest = await Boards.latest(initial.id); if (!latest) return;
    rev.current = latest.revision; const b = isBook(latest) && latest.pages?.length ? { ...latest, elements: latest.pages[0]!.elements, background: latest.pages[0]!.background } : latest;
    boardRef.current = b; setBoard(b); setPage(0); setHistory(emptyHistory()); setSelectedIds([]); clearDraft(); setSave({ dirty: false, saving: false, error: '', conflict: false });
  }

  // ---------- Adding ----------
  const place = (w: number, h: number) => {
    const b = boardRef.current, v = viewRef.current, base = nextPlacement(b, b.elements.length), cc = canvasOf(b);
    if (!v || !size.width) return { ...base, w, h };
    const cx = (size.width / 2 - v.x) / v.scale, cy = (size.height / 2 - v.y) / v.scale, inside = cx > 0 && cy > 0 && cx < cc.w && cy < cc.h;
    return inside ? { x: Math.round(cx + (base.x - cc.w / 2) * 0.55), y: Math.round(cy + (base.y - cc.h / 2) * 0.55), rotation: base.rotation, w, h } : { ...base, w, h };
  };
  const add = (e: BoardElement, label: string) => {
    if (boardRef.current.elements.length + 1 > MAX_ELEMENTS) { setAnnounce(`A board holds up to ${MAX_ELEMENTS} pieces.`); return; }
    changeElements((els) => [...els, e]); setSelectedIds([e.id]); setAnnounce(`${label} added`);
  };
  function addText(role: TextRole | 'plain') {
    const preset = textPresets.find((t) => t.role === role) ?? textPresets[textPresets.length - 1]!, made = preset.make(canvasOf(boardRef.current).w);
    const base = { id: uid(), kind: 'text', ...place(made.w ?? 640, 100), rotation: 0, text: '', font: 'editorial', size: 84, color: '#2a2135', align: 'center', ...made } as TextElement;
    add({ ...base, h: measureText(base) }, preset.label); setPanel('style');
  }
  function addSticker(id: string) {
    const def = stickerDef(id), [bw, bh] = def?.box ?? [24, 24], s = 180, w = bw >= bh ? s : Math.round((s * bw) / bh), h = bw >= bh ? Math.round((s * bh) / bw) : s;
    const color = accentColor(theme, id === 'tape' ? 'secondary' : 'primary') as `#${string}`;
    const e: StickerElement = { id: uid(), kind: 'sticker', ...place(w, h), sticker: id, color };
    add(e, elementLabel(e));
  }
  function addShape(shape: DecorShape) {
    const cc = canvasOf(boardRef.current), unit = Math.round(Math.min(cc.w, cc.h) * 0.24), def = decorShapes.find((s) => s.id === shape)!;
    const wide = ['banner', 'ticket', 'label', 'tag', 'torn', 'wavy'].includes(shape), w = def.ratio === 1 ? unit : Math.round(unit * (wide ? 1.7 : 1.3)), h = def.ratio === 1 ? unit : Math.round(unit * (wide ? 0.62 : 1));
    const fill = shape === 'torn' ? '#fffaf0' : shape === 'bubble' ? '#ffffff' : '#ffd6e0';
    add({ id: uid(), kind: 'shape', ...place(w, h), rotation: 0, shape, fill: { kind: 'solid', color: fill }, shadowStyle: { ...defaultShadow, blur: 18, y: 6, opacity: 0.22 }, ...(shape === 'rounded' ? { radius: Math.round(Math.min(w, h) * 0.12) } : {}) } as ShapeElement, def.label);
  }
  function onLibrary(p: LibraryPick) {
    if (p.kind === 'shape') addShape(p.shape);
    else if (p.kind === 'sticker') addSticker(p.id);
    else if (p.kind === 'fill') {
      const paint = { kind: 'pattern' as const, pattern: { source: 'builtin' as const, id: p.item.id }, scale: 1, rotation: 0, x: 0, y: 0 };
      const shapes = selected.filter((e) => e.kind === 'shape');
      if (shapes.length) { onChangeMany(shapes.map((e) => ({ id: e.id, patch: { fill: paint } as Partial<ShapeElement> }))); setAnnounce(`${p.item.name} fill applied`); }
      else { const cc = canvasOf(boardRef.current), w = Math.round(cc.w * 0.34), h = Math.round(w * 0.75); add({ id: uid(), kind: 'shape', ...place(w, h), rotation: 0, shape: 'rect', fill: paint, role: 'paper', shadowStyle: { ...defaultShadow, blur: 14, y: 5, opacity: 0.2 } } as ShapeElement, `${p.item.name} paper`); }
    } else {
      const { w, h } = pieceSize(p.item, canvasOf(boardRef.current)), pl = place(w, h);
      add({ id: uid(), kind: 'piece', ...pl, rotation: p.item.kind === 'washi' ? (pl.rotation > 0 ? -8 : 8) : pl.rotation, piece: p.item.id, ...(p.item.kind === 'sticker' ? { shadowStyle: { ...defaultShadow, blur: 10, y: 4, opacity: 0.25 } } : {}) } as PieceElement, p.item.name);
    }
    setPanel('');
  }

  // ---------- Photos ----------
  /** Photos from the library, stored the way the web stores them; each lands where the board is in view. */
  async function addPhotos() {
    if (uploading) return;
    setUploading('Choosing photos…');
    try {
      const r = await pickBoardPhotos(currentProfile().id, board.id);
      for (const asset of r.assets) {
        const { w, h } = fitImage(boardRef.current, asset);
        add({ id: uid(), kind: 'image', ...place(w, h), image: asset, crop: { shape: 'rect', zoom: 1, x: 0, y: 0 }, ...(asset.alpha ? {} : { border: { color: '#ffffff', width: 10 }, shadow: true }) } as ImageElement, 'Photo');
      }
      if (r.errors.length) Alert.alert('Some photos didn’t upload', r.errors.join('\n'));
    } catch (e) { Alert.alert('Photos', e instanceof Error ? e.message : 'That photo couldn’t be added.'); }
    finally { setUploading(''); }
  }
  /** One photo for a frame or backing flow (web requestUpload). */
  async function pickOne(then: (a: Asset) => void) {
    if (uploading) return; setUploading('Choosing a photo…');
    try { const r = await pickBoardPhotos(currentProfile().id, board.id, false); if (r.assets[0]) then(r.assets[0]); else if (r.errors.length) Alert.alert('Photo', r.errors[0]); }
    catch (e) { Alert.alert('Photos', e instanceof Error ? e.message : 'That photo couldn’t be added.'); }
    finally { setUploading(''); }
  }
  function makeSticker() {
    const e = selected[0]; if (e?.kind !== 'image') return;
    changeElements((els) => els.map((x) => (x.id === e.id ? { ...e, border: undefined, outline: e.outline ?? { color: '#ffffff', width: Math.max(6, Math.round(Math.min(e.w, e.h) * 0.045)) }, finish: e.finish ?? { kind: 'glossy', intensity: 0.55 }, shadow: true, shadowStyle: e.shadowStyle ?? { ...defaultShadow, blur: 14, y: 6, opacity: 0.28 } } as ImageElement : x)));
    setAnnounce('Made into a sticker');
  }
  /** "Add a photo inside" a frame: fitted to the frame's window, tucked just behind it, turned and grouped with it. */
  function photoIntoFrame() {
    const f = selected[0]; if (f?.kind !== 'piece') return;
    if (boardRef.current.elements.length >= MAX_ELEMENTS) { setAnnounce(`A board holds up to ${MAX_ELEMENTS} pieces.`); return; }
    const [wx, wy, ww, wh] = libraryItem(f.piece)?.window ?? [0.1, 0.1, 0.8, 0.8];
    const ox = (wx + ww / 2 - 0.5) * f.w, oy = (wy + wh / 2 - 0.5) * f.h, a = (f.rotation * Math.PI) / 180;
    void pickOne((asset) => {
      const gid = f.groupId ?? uid(), w = Math.round(ww * f.w * 1.01), h = Math.round(wh * f.h * 1.01);
      const photo: ImageElement = { id: uid(), kind: 'image', image: asset, crop: { shape: 'rect', zoom: 1, x: 0, y: 0 }, x: Math.round(f.x + ox * Math.cos(a) - oy * Math.sin(a)), y: Math.round(f.y + ox * Math.sin(a) + oy * Math.cos(a)), w, h, rotation: f.rotation, groupId: gid };
      changeElements((els) => { const at = els.findIndex((x) => x.id === f.id); const withGroup = els.map((x) => (x.id === f.id ? { ...x, groupId: gid } : x)); return at < 0 ? els : [...withGroup.slice(0, at), photo, ...withGroup.slice(at)]; });
      setSelectedIds([photo.id]); setAnnounce('Photo added inside the frame (grouped with it)');
    });
  }
  /** A patterned scrapbook backing behind a photo: a little larger, a little turned, grouped with the photo. */
  function addBacking() {
    const e = selected[0]; if (e?.kind !== 'image') return;
    if (boardRef.current.elements.length >= MAX_ELEMENTS) { setAnnounce(`A board holds up to ${MAX_ELEMENTS} pieces.`); return; }
    const first = searchLibrary('pattern', 'gingham')[0] ?? searchLibrary('pattern')[0], pad = Math.round(Math.min(e.w, e.h) * 0.07), gid = e.groupId ?? uid();
    const shape: DecorShape = e.crop.shape === 'circle' ? 'scallop-circle' : e.crop.shape === 'heart' ? 'heart' : e.crop.shape === 'arch' ? 'arch' : 'rect';
    const backing: ShapeElement = { id: uid(), kind: 'shape', x: e.x, y: e.y, w: e.w + pad * 2, h: e.h + pad * 2, rotation: e.rotation + (e.rotation >= 0 ? -3 : 3), shape, role: 'backing', groupId: gid,
      fill: first ? { kind: 'pattern', pattern: { source: 'builtin', id: first.id }, scale: 0.6, rotation: 0, x: 0, y: 0, base: '#ffffff' } : { kind: 'solid', color: '#ffd6e0' }, shadowStyle: { ...defaultShadow, blur: 16, y: 6, opacity: 0.25 } } as ShapeElement;
    const at = boardRef.current.elements.findIndex((x) => x.id === e.id);
    changeElements((els) => { const withGroup = els.map((x) => (x.id === e.id ? { ...x, groupId: gid } : x)); return [...withGroup.slice(0, at), backing, ...withGroup.slice(at)]; });
    setSelectedIds([backing.id]); setAnnounce('Backing added behind the photo (grouped with it). Pick a pattern for it here.');
  }
  const copy = () => { if (!selectedIds.length) return; elementClip = { boardId: board.id, elements: JSON.parse(JSON.stringify(selected)) }; setClipTick((n) => n + 1); setAnnounce(selectedIds.length > 1 ? `${selectedIds.length} pieces copied` : 'Copied'); };
  const paste = () => {
    if (!elementClip) return;
    const same = elementClip.boardId === board.id, usable = same ? elementClip.elements : elementClip.elements.filter((e) => collectPaths(e).size === 0);
    if (!usable.length) { setAnnounce('Pieces with your photos paste only into the board they came from.'); return; }
    const v = viewRef.current, at = !same && v ? { x: (size.width / 2 - v.x) / v.scale, y: (size.height / 2 - v.y) / v.scale } : undefined;
    const r = pasteElements(boardRef.current.elements, usable, uid, at);
    if (!r.ids.length) { setAnnounce(`A board holds up to ${MAX_ELEMENTS} pieces.`); return; }
    changeElements(() => r.elements); setSelectedIds(r.ids);
    setAnnounce(usable.length < elementClip.elements.length ? 'Pasted (pieces with photos from another board were left out)' : 'Pasted');
  };

  // ---------- Selection actions ----------
  const ids = selectedIds;
  const unitCount = useMemo(() => { const g = new Set<string>(); let n = 0; for (const e of selected) { if (e.groupId) { if (!g.has(e.groupId)) { g.add(e.groupId); n++; } } else n++; } return n; }, [selected]);
  const grouped = isGrouped(board.elements, ids);
  const shiftPages = (pages: BookPage[] | undefined, at: number, elements: BoardElement[], shift: { x: number; y: number }) => pages?.map((p, k) => (k === at ? { ...p, elements } : shift.x || shift.y ? { ...p, elements: p.elements.map((e) => ({ ...e, x: e.x + shift.x, y: e.y + shift.y })) } : p));
  const applyCanvas = (r: ReturnType<typeof expandCanvas>, label: string) => { apply((s) => ({ ...s, size: r.size, canvas: r.canvas, elements: r.elements, ...(s.pages ? { pages: shiftPages(s.pages, pageRef.current, r.elements, r.shift) } : {}) })); autoFit.current = true; setAnnounce(`${label}: the board is now ${r.canvas.w} by ${r.canvas.h}`); };
  const actions: InspectorActions = {
    align: (how: Align) => changeElements((els) => alignElements(els, ids, how, canvasOf(boardRef.current))),
    distribute: (axis) => changeElements((els) => distributeElements(els, ids, axis)),
    layer: (move) => { if (ids.length) changeElements((els) => moveLayers(els, ids, move)); },
    group: () => { if (unitCount < 2) return; changeElements((els) => groupElements(els, ids, uid())); setAnnounce('Grouped'); },
    ungroup: () => { changeElements((els) => ungroupElements(els, ids)); setAnnounce('Ungrouped'); },
    lock: () => { const on = !selected.every((e) => e.locked); changeElements((els) => els.map((e) => (ids.includes(e.id) ? { ...e, locked: on || undefined } : e))); },
    duplicate: () => { if (!ids.length) return; const r = duplicateElements(boardRef.current.elements, ids, uid); if (!r.ids.length) { setAnnounce(`A board holds up to ${MAX_ELEMENTS} pieces.`); return; } changeElements(() => r.elements); setSelectedIds(r.ids); setAnnounce('Duplicated'); },
    remove: () => { if (!ids.length) return; const label = ids.length > 1 ? `${ids.length} pieces` : elementLabel(selected[0]!); changeElements((els) => removeElements(els, ids)); setSelectedIds([]); setPanel(''); setAnnounce(`${label} removed. Undo brings it back.`); },
    copyStyle: () => { if (selected[0]) { styleClip = copyStyle(selected[0]); setAnnounce('Style copied'); } },
    pasteStyle: () => { const clip = styleClip; if (!clip || !ids.length) return; changeElements((els) => els.map((e) => { if (!ids.includes(e.id)) return e; const n = pasteStyle(e, clip); return n.kind === 'text' ? { ...n, h: measureText(n) } : n; })); setAnnounce('Style pasted'); },
    canPasteStyle: !!styleClip,
    copy, paste, canPaste: !!elementClip,
    crop: () => { if (selected[0]?.kind === 'image') { setPanel(''); setCropOpen(true); } }, makeSticker, addBacking, photoIntoFrame: () => { setPanel(''); photoIntoFrame(); },
    expand: (by: Expand) => applyCanvas(expandCanvas(boardRef.current, by), 'Space added'),
    resize: (w, h, anchor) => applyCanvas(resizeCanvas(boardRef.current, w, h, anchor), 'Resized'),
    preset: (s: keyof typeof boardSizes) => { const p = boardSizes[s], r = resizeCanvas(boardRef.current, p.w, p.h, { x: 0.5, y: 0.5 }); apply((x) => ({ ...x, size: s, canvas: undefined, elements: r.elements, ...(x.pages ? { pages: shiftPages(x.pages, pageRef.current, r.elements, r.shift) } : {}) })); autoFit.current = true; setAnnounce(`The board is now ${p.label}`); },
    background: (bg: Background) => apply((s) => ({ ...s, background: bg }), 'background'),
    isBook: book, pageLabel: `This page (“${board.pages?.[page]?.title ?? ''}”)`,
  };
  const patch = (fn: (e: BoardElement) => Partial<BoardElement> | null, key?: string, scope: 'kind' | 'all' = 'kind') => {
    const kind = selected[0]?.kind; if (!kind) return;
    const patches = selected.filter((e) => scope === 'all' || e.kind === kind).map((e) => ({ id: e.id, patch: fn(e) })).filter((p): p is Patch => !!p.patch);
    onChangeMany(patches, key ? `${key}:${ids.join()}` : undefined);
  };
  useEffect(() => { autoFit.current = true; }, [box.w, box.h]);
  const atlas = useAtlas(), bucket = useBucketEntries();
  const live = (l: ElementLink) => (l.kind === 'aspiration' ? (() => { const a = atlas.aspirations.find((x) => x.id === l.id); return a && { label: a.title }; })() : l.kind === 'bucket' ? (() => { const d = bucket.entries.find((x) => x.id === l.id); return d && { label: d.title }; })() : undefined);
  const linkOptions = [...atlas.aspirations.filter((a) => a.status !== 'archived').map((a) => ({ id: `aspiration:${a.id}`, label: `🌱 ${a.title}` })), ...bucket.entries.filter((d) => !d.archivedAt).map((d) => ({ id: `bucket:${d.id}`, label: `🗺️ ${d.title}` }))];

  // ---------- Touch on the canvas ----------
  const origin = useRef({ x: 0, y: 0 }), stageRef = useRef<React.ComponentRef<typeof View>>(null);
  type G = { mode: 'none' | 'move' | 'resize' | 'rotate' | 'pan' | 'pinch'; key: string; moved: boolean; start: { x: number; y: number }; base: BoardElement[]; view: View2; target: string | null; d0: number; a0: number; mid: { x: number; y: number }; hold?: ReturnType<typeof setTimeout> };
  const g = useRef<G>({ mode: 'none', key: '', moved: false, start: { x: 0, y: 0 }, base: [], view: { scale: 1, x: 0, y: 0 }, target: null, d0: 1, a0: 0, mid: { x: 0, y: 0 } });
  const lastTap = useRef<{ id: string; at: number } | null>(null), gestures = useRef(0);
  const toBoard = (px: number, py: number) => { const v = viewRef.current!; return { x: (px - origin.current.x - v.x) / v.scale, y: (py - origin.current.y - v.y) / v.scale }; };
  const two = (e: GestureResponderEvent) => { const t = e.nativeEvent.touches; if (t.length < 2) return null; const [a, b] = [t[0]!, t[1]!]; return { d: Math.hypot(b.pageX - a.pageX, b.pageY - a.pageY), a: (Math.atan2(b.pageY - a.pageY, b.pageX - a.pageX) * 180) / Math.PI, mid: { x: (a.pageX + b.pageX) / 2, y: (a.pageY + b.pageY) / 2 } }; };
  const startPinch = (e: GestureResponderEvent) => {
    const p = two(e); if (!p) return; const s = g.current;
    if (s.hold) clearTimeout(s.hold);
    const els = boardRef.current.elements.filter((x) => selRef.current.includes(x.id) && !x.locked);
    Object.assign(s, { mode: 'pinch', moved: true, d0: p.d, a0: p.a, mid: p.mid, base: els, view: viewRef.current!, key: `g${++gestures.current}` });
  };
  const responder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true, onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => {
      const s = g.current, v = viewRef.current; if (!v) return;
      // Every child ignores touches, so the location is the stage's own: this keeps the origin right even mid-animation.
      origin.current = { x: e.nativeEvent.pageX - e.nativeEvent.locationX, y: e.nativeEvent.pageY - e.nativeEvent.locationY };
      s.key = `g${++gestures.current}`; s.moved = false; s.start = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY }; s.view = v; s.target = null;
      if (e.nativeEvent.touches.length > 1) { startPinch(e); return; }
      const p = toBoard(e.nativeEvent.pageX, e.nativeEvent.pageY), els = boardRef.current.elements, sel = els.filter((x) => selRef.current.includes(x.id));
      const one = sel.length === 1 && !sel[0]!.locked ? sel[0]! : null;
      if (one) {
        const corner = rot(one.w / 2, one.h / 2, one.rotation), knob = rot(0, -one.h / 2 - 30 / v.scale, one.rotation);
        const near = (q: { x: number; y: number }) => Math.hypot((one.x + q.x - p.x) * v.scale, (one.y + q.y - p.y) * v.scale) < 26;
        if (near(corner)) { Object.assign(s, { mode: 'resize', base: [one] }); return; }
        if (near(knob)) { Object.assign(s, { mode: 'rotate', base: [one] }); return; }
      }
      const top = [...els].reverse().find((x) => hit(x, p.x, p.y));
      if (top) {
        s.target = top.id;
        if (!selRef.current.includes(top.id)) setSelectedIds(expandSelection(els, [top.id]));
        const now = expandSelection(els, selRef.current.includes(top.id) ? selRef.current : [top.id]);
        Object.assign(s, { mode: 'move', base: els.filter((x) => now.includes(x.id) && !x.locked) });
        // Touch and hold: add this piece to (or take it out of) the selection.
        s.hold = setTimeout(() => { if (!s.moved && s.target) { const cur = selRef.current, picked = expandSelection(boardRef.current.elements, [s.target]), allIn = picked.every((id) => cur.includes(id)); tap(); setSelectedIds(allIn ? cur.filter((id) => !picked.includes(id)) : [...new Set([...cur, ...picked])]); s.mode = 'none'; } }, 450);
      } else Object.assign(s, { mode: 'pan', base: [] });
    },
    onPanResponderMove: (e, gs) => {
      const s = g.current, v0 = s.view;
      if (e.nativeEvent.touches.length > 1 && s.mode !== 'pinch') startPinch(e);
      if (Math.abs(gs.dx) + Math.abs(gs.dy) > 4) { s.moved = true; if (s.hold) clearTimeout(s.hold); }
      if (!s.moved && s.mode !== 'pinch') return;
      if (s.mode === 'pan') { moveView({ ...v0, x: v0.x + gs.dx, y: v0.y + gs.dy }); return; }
      if (s.mode === 'move' && s.base.length) {
        let dx = gs.dx / v0.scale, dy = gs.dy / v0.scale;
        // Snapping (editing.ts snapBox): to the board's edges and centre and to other pieces, 6 screen pixels at any zoom.
        const ids0 = new Set(s.base.map((b) => b.id)), moving = unionBox(s.base.map((b) => boundsOf({ ...b, x: b.x + dx, y: b.y + dy })));
        if (moving) { const snap = snapBox(moving, boardRef.current.elements.filter((x) => !ids0.has(x.id)).map(boundsOf), canvasOf(boardRef.current), 6 / v0.scale); dx += snap.dx; dy += snap.dy; setGuides(snap.guides); }
        onChangeMany(s.base.map((b) => ({ id: b.id, patch: { x: Math.round(b.x + dx), y: Math.round(b.y + dy) } })), s.key); return;
      }
      const p = toBoard(e.nativeEvent.pageX, e.nativeEvent.pageY);
      if (s.mode === 'resize') {
        const b = s.base[0]!, l = rot(p.x - b.x, p.y - b.y, -b.rotation);
        if (b.kind === 'shape') { onChangeMany([{ id: b.id, patch: { w: Math.max(20, Math.round(Math.abs(l.x) * 2)), h: Math.max(20, Math.round(Math.abs(l.y) * 2)) } }], s.key); return; }
        const f = Math.max(0.05, Math.hypot(l.x, l.y) / Math.hypot(b.w / 2, b.h / 2));
        if (b.kind === 'text') { const t = { ...b, w: Math.max(40, Math.round(b.w * f)), size: Math.max(8, Math.min(400, Math.round(b.size * f))) }; onChangeMany([{ id: b.id, patch: { w: t.w, size: t.size, h: measureText(t) } as Partial<TextElement> }], s.key); }
        else onChangeMany([{ id: b.id, patch: { w: Math.max(12, Math.round(b.w * f)), h: Math.max(12, Math.round(b.h * f)) } }], s.key);
        return;
      }
      if (s.mode === 'rotate') {
        const b = s.base[0]!; let a = (Math.atan2(p.y - b.y, p.x - b.x) * 180) / Math.PI + 90; a = ((a + 540) % 360) - 180;
        const snap = Math.round(a / 45) * 45; if (Math.abs(a - snap) < 3) a = snap;
        onChangeMany([{ id: b.id, patch: { rotation: Math.round(a * 10) / 10 } }], s.key); return;
      }
      if (s.mode === 'pinch') {
        const q = two(e); if (!q) return; const f = q.d / Math.max(1, s.d0), da = q.a - s.a0;
        if (s.base.length) {
          const cx = s.base.reduce((n, b) => n + b.x, 0) / s.base.length, cy = s.base.reduce((n, b) => n + b.y, 0) / s.base.length;
          onChangeMany(s.base.map((b) => { const o = rot((b.x - cx) * f, (b.y - cy) * f, da), w = Math.max(12, Math.round(b.w * f)), base = { x: Math.round(cx + o.x), y: Math.round(cy + o.y), w, rotation: Math.round((b.rotation + da) * 10) / 10 };
            if (b.kind === 'text') { const t = { ...b, ...base, size: Math.max(8, Math.min(400, Math.round(b.size * f))) }; return { id: b.id, patch: { ...base, size: t.size, h: measureText(t) } as Partial<TextElement> }; }
            return { id: b.id, patch: { ...base, h: Math.max(12, Math.round(b.h * f)) } }; }), s.key);
        } else {
          const scale = Math.min(4, Math.max(0.03, v0.scale * f)), bx = (s.mid.x - origin.current.x - v0.x) / v0.scale, by = (s.mid.y - origin.current.y - v0.y) / v0.scale;
          moveView({ scale, x: q.mid.x - origin.current.x - bx * scale, y: q.mid.y - origin.current.y - by * scale });
        }
      }
    },
    onPanResponderRelease: () => {
      const s = g.current; if (s.hold) clearTimeout(s.hold); setGuides([]);
      if (!s.moved && s.mode === 'pan') setSelectedIds([]);
      if (!s.moved && s.mode === 'move' && s.target) {
        const now = Date.now(), t = boardRef.current.elements.find((x) => x.id === s.target);
        // Tapping a piece in a group picks the group; a second tap picks just that piece. Double-tap opens its style.
        if (lastTap.current?.id === s.target && now - lastTap.current.at < 320) { setSelectedIds([s.target]); setPanel('style'); lastTap.current = null; }
        else { if (t?.groupId && selRef.current.length > 1 && selRef.current.includes(s.target) && lastTap.current?.id === s.target) setSelectedIds([s.target]); lastTap.current = { id: s.target, at: now }; }
      }
      s.mode = 'none';
    },
  }), []); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- Layout ----------
  const k = view?.scale ?? 1, ctx: Ctx = { k, quality: 'auto' };
  const period = periodLabel(board.period, board.periodStart);
  const one = selected.length === 1 && !selected[0]!.locked ? selected[0]! : null;
  const tool = (label: string, icon: string | null, onPress: () => void, on?: boolean, disabled?: boolean, a11y?: string) => <MuseButton key={a11y ?? label} height={36} selected={on} disabled={disabled} accessibilityLabel={a11y ?? label} onPress={() => { tap(); onPress(); }} style={{ paddingHorizontal: label ? 12 : 0, width: label ? undefined : 36 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>{icon ? <Icon name={icon} size={14} color={c.text} /> : null}{label ? <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13, color: c.text }}>{label}</Text> : null}</View>
  </MuseButton>;
  const sheetTitle = panel === 'text' ? 'Add writing' : panel === 'library' ? 'Library' : panel === 'layers' ? 'Layers' : panel === 'pages' ? 'Pages' : panel === 'style' ? (selected.length > 1 ? `${selected.length} pieces` : selected[0] ? elementLabel(selected[0]) : 'Style') : 'Board';
  return <Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={() => void leave()}>
    <View style={{ flex: 1, backgroundColor: c.background, paddingTop: insets.top }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 8 }}>
        <MuseButton height={34} onPress={() => void leave()} style={{ paddingHorizontal: 10 }} accessibilityLabel="Back to Visions"><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13, color: c.text }}>‹ Visions</Text></MuseButton>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text numberOfLines={1} style={{ fontFamily: fonts.display, fontSize: 18, lineHeight: 22, color: c.text }}>{board.title}</Text>
          <Text numberOfLines={1} style={{ fontSize: 11.5, color: c.muted }}>{[board.theme, period].filter(Boolean).join(' · ') || 'No period'}</Text>
        </View>
        <Text accessibilityLiveRegion="polite" style={{ fontSize: 11.5, color: save.error ? c.urgency : c.muted }}>{save.error ? 'Not saved yet' : save.saving ? 'Saving…' : save.dirty ? 'Unsaved' : 'Saved'}</Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 6, paddingHorizontal: 12, paddingBottom: 8 }}>
        <MuseButton key="photos" primary height={36} disabled={!!uploading} accessibilityLabel="Add photos" onPress={() => { tap(); void addPhotos(); }} style={{ paddingHorizontal: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Icon name="plus" size={14} color={c.onAccent} /><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13, color: c.onAccent }}>{uploading ? 'Adding…' : 'Photos'}</Text></View>
        </MuseButton>
        {tool('Text', null, () => setPanel('text'), panel === 'text', false, 'Add writing')}
        {tool('Library', 'sparkle', () => setPanel('library'), panel === 'library')}
        {elementClip ? tool('Paste', null, paste, false, false, 'Paste copied pieces') : null}
        {book ? tool(`Page ${page + 1}/${board.pages!.length}`, 'bookmark', () => setPanel('pages'), panel === 'pages', false, 'Pages') : null}
        {selected.length ? tool('Style', 'edit', () => setPanel('style'), panel === 'style') : null}
        {tool('Board', null, () => { setSelectedIds([]); setPanel('board'); }, panel === 'board')}
        {tool('', 'undo', doUndo, false, !history.past.length, 'Undo')}
        <View style={{ transform: [{ scaleX: -1 }] }}>{tool('', 'undo', doRedo, false, !history.future.length, 'Redo')}</View>
        {tool('Layers', null, () => setPanel('layers'), panel === 'layers')}
        {tool('', 'minus', () => zoomBy(1 / 1.25), false, false, 'Zoom out')}
        {tool(view ? `${Math.round(view.scale * 100)}%` : 'Fit', null, fit, false, false, 'Fit the board to the screen')}
        {tool('', 'plus', () => zoomBy(1.25), false, false, 'Zoom in')}
      </ScrollView>
      {recovery ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingBottom: 6 }}>
        <Small>Unsaved changes from {new Date(recovery.at).toLocaleString()} are on this device.</Small>
        <TextAction label="Restore them" onPress={() => { apply((s) => ({ ...s, elements: recovery.elements, background: recovery.background, ...(recovery.pages ? { pages: recovery.pages } : {}), ...(recovery.size ? { size: recovery.size, canvas: recovery.size === 'custom' ? recovery.canvas : undefined } : {}) })); setRecovery(null); }} />
        <TextAction label="Discard" onPress={() => { clearDraft(); setRecovery(null); }} />
      </View> : null}
      {save.error ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingBottom: 6 }}>
        <Text accessibilityRole="alert" style={{ fontSize: 13, color: c.urgency }}>{save.error}</Text>
        {save.conflict ? <><TextAction label="Load the latest" onPress={() => void reloadLatest()} /><TextAction label="Keep my version" onPress={() => void keepMine()} /></> : <TextAction label="Try again" onPress={() => void flush()} />}
      </View> : null}

      <View ref={stageRef} style={{ flex: 1, overflow: 'hidden', backgroundColor: mixColor(c.text, 0.06, c.background) }} accessibilityLabel={`${board.title}: ${board.elements.length} pieces on a ${box.w} by ${box.h} board. ${selected.length ? `Selected: ${selected.length > 1 ? `${selected.length} pieces` : elementLabel(selected[0]!)}.` : 'Nothing selected.'}`}
        onLayout={(e) => { const { width, height } = e.nativeEvent.layout; setSize({ width: Math.round(width), height: Math.round(height) }); stageRef.current?.measureInWindow((x, y) => { origin.current = { x, y }; }); }} {...responder.panHandlers}>
        {view ? <View pointerEvents="none" style={{ position: 'absolute', left: view.x, top: view.y, width: box.w * k, height: box.h * k }}>
          <View style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, shadowColor: '#1b1027', shadowOpacity: 0.18, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, backgroundColor: '#fff' }}>
            <BoardBackground bg={board.background} w={box.w} h={box.h} quality="auto" />
          </View>
          {board.elements.map((e) => <View key={e.id} style={[{ position: 'absolute', left: (e.x - e.w / 2) * k, top: (e.y - e.h / 2) * k, width: e.w * k, height: e.h * k, opacity: e.opacity ?? 1, transform: [{ rotate: `${e.rotation}deg` }] }, shadowStyle(shadowOf(e), k)]}>
            <ElementBody e={e} ctx={ctx} />
          </View>)}
          {selected.map((e) => <View key={`sel-${e.id}`} style={{ position: 'absolute', left: (e.x - e.w / 2) * k - 2, top: (e.y - e.h / 2) * k - 2, width: e.w * k + 4, height: e.h * k + 4, transform: [{ rotate: `${e.rotation}deg` }], borderWidth: 1.5, borderColor: e.locked ? c.muted : c.focus, borderStyle: e.locked ? 'dashed' : 'solid' }}>
            {one && one.id === e.id ? <>
              <View style={{ position: 'absolute', right: -9, bottom: -9, width: 18, height: 18, borderRadius: 4, backgroundColor: '#fff', borderWidth: 2, borderColor: c.focus }} />
              <View style={{ position: 'absolute', left: '50%', top: -30, marginLeft: -0.75, width: 1.5, height: 22, backgroundColor: c.focus }} />
              <View style={{ position: 'absolute', left: '50%', top: -40, marginLeft: -9, width: 18, height: 18, borderRadius: 9, backgroundColor: '#fff', borderWidth: 2, borderColor: c.focus, alignItems: 'center', justifyContent: 'center' }}><Icon name="undo" size={10} color={c.focus} /></View>
            </> : null}
          </View>)}
          {guides.map((gd, i) => <View key={i} style={gd.axis === 'x' ? { position: 'absolute', left: gd.at * k - 0.5, top: -2000, width: 1, height: 4000, backgroundColor: c.pop } : { position: 'absolute', top: gd.at * k - 0.5, left: -2000, height: 1, width: 4000, backgroundColor: c.pop }} />)}
        </View> : null}
        {!board.elements.length ? <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: '42%', alignItems: 'center' }}><Small>Add words, shapes and library pieces.{'\n'}Drag, resize and turn them anywhere.</Small></View> : null}
        <Text pointerEvents="none" style={{ position: 'absolute', right: 8, bottom: 6, fontSize: 11, color: c.muted }}>{box.w} × {box.h}</Text>
      </View>
      <Text style={{ paddingHorizontal: 14, paddingTop: 6, paddingBottom: Math.max(insets.bottom, 8), fontSize: 11.5, color: c.muted, textAlign: 'center' }}>{announce || 'Drag empty space to move around · pinch to zoom · tap to select · touch and hold to pick several · double-tap to style'}</Text>

      {cropOpen && selected[0]?.kind === 'image' ? <CropSheet element={selected[0]} onClose={() => setCropOpen(false)} onApply={(e) => { onChangeMany([{ id: e.id, patch: { w: e.w, h: e.h, crop: e.crop } }]); setCropOpen(false); }} /> : null}
      <Sheet visible={panel !== ''} title={sheetTitle} onClose={() => setPanel('')}>
        {panel === 'text' ? <View style={{ gap: 4 }}>{textPresets.map((t) => <Pressable key={t.role} accessibilityRole="button" onPress={() => addText(t.role)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, paddingHorizontal: 8, borderRadius: 10 }}>
          <Text style={{ width: 28, fontFamily: fonts.uiSemibold, fontSize: 12, color: c.muted }}>{t.hint}</Text>
          <Text style={{ fontFamily: t.role === 'h3' ? fonts.uiSemibold : t.role === 'p' ? fonts.editorial : fonts.display, fontSize: t.role === 'h1' ? 22 : t.role === 'h2' ? 19 : t.role === 'h3' ? 13 : 16, letterSpacing: t.role === 'h3' ? 2 : 0, color: c.text }}>{t.label}</Text>
        </Pressable>)}<Small>Double-tap any words on the canvas to change them.</Small></View> : null}
        {panel === 'library' ? <AssetLibrary onPick={onLibrary} /> : null}
        {panel === 'layers' ? board.elements.length ? <View>{[...board.elements].reverse().map((e) => <Pressable key={e.id} accessibilityRole="button" accessibilityState={{ selected: selectedIds.includes(e.id) }} onPress={() => { setSelectedIds([e.id]); setPanel(''); }}
          style={{ minHeight: 40, justifyContent: 'center', paddingHorizontal: 10, borderRadius: 9, backgroundColor: selectedIds.includes(e.id) ? mixColor(c.primary, 0.12) : 'transparent' }}>
          <Text numberOfLines={1} style={{ fontSize: 14, color: c.text }}>{elementLabel(e)}{e.groupId ? ' · grouped' : ''}{e.locked ? ' · locked' : ''}{e.link ? ' · linked' : ''}</Text>
        </Pressable>)}</View> : <Small>Nothing on this board yet.</Small> : null}
        {panel === 'pages' && board.pages ? <PagesList pages={syncPage(snapshot()).pages ?? board.pages} page={page} onGo={(i) => { goToPage(i); setPanel(''); }} actions={pageActions} /> : null}
        {panel === 'style' || panel === 'board' ? <Inspector board={board} selected={panel === 'board' ? [] : selected} grouped={grouped} units={unitCount} patch={patch} actions={actions} linkOptions={linkOptions} live={live} label={elementLabel} /> : null}
      </Sheet>
    </View>
  </Modal>;
}

/** Book.tsx PagesMenu: every page in order, with its title, open, move, duplicate, delete and add. */
function PagesList({ pages, page, onGo, actions }: { pages: BookPage[]; page: number; onGo: (i: number) => void; actions: { add: (after: number) => void; duplicate: (i: number) => void; remove: (i: number) => void; move: (from: number, to: number) => void; rename: (i: number, t: string) => void } }) {
  const { theme } = useTheme(), c = theme.c;
  return <View style={{ gap: 8 }}>
    {pages.map((p, i) => <View key={p.id} style={{ gap: 6, padding: 10, borderRadius: 12, borderWidth: 1, borderColor: i === page ? c.selectedBorder : c.border, backgroundColor: c.surface }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13, color: c.muted, width: 22 }}>{i + 1}</Text>
        <TextInput accessibilityLabel={`Page ${i + 1} title`} defaultValue={p.title} maxLength={80} onEndEditing={(e) => actions.rename(i, e.nativeEvent.text)} style={{ flex: 1, height: 34, paddingHorizontal: 8, borderRadius: 8, borderWidth: 1, borderColor: c.border, fontFamily: fonts.ui, fontSize: 14, color: c.text }} />
        <MuseButton height={34} label={i === page ? 'Editing' : 'Open'} primary={i !== page} onPress={() => onGo(i)} style={{ paddingHorizontal: 12 }} textStyle={{ fontSize: 12.5 }} />
      </View>
      <View style={{ flexDirection: 'row', gap: 14, flexWrap: 'wrap', paddingLeft: 30 }}>
        {i > 0 ? <TextAction label="Move up" onPress={() => actions.move(i, i - 1)} /> : null}
        {i < pages.length - 1 ? <TextAction label="Move down" onPress={() => actions.move(i, i + 1)} /> : null}
        {pages.length < MAX_PAGES ? <TextAction label="Duplicate" onPress={() => actions.duplicate(i)} /> : null}
        {pages.length > 1 ? <TextAction label="Delete" tone="danger" onPress={() => actions.remove(i)} /> : null}
      </View>
    </View>)}
    {pages.length < MAX_PAGES ? <MuseButton height={40} label="+ Add a page" onPress={() => actions.add(page)} /> : <Small>A book holds up to {MAX_PAGES} pages.</Small>}
  </View>;
}
