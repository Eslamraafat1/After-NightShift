import { AwsClient } from "aws4fetch";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { AppError } from "../errors";
import { need, ProviderError } from "./http";

const KEY = /^(public|private)\/[a-z0-9-]{1,40}\/[a-z0-9-]{8,64}\.webp$/;
const localRoot = () => path.resolve(process.env.STORAGE_DIR || path.join(process.cwd(), ".data", "uploads"));
const localPath = (key: string) => { if (!KEY.test(key)) throw new AppError(400, "BAD_KEY", "Bad file key"); return path.join(localRoot(), ...key.split("/")); };

function s3() {
  const client = new AwsClient({ accessKeyId: need("S3_ACCESS_KEY_ID"), secretAccessKey: need("S3_SECRET_ACCESS_KEY"), region: process.env.S3_REGION || "auto", service: "s3" });
  return async (method: "PUT" | "GET" | "DELETE", key: string, body?: Uint8Array<ArrayBuffer>) => {
    if (!KEY.test(key)) throw new AppError(400, "BAD_KEY", "Bad file key");
    const res = await client.fetch(`${need("S3_ENDPOINT").replace(/\/$/, "")}/${need("S3_BUCKET")}/${key}`, { method, body, headers: body ? { "content-type": "image/webp" } : {}, signal: AbortSignal.timeout(20_000) });
    if (res.status === 404) throw new AppError(404, "NOT_FOUND", "File was not found");
    if (!res.ok) throw new ProviderError("s3", res.status, false, `HTTP ${res.status}`);
    return res;
  };
}

export const storage = {
  async put(key: string, bytes: Uint8Array<ArrayBuffer>) {
    if (process.env.STORAGE_DRIVER === "s3") { await s3()("PUT", key, bytes); return; }
    const file = localPath(key);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, bytes);
  },
  async get(key: string): Promise<Uint8Array<ArrayBuffer>> {
    if (process.env.STORAGE_DRIVER === "s3") return new Uint8Array(await (await s3()("GET", key)).arrayBuffer());
    try { return new Uint8Array(await readFile(localPath(key))); } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") throw new AppError(404, "NOT_FOUND", "File was not found");
      throw e;
    }
  },
  async remove(key: string) {
    if (process.env.STORAGE_DRIVER === "s3") { await s3()("DELETE", key); return; }
    await unlink(localPath(key)).catch(() => undefined);
  },
};

/** A picture for link previews. */
export const previewJpeg = async (bytes: Uint8Array) => new Uint8Array(await sharp(bytes).resize({ width: 1200, height: 1200, fit: "inside", withoutEnlargement: true }).flatten({ background: "#ffffff" }).jpeg({ quality: 80 }).toBuffer());

/** Decodes and re-encodes every upload, which drops metadata and anything that is not an image. */
export async function saveImage(bytes: Uint8Array, folder: string, isPrivate: boolean) {
  if (bytes.byteLength > 12_000_000) throw new AppError(413, "FILE_TOO_LARGE", "Images can be up to 12 MB");
  let out;
  try {
    const image = sharp(bytes, { limitInputPixels: 50_000_000, failOn: "error" });
    const { format } = await image.metadata();
    if (!["jpeg", "png", "webp", "heif"].includes(format ?? "")) throw new Error("format");
    out = await image.rotate().resize({ width: 2000, height: 2000, fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer({ resolveWithObject: true });
  } catch { throw new AppError(422, "NOT_AN_IMAGE", "Upload a JPEG, PNG or WebP image"); }
  const key = `${isPrivate ? "private" : "public"}/${folder}/${crypto.randomUUID()}.webp`;
  await storage.put(key, new Uint8Array(out.data));
  return { key, width: out.info.width, height: out.info.height };
}
