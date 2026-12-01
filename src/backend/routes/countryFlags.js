import axios from "axios";
import { Router } from "express";
import { getDatabase } from "../db/database.js";

const MAX_BYTES = 2 * 1024 * 1024;
const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const inFlightByDatabase = new WeakMap();

async function downloadFlag(code) {
  const result = await axios.get(`https://flags.restcountries.com/v5/w640/${code.toLowerCase()}.png`, {
    responseType: "arraybuffer",
    timeout: 5000,
    signal: AbortSignal.timeout(5000),
    maxRedirects: 0,
    maxContentLength: MAX_BYTES,
    headers: { Accept: "image/png" },
  });
  const content = Buffer.from(result.data);
  if (content.length > MAX_BYTES || content.length < PNG_SIGNATURE.length ||
      !content.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE)) {
    throw new Error("Invalid or oversized country flag image.");
  }
  return { content, contentType: "image/png" };
}

export function createCountryFlagsRouter({ getDb = getDatabase, download = downloadFlag } = {}) {
  const router = Router();
  router.get("/:code", async (request, response) => {
    response.set("Cache-Control", "no-store");
    const rawCode = request.params.code;
    if (!/^[a-z]{2}$/i.test(rawCode)) {
      return response.status(400).json({ error: "Invalid country code." });
    }
    const code = rawCode.toUpperCase();

    try {
      const db = getDb();
      const getCached = db.prepare("SELECT content, content_type AS contentType FROM country_flags WHERE country_code = ?");
      let flag = getCached.get(code);
      if (!flag) {
        let inFlight = inFlightByDatabase.get(db);
        if (!inFlight) {
          inFlight = new Map();
          inFlightByDatabase.set(db, inFlight);
        }
        if (!inFlight.has(code)) {
          const pending = (async () => {
            try {
              const downloaded = await Promise.resolve().then(() => download(code));
              db.prepare("INSERT OR IGNORE INTO country_flags (country_code, content_type, content) VALUES (?, ?, ?)")
                .run(code, downloaded.contentType, downloaded.content);
              return getCached.get(code);
            } finally {
              inFlight.delete(code);
            }
          })();
          inFlight.set(code, pending);
        }
        flag = await inFlight.get(code);
      }

      response.set({
        "Cache-Control": "public, max-age=86400",
        "Content-Type": flag.contentType,
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
      });
      return response.send(flag.content);
    } catch (error) {
      console.error(`Could not load country flag ${code}:`, error.message);
      return response.status(502).json({ error: "Could not load country flag." });
    }
  });
  return router;
}

export default createCountryFlagsRouter();
