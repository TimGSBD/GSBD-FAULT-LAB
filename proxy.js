/**
 * Minimal Anthropic proxy.
 *
 * The browser must never hold the API key, so the app posts to /api/messages
 * here and this process adds the key before forwarding to Anthropic.
 *
 * No dependencies — needs Node 18 or newer for built-in fetch.
 *
 *   node server/proxy.js
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";

/* Tiny .env reader so there's no dotenv dependency */
const envPath = path.resolve(process.cwd(), ".env");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

const KEY = process.env.ANTHROPIC_API_KEY;
const PORT = Number(process.env.PROXY_PORT || 8787);

if (!KEY) {
  console.error("\n  ANTHROPIC_API_KEY is not set.");
  console.error("  Copy .env.example to .env and paste the key in.\n");
  process.exit(1);
}

const server = http.createServer(async (req, res) => {
  const cors = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type, x-fault-lab-code",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };

  if (req.method === "OPTIONS") {
    res.writeHead(204, cors);
    return res.end();
  }

  if (req.method !== "POST" || !req.url.startsWith("/api/messages")) {
    res.writeHead(404, { ...cors, "Content-Type": "application/json" });
    return res.end(JSON.stringify({ error: { message: "Not found" } }));
  }

  const gate = process.env.ACCESS_CODE;
  if (gate && req.headers["x-fault-lab-code"] !== gate) {
    res.writeHead(401, { ...cors, "Content-Type": "application/json" });
    return res.end(
      JSON.stringify({ error: { message: "Access code required" } })
    );
  }

  let body = "";
  req.on("data", (c) => {
    body += c;
    if (body.length > 1e6) req.destroy();
  });

  req.on("end", async () => {
    try {
      const upstream = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": KEY,
          "anthropic-version": "2023-06-01",
        },
        body,
      });
      const text = await upstream.text();
      res.writeHead(upstream.status, {
        ...cors,
        "Content-Type": "application/json",
      });
      res.end(text);
    } catch (err) {
      console.error("proxy error:", err.message);
      res.writeHead(502, { ...cors, "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          error: { message: "Proxy could not reach the Anthropic API" },
        })
      );
    }
  });
});

server.listen(PORT, () => {
  console.log(`\n  Fault Lab proxy listening on http://localhost:${PORT}`);
  console.log(`  Forwarding /api/messages to the Anthropic API\n`);
});
