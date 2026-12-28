"use client";
import { scene } from "../later";

/** Each scene is its own download, fetched after the visitor's first move. The server still writes all of their HTML. */
export const Building = scene(() => import("./building").then((m) => m.Building));
export const PaintedSign = scene(() => import("./sign").then((m) => m.PaintedSign));
export const Doors = scene(() => import("./doors").then((m) => m.Doors));
export const Deck = scene(() => import("./deck").then((m) => m.Deck));
export const DominoStage = scene(() => import("./domino-stage").then((m) => m.DominoStage));
export const Builder = scene(() => import("./builder").then((m) => m.Builder));
export const Board = scene(() => import("./board").then((m) => m.Board));
export const MoneyGlass = scene(() => import("./money").then((m) => m.MoneyGlass));
export const PackageMorph = scene(() => import("./package").then((m) => m.PackageMorph));
export const CityStage = scene(() => import("./city-stage").then((m) => m.CityStage));
export const Earnings = scene(() => import("./earnings").then((m) => m.Earnings));
export const Endings = scene(() => import("./endings").then((m) => m.Endings));
export const Intercom = scene(() => import("./intercom").then((m) => m.Intercom));
export const Recap = scene(() => import("./sunrise").then((m) => m.Recap));
