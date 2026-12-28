import express from "express";
import type { NextFunction, Request, Response } from "express";
import path from "path";
import fs from "fs";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const ALLOWED_MIME_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const MAX_BASE64_LENGTH = 15 * 1024 * 1024; // ~11 MB binary image ceiling

let cachedAiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI {
  if (!cachedAiClient) {
    cachedAiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    });
  }
  return cachedAiClient;
}

const SYSTEM_INSTRUCTION = `You are a research-and-education visual review assistant examining uploaded images intended to be H&E stained lymph node histopathology microscopy patches.

Important rules:
1. This output is strictly for research and education — never provide a medical diagnosis, treatment recommendation, prognosis, or clinical claim.
2. NEVER invent, output, or mention any accuracy percentage, probability, likelihood score, or confidence figure.

STEP 1 — PRE-ANALYSIS SUITABILITY CHECK (always perform first):
Determine whether this image is an H&E-stained lymph node microscopy patch.
- Set suitability_status to "not suitable" if the image is:
  * A gross / macroscopic pathology photo (e.g., whole organ, tissue on a bench/tray, ruler, gloved hand).
  * Clearly a different tissue/organ type (e.g., skin epidermis, liver lobules, lung alveoli, colon glands, bone, brain, kidney, blood smear) rather than lymph node.
  * A non-H&E stain (e.g., brown IHC/DAB, fluorescence, Gram stain, Pap smear, ultrasound/CT/MRI/X-ray).
  * An unrelated object, screenshot, diagram, chart, document, or everyday photograph.
  When suitability_status is "not suitable":
  * Set classification to "not suitable".
  * Set suitability_note to a clear, plain-language explanation of what the image appears to be and why it is not suitable as an H&E lymph node microscopy patch.
  * Set summary to a concise explanation matching the suitability check.
  * Set approximate_regions to [] (an EMPTY array — draw NO regions).
  * You may include 1–2 brief visual_observations describing the visible non-suitable characteristics.
- Set suitability_status to "indeterminate" if the image looks like an H&E-stained microscopy section (pink/purple cellular tissue) but the specific tissue type (lymph node vs. another tissue) cannot be determined from this patch alone (e.g., very tight crop, ambiguous cellular field, heavy artifact/fold/blur, or non-specific stroma).
  When suitability_status is "indeterminate":
  * Explicitly state in suitability_note that the tissue type cannot be determined from this image alone, and note what visual cues are missing or ambiguous.
  * Proceed cautiously with qualitative visual_observations, preferring classification "uncertain" if morphology is ambiguous.
- Set suitability_status to "suitable" if the image is consistent with an H&E-stained lymph node microscopy patch (e.g., dense small violet lymphocytes, lymphoid follicles/germinal centers, subcapsular sinus/capsule, or metastatic/atypical clusters within a lymphoid background).

STEP 2 — MORPHOLOGY REVIEW (only when suitability_status is "suitable" or "indeterminate"):
- Classify the visible morphology strictly as one of:
  * "suspicious": cohesive clusters or sheets of enlarged/pleomorphic/epithelioid atypical cells, irregular architectural disruption, prominent nucleoli, or atypical nests clearly distinct from background small round lymphocytes.
  * "not suspicious": predominantly uniform small mature lymphocytes, orderly reactive follicles/germinal centers, intact fibrous capsule, or typical sinusoidal histiocytes without clearly atypical cohesive epithelial/pleomorphic nests.
  * "uncertain": ambiguous morphology, borderline cytologic changes, heavy artifact/fold/blur, edge-only tissue, tissue type cannot be determined, or mixed features requiring closer human review.
- Provide concise, specific, qualitative visual_observations grounded strictly in what is visibly present in the image (color, nuclear size variation, chromatin texture, cell borders, architecture, staining, stromal separation).
- Identify up to 4 approximate_regions (using normalized 0..1000 coordinates: ymin, xmin, ymax, xmax) marking areas worth closer human inspection. Keep region labels strictly descriptive and note they are approximate visual cues, never definitive boundaries. If suitability_status is "not suitable", ALWAYS return [].
- Set image_quality_note to comment briefly on focus, illumination, fold artifacts, or stain balance.
- Set research_caveat to a single concise reminder that this output is approximate, non-diagnostic, and intended solely for research and educational review.`;

const ANALYSIS_SCHEMA = {
  type: "object",
  properties: {
    suitability_status: {
      type: "string",
      enum: ["suitable", "not suitable", "indeterminate"],
      description:
        "Whether the image appears to be an H&E-stained lymph node microscopy patch.",
    },
    suitability_note: {
      type: "string",
      description:
        "Plain-language explanation of suitability. If not suitable, explain why (gross photo, other tissue type, non-H&E stain, or unrelated). If indeterminate, explicitly state that the tissue type cannot be determined.",
    },
    classification: {
      type: "string",
      enum: ["suspicious", "not suspicious", "uncertain", "not suitable"],
      description:
        "Qualitative review triage label. Must be 'not suitable' whenever suitability_status is 'not suitable'.",
    },
    summary: {
      type: "string",
      description:
        "2-3 sentence qualitative overview without any diagnosis or confidence/accuracy numbers.",
    },
    visual_observations: {
      type: "array",
      description: "Qualitative observations grounded in visible image pixels.",
      items: {
        type: "object",
        properties: {
          feature: {
            type: "string",
            description: "Short feature heading, e.g. Specimen type, Nuclear morphology, or Architecture.",
          },
          description: {
            type: "string",
            description: "Qualitative description grounded in visible image pixels.",
          },
        },
        required: ["feature", "description"],
      },
    },
    approximate_regions: {
      type: "array",
      description:
        "Up to 4 approximate normalized bounding boxes (0 to 1000 scale). MUST be empty [] when suitability_status or classification is 'not suitable'.",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          label: {
            type: "string",
            description: "Short descriptive label for the approximate region.",
          },
          rationale: {
            type: "string",
            description: "Why a human reviewer may wish to inspect this area.",
          },
          box_2d: {
            type: "object",
            properties: {
              ymin: { type: "number" },
              xmin: { type: "number" },
              ymax: { type: "number" },
              xmax: { type: "number" },
            },
            required: ["ymin", "xmin", "ymax", "xmax"],
          },
        },
        required: ["id", "label", "rationale", "box_2d"],
      },
    },
    image_quality_note: {
      type: "string",
      description: "Brief note on image sharpness, illumination, folds, or staining.",
    },
    research_caveat: {
      type: "string",
      description: "Single concise reminder that this output is approximate and non-diagnostic.",
    },
  },
  required: [
    "suitability_status",
    "suitability_note",
    "classification",
    "summary",
    "visual_observations",
    "approximate_regions",
    "image_quality_note",
    "research_caveat",
  ],
};

function clampCoord(val: unknown): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(1000, Math.round(num)));
}

function sanitizeAnalysis(raw: Record<string, unknown>) {
  const allowedSuitability = new Set(["suitable", "not suitable", "indeterminate"]);
  const rawSuitability = String(raw.suitability_status ?? "indeterminate")
    .toLowerCase()
    .trim();
  let suitability_status = allowedSuitability.has(rawSuitability)
    ? rawSuitability
    : "indeterminate";

  const allowedClasses = new Set([
    "suspicious",
    "not suspicious",
    "uncertain",
    "not suitable",
  ]);
  const rawClass = String(raw.classification ?? "uncertain").toLowerCase().trim();
  let classification = allowedClasses.has(rawClass) ? rawClass : "uncertain";

  // Enforce strict invariant: unsuitable images NEVER carry ROI boxes or triage flags
  if (suitability_status === "not suitable" || classification === "not suitable") {
    suitability_status = "not suitable";
    classification = "not suitable";
  }

  const suitabilityNoteDefault =
    suitability_status === "not suitable"
      ? "This image does not appear to be an H&E-stained lymph node microscopy patch, so no tissue regions were drawn."
      : suitability_status === "indeterminate"
        ? "The tissue type cannot be determined from this image alone."
        : "Consistent with an H&E-stained lymph node microscopy patch.";

  const observations = Array.isArray(raw.visual_observations)
    ? raw.visual_observations
        .filter((item): item is Record<string, unknown> => !!item && typeof item === "object")
        .slice(0, 8)
        .map((item) => ({
          feature: String(item.feature ?? "Observation").slice(0, 80),
          description: String(item.description ?? "").slice(0, 500),
        }))
        .filter((item) => item.description.length > 0)
    : [];

  const regions =
    classification === "not suitable"
      ? []
      : Array.isArray(raw.approximate_regions)
        ? raw.approximate_regions
            .filter(
              (item): item is Record<string, unknown> => !!item && typeof item === "object"
            )
            .slice(0, 5)
            .map((item, idx) => {
              const box = (item.box_2d && typeof item.box_2d === "object"
                ? item.box_2d
                : {}) as Record<string, unknown>;
              const ymin = clampCoord(box.ymin);
              const xmin = clampCoord(box.xmin);
              const ymax = clampCoord(box.ymax);
              const xmax = clampCoord(box.xmax);
              return {
                id: String(item.id ?? `roi-${idx + 1}`).slice(0, 32),
                label: String(item.label ?? `Region ${idx + 1}`).slice(0, 80),
                rationale: String(item.rationale ?? "").slice(0, 360),
                box_2d: {
                  ymin: Math.min(ymin, ymax),
                  xmin: Math.min(xmin, xmax),
                  ymax: Math.max(ymin, ymax),
                  xmax: Math.max(xmin, xmax),
                },
              };
            })
            .filter(
              (r) => r.box_2d.ymax - r.box_2d.ymin >= 20 && r.box_2d.xmax - r.box_2d.xmin >= 20
            )
        : [];

  return {
    suitability_status,
    suitability_note: String(raw.suitability_note ?? suitabilityNoteDefault).slice(0, 600),
    classification,
    summary: String(raw.summary ?? suitabilityNoteDefault).slice(0, 900),
    visual_observations: observations,
    approximate_regions: regions,
    image_quality_note: String(
      raw.image_quality_note ?? "No significant focus or artifact issue noted."
    ).slice(0, 360),
    research_caveat: String(
      raw.research_caveat ??
        "Approximate research cues only. Not for clinical diagnosis or patient care."
    ).slice(0, 320),
    analyzed_at: new Date().toISOString(),
  };
}

async function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runVisionAnalysis(imageBase64: string, mimeType: string, fileName: string) {
  let lastError: unknown;

  const ai = getGeminiClient();
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        store: false,
        system_instruction: SYSTEM_INSTRUCTION,
        input: [
          {
            type: "image",
            mime_type: mimeType,
            data: imageBase64,
          },
          {
            type: "text",
            text: `First check whether this image (filename: ${fileName.slice(0, 120)}) is an H&E-stained lymph node microscopy patch. If it is a gross photo, another tissue type, non-H&E stain, or unrelated image, set suitability_status and classification to "not suitable", explain why, and return approximate_regions: []. If the tissue type cannot be determined from the image alone, set suitability_status to "indeterminate" and explicitly state that in suitability_note. Remember: do NOT include any accuracy, probability, or confidence numbers, and do NOT give a clinical diagnosis.`,
          },
        ],
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: ANALYSIS_SCHEMA,
        },
        generation_config: {
          thinking_level: "medium",
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        throw new Error("The vision model returned an empty response.");
      }

      const fenced = rawText.match(/```json\s*([\s\S]*?)\s*```/);
      const braced = rawText.match(/\{[\s\S]*\}/);
      const jsonCandidate = fenced ? fenced[1] : braced ? braced[0] : rawText;
      const parsed = JSON.parse(jsonCandidate);
      return sanitizeAnalysis(parsed);
    } catch (err: unknown) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isRetryable =
        msg.includes("429") ||
        msg.includes("503") ||
        msg.includes("500") ||
        msg.includes("RESOURCE_EXHAUSTED") ||
        msg.includes("UNAVAILABLE") ||
        msg.includes("overloaded");

      if (!isRetryable || attempt === 2) {
        break;
      }
      await sleep(700 * Math.pow(2, attempt));
    }
  }

  throw lastError;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "20mb" }));

  // Clean JSON parse error handler instead of HTML error page
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err && typeof err === "object" && "type" in err && err.type === "entity.parse.failed") {
      res.status(400).json({ error: "Invalid JSON request body." });
      return;
    }
    if (err && typeof err === "object" && "type" in err && err.type === "entity.too.large") {
      res.status(413).json({
        error: "Image is too large. Please upload a patch smaller than 10 MB.",
      });
      return;
    }
    next(err);
  });

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.post("/api/analyze", async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          error:
            "Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to run live patch analysis.",
        });
        return;
      }

      const { imageBase64, mimeType, fileName } = req.body ?? {};

      if (typeof imageBase64 !== "string" || imageBase64.trim().length < 16) {
        res.status(400).json({ error: "Missing or invalid image payload." });
        return;
      }

      if (imageBase64.length > MAX_BASE64_LENGTH) {
        res.status(413).json({
          error: "Image is too large. Please upload a patch smaller than 10 MB.",
        });
        return;
      }

      const normalizedMime =
        typeof mimeType === "string" ? mimeType.toLowerCase().trim() : "";
      if (!ALLOWED_MIME_TYPES.has(normalizedMime)) {
        res.status(400).json({
          error: "Unsupported image format. Please use PNG, JPEG, or WebP.",
        });
        return;
      }

      const safeFileName =
        typeof fileName === "string" && fileName.trim().length > 0
          ? fileName.trim().replace(/[^\w.\- ]/g, "_")
          : "patch.png";

      const cleanBase64 = imageBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, "");
      const result = await runVisionAnalysis(cleanBase64, normalizedMime, safeFileName);
      res.json(result);
    } catch (err: unknown) {
      const rawMessage = err instanceof Error ? err.message : "Analysis failed.";
      console.error("[TissueNero /api/analyze]", rawMessage);

      let status = 500;
      let userMessage =
        "Unable to analyze this patch right now. Please try again in a moment.";

      if (rawMessage.includes("API_KEY_INVALID") || rawMessage.includes("PERMISSION_DENIED")) {
        status = 403;
        userMessage =
          "The configured Gemini API key could not be authorized. Check your key in Settings > Secrets.";
      } else if (rawMessage.includes("RESOURCE_EXHAUSTED") || rawMessage.includes("429")) {
        status = 429;
        userMessage =
          "Request limit reached for the Gemini API. Wait briefly and retry, or check quota in Settings > Secrets.";
      } else if (err instanceof SyntaxError) {
        status = 502;
        userMessage =
          "The vision model returned malformed JSON. Please retry analyzing this patch.";
      }

      res.status(status).json({ error: userMessage });
    }
  });

  if (process.env.NODE_ENV === "production") {
    const distDir = path.resolve(process.cwd(), "dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  } else {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`TissueNero server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
