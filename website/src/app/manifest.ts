import type { MetadataRoute } from "next";
import { brand } from "@/config/brand";

export default function manifest(): MetadataRoute.Manifest {
  return { id: "/", name: `${brand.name.ar} | ${brand.name.en}`, short_name: brand.name.ar, description: brand.tagline.ar, lang: "ar", dir: "rtl", start_url: "/ar", scope: "/", display: "standalone", background_color: "#071d1e", theme_color: "#071d1e",
    icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/icon-512.png", sizes: "512x512", type: "image/png" }, { src: "/icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" }],
    shortcuts: [{ name: "عروض الليلة", url: "/ar/tonight" }, { name: "الشنطة", url: "/ar/cart" }, { name: "طلباتي", url: "/ar/account" }] };
}
