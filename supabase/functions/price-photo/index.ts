// Supabase Edge Function: looks at a photo and returns name, category, description and value.
// Keeps the Anthropic API key on the server. Deploy: supabase functions deploy price-photo
// Secret:  supabase secrets set ANTHROPIC_API_KEY=sk-ant-...
import Anthropic from "npm:@anthropic-ai/sdk@1.18.0";

const client = new Anthropic(); // reads ANTHROPIC_API_KEY
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const PROMPTS = {
  have: 'You price items for a US barter app. Look at the photo and reply with JSON only: {"name": short product name with brand if visible, "category": one or two plain lowercase words naming the generic kind of thing (e.g. "refrigerator", "lawn mower", "bike"), "description": one sentence on what it is and visible condition, "value": typical US used resale value in whole dollars as a number}.',
  want: 'Someone wants the item in this photo (it may be a Pinterest screenshot). Reply with JSON only: {"text": short plain description of what they want (e.g. "a stainless refrigerator"), "category": one or two plain lowercase words for the generic kind of thing (e.g. "refrigerator")}.',
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const { image, mode } = await req.json(); // image: data URL (jpeg), mode: "have" | "want"
    const m = /^data:(image\/(?:jpeg|png|webp|gif));base64,(.+)$/.exec(image ?? "");
    if (!m) return Response.json({ error: "bad image" }, { status: 400, headers: cors });

    const response = await client.beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 1024,
      output_config: { effort: "low" },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      messages: [{
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: m[1], data: m[2] } },
          { type: "text", text: PROMPTS[mode === "want" ? "want" : "have"] },
        ],
      }],
    } as any);

    if (response.stop_reason === "refusal") return Response.json({ error: "declined" }, { status: 422, headers: cors });
    const text = response.content.filter((b: any) => b.type === "text").map((b: any) => b.text).join("");
    const json = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
    return Response.json(json, { headers: cors });
  } catch (e) {
    return Response.json({ error: String(e?.message ?? e) }, { status: 500, headers: cors });
  }
});
