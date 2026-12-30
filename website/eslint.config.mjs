import next from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";

const config = [
  { ignores: [".next/**", ".data/**", "drizzle/**", "next-env.d.ts", "public/**"] },
  ...next, ...typescript,
  // Frame loops change three.js objects in place; that is how the library works.
  { files: ["src/components/home/*-scene.tsx", "src/components/live/*-scene.tsx"], rules: { "react-hooks/immutability": "off" } },
  // Desk thumbnails are 48 px files already in the browser cache.
  { files: ["src/components/desk/**"], rules: { "@next/next/no-img-element": "off" } },
  { files: ["tests/**"], rules: { "@typescript-eslint/no-explicit-any": "off" } },
];
export default config;
