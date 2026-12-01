import axios from "axios";
import { Router } from "express";
import { getDatabase } from "../db/database.js";

const MAX_BYTES = 2 * 1024 * 1024;
const inFlightByDatabase = new WeakMap();

function imageType(bytes) {
  if (bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return "image/png";
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length >= 6 && ["GIF87a", "GIF89a"].includes(bytes.subarray(0, 6).toString("ascii"))) return "image/gif";
  if (bytes.length >= 12 && bytes.subarray(0, 4).toString("ascii") === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WEBP") return "image/webp";
  throw new Error("Unsupported or invalid team logo image.");
}

async function downloadLogo(source) {
  const url = new URL(source);
  if (url.protocol !== "https:" || url.hostname !== "cdn-api.pandascore.co" ||
      url.port || url.username || url.password) {
    throw new Error("Team logo URL is not an allowed PandaScore CDN URL.");
  }
  const result = await axios.get(url.href, {
    responseType: "arraybuffer",
    timeout: 5000,
    signal: AbortSignal.timeout(5000),
    maxRedirects: 0,
    maxContentLength: MAX_BYTES,
    headers: { Accept: "image/png,image/jpeg,image/gif,image/webp" },
  });
  const content = Buffer.from(result.data);
  if (!content.length || content.length > MAX_BYTES) throw new Error("Team logo exceeds the allowed size or is empty.");
  return { content, contentType: imageType(content) };
}

export function createTeamLogosRouter({ getDb = getDatabase, download = downloadLogo } = {}) {
  const router = Router();
  router.get("/:id/:variant", async (request, response) => {
    response.set("Cache-Control", "no-store");
    const id = Number(request.params.id);
    const { variant } = request.params;
    if (!/^[1-9]\d*$/.test(request.params.id) || !Number.isSafeInteger(id) ||
        !["normal", "dark"].includes(variant)) {
      return response.status(400).json({ error: "Invalid team logo identifier or variant." });
    }

    try {
      const db = getDb();
      const getCached = db.prepare("SELECT content, content_type AS contentType FROM team_logos WHERE team_id = ? AND variant = ?");
      let logo = getCached.get(id, variant);
      if (!logo) {
        const team = db.prepare("SELECT image_url AS imageUrl, dark_mode_image_url AS darkModeImageUrl FROM teams WHERE id = ?").get(id);
        const source = variant === "normal" ? team?.imageUrl : team?.darkModeImageUrl;
        if (!source) return response.status(404).json({ error: "Team logo not found locally." });

        let inFlight = inFlightByDatabase.get(db);
        if (!inFlight) {
          inFlight = new Map();
          inFlightByDatabase.set(db, inFlight);
        }
        const key = `${id}:${variant}`;
        if (!inFlight.has(key)) {
          const pending = (async () => {
            try {
              const downloaded = await Promise.resolve().then(() => download(source));
              db.prepare("INSERT OR IGNORE INTO team_logos (team_id, variant, content_type, content) VALUES (?, ?, ?, ?)")
                .run(id, variant, downloaded.contentType, downloaded.content);
              return getCached.get(id, variant);
            } finally {
              inFlight.delete(key);
            }
          })();
          inFlight.set(key, pending);
        }
        logo = await inFlight.get(key);
      }

      response.set({
        "Cache-Control": "public, max-age=86400",
        "Content-Type": logo.contentType,
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
      });
      return response.send(logo.content);
    } catch (error) {
      console.error(`Could not load team logo ${id} (${variant}):`, error.message);
      return response.status(502).json({ error: "Could not load team logo." });
    }
  });
  return router;
}

export default createTeamLogosRouter();
