import { brand } from "@/config/brand";

/** Served at /.well-known (see next.config). Lets links from the website open the installed app. Both files are absent until the owner supplies the store identities. */
export async function GET(_: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params; const team = process.env.APPLE_TEAM_ID; const prints = (process.env.ANDROID_CERT_SHA256 ?? "").split(",").map((x) => x.trim()).filter(Boolean);
  if (file === "apple-app-site-association" && team) return Response.json({ applinks: { details: [{ appIDs: [`${team}.${brand.app.iosBundle}`], components: ["/l/*", "/ar/p/*", "/en/p/*", "/ar/s/*", "/en/s/*", "/ar/order/*", "/en/order/*"].map((path) => ({ "/": path })) }] } });
  if (file === "assetlinks.json" && prints.length) return Response.json([{ relation: ["delegate_permission/common.handle_all_urls"], target: { namespace: "android_app", package_name: brand.app.androidPackage, sha256_cert_fingerprints: prints } }]);
  return new Response(null, { status: 404 });
}
