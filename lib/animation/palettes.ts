import type { Palette, PaletteId } from "./types";

export const PALETTES: Record<PaletteId, Palette> = {
  blush: {
    id: "blush",
    label: "Blush",
    text: ["#fff4f8", "#ffd6e7", "#ffb8d4", "#f6a6c8", "#e4b9f5", "#cdb6ff"],
    glow: "255, 150, 196",
  },
  lavender: {
    id: "lavender",
    label: "Lavender",
    text: ["#fbf6ff", "#e9dcff", "#d8c6ff", "#c9b3f7", "#f2c4e6", "#b9a7f0"],
    glow: "196, 160, 255",
  },
  moonlight: {
    id: "moonlight",
    label: "Moonlight",
    text: ["#fffaf3", "#fff1e6", "#f9e3ee", "#ecdcff", "#ffd9e8", "#e3d6f5"],
    glow: "255, 214, 230",
  },
};

export const PALETTE_IDS = Object.keys(PALETTES) as PaletteId[];
