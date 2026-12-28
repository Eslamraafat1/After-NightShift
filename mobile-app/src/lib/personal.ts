import { kept } from "./store";

/** Small things a screen remembers about one person. Signing out clears them, in leave.ts. */
export const passed = kept<string[]>("passed", []); export const landed = kept<number | null>("landed", null); export const chosenShop = kept<string | null>("shop", null);
