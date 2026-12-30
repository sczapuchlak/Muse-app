"use client";
import { useDailyData } from "../daily/DailyData";
import { useSavedPalette } from "../envision/vision/PaintEditor";

/**
 * Your Muse-wide saved colours and gradients (the same palette Planner and Vision Boards use), ready to spread onto any
 * MusePaintPicker in Spaces: card backgrounds, borders, icon tiles, tag colours, folders and headers.
 */
export function useSpacePalette() {
  const { profile } = useDailyData();
  const p = useSavedPalette(profile.id);
  return { palette: p.palette, onSaveColor: p.onSaveColor, onSaveGradient: p.onSaveGradient, onForget: p.onForget };
}
