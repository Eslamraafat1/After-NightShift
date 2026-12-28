import { describe, expect, it } from "vitest";
import { imageApi } from "../../scripts/image-api";

const picture = Buffer.from("picture"); const b64 = picture.toString("base64"); const ask = { prompt: "a street", width: 1600, height: 900 };
const fake = (answers: unknown[]) => { const seen: { url: string; headers: Record<string, string>; body: Record<string, unknown> }[] = [];
  const send = ((url: string, init: RequestInit) => { seen.push({ url, headers: init.headers as Record<string, string>, body: init.body ? JSON.parse(init.body as string) as Record<string, unknown> : {} }); const a = answers.shift(); return Promise.resolve(a === "file" ? new Response(picture) : new Response(JSON.stringify(a))); }) as unknown as typeof fetch; return { seen, send }; };

describe("paid image providers", () => {
  it("stays off until the owner chooses a driver, a key and a model", () => {
    expect(imageApi({ OPENAI_API_KEY: "x" })).toBeNull(); expect(() => imageApi({ IMAGE_DRIVER: "openai" })).toThrow("OPENAI_API_KEY"); expect(() => imageApi({ IMAGE_DRIVER: "openai", OPENAI_API_KEY: "x" })).toThrow("IMAGE_MODEL"); expect(() => imageApi({ IMAGE_DRIVER: "other" })).toThrow("one of");
  });
  it.each([
    ["openai", { OPENAI_API_KEY: "k" }, [{ data: [{ b64_json: b64 }] }], "size", "1536x1024"],
    ["gemini", { GEMINI_API_KEY: "k" }, [{ steps: [{ type: "thought" }, { type: "model_output", content: [{ type: "image", data: b64 }] }] }], "response_format", { type: "image", aspect_ratio: "16:9", image_size: "2K", mime_type: "image/png" }],
    ["fal", { FAL_KEY: "k" }, [{ images: [{ url: "https://files.example/a.png" }] }, "file"], "image_size", { width: 1600, height: 900 }],
    ["replicate", { REPLICATE_API_TOKEN: "k" }, [{ output: ["https://replicate.delivery/a.png"] }, "file"], "input", { prompt: "a street", aspect_ratio: "16:9" }],
  ])("%s returns the picture and asks for the right shape", async (driver, keys, answers, field, value) => {
    const { seen, send } = fake([...answers]); const api = imageApi({ IMAGE_DRIVER: driver, IMAGE_MODEL: "owner/model", ...keys }, send)!;
    expect((await api.draw(ask)).equals(picture)).toBe(true); expect(seen[0]!.body[field]).toEqual(value);
  });
  it("does not send a key to a stranger's file server", async () => { const { seen, send } = fake([{ output: "https://elsewhere.example/a.png" }, "file"]); await imageApi({ IMAGE_DRIVER: "replicate", IMAGE_MODEL: "o/m", REPLICATE_API_TOKEN: "k" }, send)!.draw(ask); expect(seen[1]!.headers.authorization).toBeUndefined(); });
});
