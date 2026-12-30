import express from "express";
import dotenv from "dotenv";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const OPENGOLF_BASE = "https://api.opengolfapi.org/api/v1";

app.use(express.json({ limit: "1mb" }));

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

interface SourceCitation {
  url: string;
  title?: string;
}

interface LookupHole {
  number: number;
  par: number;
  handicapIndex: number;
  yardage?: number;
}

interface LookupTee {
  name: string;
  gender: "M" | "F" | "Unisex";
  rating: number;
  slope: number;
  par: number;
  yardage: number;
}

interface LookupCourseResult {
  externalId?: string;
  name: string;
  cityState: string;
  description?: string;
  tees: LookupTee[];
  holes: LookupHole[];
  sources: SourceCitation[];
  verificationNote?: string;
}

function normalizeHoleIndices(holesInput: LookupHole[]): { holes: LookupHole[]; hadMissingIndex: boolean } {
  const byNumber = new Map<number, LookupHole>();
  let hadMissingIndex = false;

  for (const h of holesInput) {
    const num = Math.round(Number(h.number));
    if (num < 1 || num > 18) continue;
    const par = Math.round(Number(h.par));
    const hcp = Math.round(Number(h.handicapIndex));
    const validHcp = Number.isFinite(hcp) && hcp >= 1 && hcp <= 18 ? hcp : 0;
    if (validHcp === 0) hadMissingIndex = true;
    byNumber.set(num, {
      number: num,
      par: Number.isFinite(par) && par >= 3 && par <= 6 ? par : 4,
      handicapIndex: validHcp,
      yardage:
        h.yardage && Number.isFinite(Number(h.yardage)) && Number(h.yardage) >= 60 && Number(h.yardage) <= 750
          ? Math.round(Number(h.yardage))
          : undefined,
    });
  }

  const usedHcp = new Set<number>();
  const holes: LookupHole[] = [];
  for (let i = 1; i <= 18; i++) {
    const existing = byNumber.get(i);
    if (existing && existing.handicapIndex >= 1 && !usedHcp.has(existing.handicapIndex)) {
      usedHcp.add(existing.handicapIndex);
      holes.push(existing);
    } else if (existing) {
      hadMissingIndex = true;
      holes.push({ ...existing, handicapIndex: -1 });
    } else {
      hadMissingIndex = true;
      holes.push({ number: i, par: 4, handicapIndex: -1 });
    }
  }

  const missing: number[] = [];
  for (let r = 1; r <= 18; r++) {
    if (!usedHcp.has(r)) missing.push(r);
  }
  let mIdx = 0;
  for (const h of holes) {
    if (h.handicapIndex === -1) {
      h.handicapIndex = missing[mIdx++] ?? h.number;
    }
  }

  return { holes, hadMissingIndex };
}

function mapOpenGolfDetail(raw: Record<string, unknown>): LookupCourseResult | null {
  const name = typeof raw.course_name === "string" ? raw.course_name.trim() : typeof raw.name === "string" ? raw.name.trim() : "";
  if (!name) return null;

  const city = typeof raw.city === "string" ? raw.city.trim() : "";
  const state = typeof raw.state === "string" ? raw.state.trim() : "";
  const cityState = [city, state].filter(Boolean).join(", ");
  const rawPar = Math.round(Number(raw.par)) || 72;

  const rawTees = Array.isArray(raw.tees) ? (raw.tees as Array<Record<string, unknown>>) : [];
  const nameCounts = new Map<string, number>();
  for (const t of rawTees) {
    const baseName = String(t.tee_name || t.name || "White").trim().toLowerCase();
    nameCounts.set(baseName, (nameCounts.get(baseName) ?? 0) + 1);
  }

  let tees: LookupTee[] = rawTees
    .filter((t) => t && typeof t === "object")
    .map((t) => {
      const baseName = String(t.tee_name || t.name || "White").trim();
      const genderStr = String(t.gender || "Male").toLowerCase();
      const gender: "M" | "F" | "Unisex" = genderStr.startsWith("f") || genderStr.startsWith("w")
        ? "F"
        : genderStr.startsWith("u")
          ? "Unisex"
          : "M";
      const dup = (nameCounts.get(baseName.toLowerCase()) ?? 0) > 1;
      const displayName = dup ? `${baseName} (${gender === "F" ? "W" : "M"})` : baseName;

      const rating = Number(t.course_rating ?? t.rating);
      const slope = Math.round(Number(t.slope));
      const par = Math.round(Number(t.par)) || rawPar;
      const yardage = Math.round(Number(t.yardage));

      return {
        name: displayName,
        gender,
        rating: Number.isFinite(rating) && rating >= 55 && rating <= 85 ? Number(rating.toFixed(1)) : 71.0,
        slope: Number.isFinite(slope) && slope >= 55 && slope <= 155 ? slope : 125,
        par: Number.isFinite(par) && par >= 54 && par <= 76 ? par : 72,
        yardage: Number.isFinite(yardage) && yardage >= 1500 && yardage <= 8600 ? yardage : 6300,
      };
    });

  let missingTeesNote: string | undefined;
  if (tees.length === 0) {
    missingTeesNote = "Tee rating & slope were not listed — double-check on the scorecard.";
    tees = [
      { name: "Blue", gender: "M", rating: rawPar + 0.5, slope: 130, par: rawPar, yardage: 6600 },
      { name: "White", gender: "M", rating: rawPar - 1.2, slope: 123, par: rawPar, yardage: 6150 },
      { name: "Forward", gender: "F", rating: rawPar - 1.0, slope: 120, par: rawPar, yardage: 5200 },
    ];
  }

  // Prefer holes_data (contains handicap_index + yardages), fallback to scorecard
  const rawHoles = Array.isArray(raw.holes_data)
    ? (raw.holes_data as Array<Record<string, unknown>>)
    : Array.isArray(raw.scorecard)
      ? (raw.scorecard as Array<Record<string, unknown>>)
      : [];

  const parsedHoles: LookupHole[] = rawHoles.map((h, i) => {
    const num = Math.round(Number(h.number ?? h.hole ?? i + 1));
    const par = Math.round(Number(h.par ?? 4));
    const hcp = Math.round(Number(h.handicap_index ?? h.handicapIndex ?? h.stroke_index ?? 0));
    let yardage: number | undefined;
    if (h.yardages && typeof h.yardages === "object") {
      const yMap = h.yardages as Record<string, unknown>;
      const preferred =
        yMap.white ?? yMap.sand ?? yMap.green ?? yMap.gold ?? yMap.blue ?? yMap.regulation ?? Object.values(yMap)[0];
      const yNum = Math.round(Number(preferred));
      if (Number.isFinite(yNum) && yNum >= 60 && yNum <= 750) yardage = yNum;
    } else if (h.yardage !== undefined) {
      const yNum = Math.round(Number(h.yardage));
      if (Number.isFinite(yNum) && yNum >= 60 && yNum <= 750) yardage = yNum;
    }
    return { number: num, par, handicapIndex: hcp, yardage };
  });

  const { holes, hadMissingIndex } = normalizeHoleIndices(parsedHoles);

  const verificationParts: string[] = [];
  if (missingTeesNote) verificationParts.push(missingTeesNote);
  if (hadMissingIndex) verificationParts.push("Some hole stroke indexes were missing and assigned defaults — verify against the scorecard.");

  const sources: SourceCitation[] = [
    { url: "https://opengolfapi.org", title: "OpenGolfAPI" },
  ];
  if (typeof raw.website === "string" && raw.website.startsWith("http")) {
    sources.push({ url: raw.website, title: "Course Website" });
  }

  return {
    externalId: typeof raw.id === "string" ? raw.id : undefined,
    name,
    cityState,
    description: typeof raw.description === "string" ? raw.description.trim() : undefined,
    tees: tees.slice(0, 10),
    holes,
    sources,
    verificationNote: verificationParts.length > 0 ? verificationParts.join(" ") : undefined,
  };
}

// Fast keyless public database search (OpenGolfAPI)
app.get("/api/courses/search", async (req, res) => {
  const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
  if (q.length < 2 || q.length > 120) {
    res.status(400).json({ error: "Enter at least 2 characters to search courses." });
    return;
  }

  try {
    const upstream = await fetch(`${OPENGOLF_BASE}/courses/search?q=${encodeURIComponent(q)}`, {
      signal: AbortSignal.timeout(8000),
      headers: { Accept: "application/json" },
    });
    if (!upstream.ok) {
      res.status(502).json({ error: "Course database is temporarily unavailable." });
      return;
    }
    const json = (await upstream.json()) as { courses?: Array<Record<string, unknown>> };
    const list = (json.courses ?? [])
      .filter((c) => c && typeof c.id === "string" && Number(c.holes ?? 18) >= 9)
      .slice(0, 20)
      .map((c) => ({
        id: String(c.id),
        name: String(c.course_name || c.name || "Unnamed Course").trim(),
        cityState: [c.city, c.state].filter(Boolean).join(", "),
        par: Number.isFinite(Number(c.par)) ? Math.round(Number(c.par)) : 72,
        holes: Number.isFinite(Number(c.holes)) ? Math.round(Number(c.holes)) : 18,
        type: typeof c.type === "string" ? c.type : undefined,
      }));

    res.json({ courses: list, source: "OpenGolfAPI" });
  } catch (err) {
    console.error("OpenGolfAPI search error:", err);
    res.status(502).json({ error: "Could not reach course database. Please try again." });
  }
});

// Fetch full course scorecard, tees, slope, rating & stroke indexes
app.get("/api/courses/:id", async (req, res) => {
  const id = req.params.id.trim();
  if (!id || !/^[a-zA-Z0-9-]+$/.test(id)) {
    res.status(400).json({ error: "Invalid course ID." });
    return;
  }

  try {
    const upstream = await fetch(`${OPENGOLF_BASE}/courses/${encodeURIComponent(id)}`, {
      signal: AbortSignal.timeout(8000),
      headers: { Accept: "application/json" },
    });
    if (upstream.status === 404) {
      res.status(404).json({ error: "Course not found." });
      return;
    }
    if (!upstream.ok) {
      res.status(502).json({ error: "Could not load course details." });
      return;
    }
    const raw = (await upstream.json()) as Record<string, unknown>;
    const course = mapOpenGolfDetail(raw);
    if (!course) {
      res.status(404).json({ error: "Course details unavailable." });
      return;
    }
    res.json({ course });
  } catch (err) {
    console.error("OpenGolfAPI detail error:", err);
    res.status(502).json({ error: "Could not reach course database." });
  }
});

// Backwards-compatible lookup endpoint: tries OpenGolfAPI first, then Gemini Search fallback
app.post("/api/courses/lookup", async (req, res) => {
  const rawQuery = typeof req.body?.query === "string" ? req.body.query.trim() : "";
  if (rawQuery.length < 2 || rawQuery.length > 160) {
    res.status(400).json({ error: "Please enter a golf course name (2–160 characters)." });
    return;
  }

  // 1) Try free keyless OpenGolfAPI first
  try {
    const searchRes = await fetch(`${OPENGOLF_BASE}/courses/search?q=${encodeURIComponent(rawQuery)}`, {
      signal: AbortSignal.timeout(7000),
      headers: { Accept: "application/json" },
    });
    if (searchRes.ok) {
      const searchJson = (await searchRes.json()) as { courses?: Array<Record<string, unknown>> };
      const best = (searchJson.courses ?? []).find((c) => c && typeof c.id === "string");
      if (best) {
        const detailRes = await fetch(`${OPENGOLF_BASE}/courses/${encodeURIComponent(String(best.id))}`, {
          signal: AbortSignal.timeout(7000),
          headers: { Accept: "application/json" },
        });
        if (detailRes.ok) {
          const detailJson = (await detailRes.json()) as Record<string, unknown>;
          const mapped = mapOpenGolfDetail(detailJson);
          if (mapped) {
            res.json({ course: mapped });
            return;
          }
        }
      }
    }
  } catch {
    // Fall through to optional AI fallback below
  }

  // 2) Optional fallback via Gemini Search grounding if configured
  if (!process.env.GEMINI_API_KEY) {
    res.status(404).json({
      error: `No course found for "${rawQuery}". Try a shorter name (without city/state).`,
    });
    return;
  }

  try {
    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      system_instruction:
        "Return JSON with found, name, cityState, tees (name, gender M/F/Unisex, rating, slope, par, yardage), and holes (18 items: number, par, handicapIndex 1-18 unique, yardage).",
      input: `Find official scorecard, tee ratings, slope, par, and 18-hole stroke indexes for: ${rawQuery}`,
      tools: [{ type: "google_search" }],
      response_format: { type: "text", mime_type: "application/json" },
      store: false,
    });

    const text = interaction.output_text?.trim().replace(/^```json\s*/i, "").replace(/\s*```$/i, "");
    if (!text) {
      res.status(404).json({ error: `No course found for "${rawQuery}".` });
      return;
    }
    const parsed = JSON.parse(text) as Record<string, unknown>;
    const mapped = mapOpenGolfDetail({
      course_name: parsed.name,
      city: typeof parsed.cityState === "string" ? parsed.cityState : "",
      tees: parsed.tees,
      holes_data: parsed.holes,
    });
    if (!mapped) {
      res.status(404).json({ error: `No course found for "${rawQuery}".` });
      return;
    }
    res.json({ course: mapped });
  } catch {
    res.status(404).json({
      error: `No course found for "${rawQuery}". Try searching just the club name.`,
    });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === "production";

  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distPath, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Greenbook server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
