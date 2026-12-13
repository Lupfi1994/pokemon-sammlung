// Kartenscan: Foto -> Claude erkennt Karte/Produkt -> strukturierte Angaben.
// Nur für angemeldete Nutzer (JWT-Prüfung von Supabase). API-Key als Secret ANTHROPIC_API_KEY.
import Anthropic from "npm:@anthropic-ai/sdk";
import { createClient } from "npm:@supabase/supabase-js@2";

const client = new Anthropic();

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const PROMPT = `Auf dem Foto sind eine oder mehrere Pokémon-TCG-Karten oder versiegelte Produkte (Booster, Display, Elite Trainer Box, Blister, Tin, Kollektion …).
Erkenne jedes Objekt. Für Karten:
- name: englischer Kartenname wie im internationalen Katalog (deutsche/japanische Namen ins Englische übersetzen, z. B. "Glurak ex" -> "Charizard ex", "Bisasam" -> "Bulbasaur"); Zusätze wie "ex", "V", "VMAX" behalten
- printed_name: Name wie aufgedruckt
- number und total: Kartennummer unten (z. B. "199" und "165" bei 199/165); bei Promos die Promo-Nummer, total leer
- set_code: aufgedrucktes Set-Kürzel (z. B. "MEW", "PAL", "SV2a"), sonst leer
- set_name: englischer Set-Name, falls sicher erkennbar, sonst leer
- language: Sprache der Karte als ISO-Code (de, en, ja, fr, it, es, pt, ko, zh)
- rarity: Seltenheit, falls erkennbar (z. B. "Illustration rare", "Special illustration rare"), sonst leer
Für versiegelte Produkte: kind "sealed", name = Produktname auf Englisch mit Set (z. B. "151 Booster Bundle"), set_name = Set, language = Sprache der Verpackung, übrige Felder leer.
Nur sicher Erkanntes angeben; unsichere Felder leer lassen.`;

const schema = {
  type: "object",
  additionalProperties: false,
  required: ["items"],
  properties: {
    items: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["kind", "name", "printed_name", "set_name", "set_code", "number", "total", "language", "rarity"],
        properties: {
          kind: { type: "string", enum: ["card", "sealed"] },
          name: { type: "string" },
          printed_name: { type: "string" },
          set_name: { type: "string" },
          set_code: { type: "string" },
          number: { type: "string" },
          total: { type: "string" },
          language: { type: "string" },
          rarity: { type: "string" },
        },
      },
    },
  },
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  // Nur angemeldete Nutzer – der öffentliche App-Schlüssel allein reicht nicht
  const auth = req.headers.get("Authorization") ?? "";
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
  const { data: { user } } = await sb.auth.getUser(auth.replace(/^Bearer /, ""));
  if (!user) return json({ error: "Nicht angemeldet" }, 401);
  try {
    const { image } = await req.json();
    if (typeof image !== "string" || image.length < 1000 || image.length > 8_000_000) return json({ error: "Ungültiges Bild" }, 400);

    const response = await client.beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: { type: "json_schema", schema } },
      messages: [{
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: "image/jpeg", data: image } },
          { type: "text", text: PROMPT },
        ],
      }],
    });

    if (response.stop_reason === "refusal") return json({ error: "Bild konnte nicht ausgewertet werden" }, 422);
    const text = response.content.find((b) => b.type === "text");
    if (!text || text.type !== "text") return json({ error: "Keine Antwort erhalten" }, 502);
    const parsed = JSON.parse(text.text) as { items: Record<string, string>[] };
    const results = parsed.items.map((i) => ({
      kind: i.kind, name: i.name, printed_name: i.printed_name || undefined, set_name: i.set_name || undefined,
      set_code: i.set_code || undefined, number: i.number || undefined, total: i.total || undefined,
      language: (i.language || "").toLowerCase().slice(0, 2) || undefined, rarity: i.rarity || undefined,
    }));
    return json({ results });
  } catch (e) {
    if (e instanceof Anthropic.APIError) return json({ error: `KI-Fehler (${e.status}): ${e.message}` }, 502);
    return json({ error: (e as Error).message }, 500);
  }
});
