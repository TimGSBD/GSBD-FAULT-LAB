/**
 * Netlify Function — Anthropic proxy.
 *
 * Environment variables (Site configuration > Environment variables):
 *   ANTHROPIC_API_KEY   required. Must be scoped so Functions can read it.
 *   ACCESS_CODE         optional gate for the crew.
 *
 * A bad access code is rejected with 403 + code "access_code_required".
 * Never 401 — Anthropic uses 401 for a bad API key and the app must tell the
 * two apart, or a key problem looks like a code problem.
 *
 * Diagnostics, no secrets exposed:
 *   GET  /api/messages          what's configured
 *   GET  /api/messages?test=1   live 1-token ping, returns Anthropic's own error
 */

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type, x-fault-lab-code",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

const json = (body, status = 200) =>
  new Response(JSON.stringify(body, null, 2), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });

/* Pasting a key from a chat or a doc often brings quotes or a newline with it.
   Netlify stores exactly what you paste, and Anthropic then rejects it with a
   401 that looks identical to a wrong key. Clean it rather than blame them. */
function cleanKey(raw) {
  if (!raw) return "";
  return raw.trim().replace(/^["']|["']$/g, "").trim();
}

export default async (req) => {
  if (req.method === "OPTIONS")
    return new Response(null, { status: 204, headers: CORS });

  const rawKey = process.env.ANTHROPIC_API_KEY || "";
  const key = cleanKey(rawKey);
  const gate = process.env.ACCESS_CODE;
  const url = new URL(req.url);

  if (req.method === "GET") {
    const report = {
      apiKeyConfigured: Boolean(key),
      keyLength: key.length,
      keyStartsWith: key ? key.slice(0, 11) + "…" : null,
      looksLikeApiKey: key.startsWith("sk-ant-api"),
      hadQuotesOrSpaces: Boolean(rawKey) && rawKey !== key,
      accessCodeRequired: Boolean(gate),
    };

    if (!key) {
      report.verdict =
        "ANTHROPIC_API_KEY is not set, or isn't scoped so Functions can read it. Set it, tick all scopes, then trigger a new deploy.";
      return json(report);
    }

    if (!report.looksLikeApiKey) {
      report.verdict =
        "That value doesn't look like an Anthropic API key. It must start with sk-ant-api and come from console.anthropic.com > API keys. A key from anywhere else, or an admin key, won't work here.";
      return json(report);
    }

    if (url.searchParams.get("test") !== "1") {
      report.verdict =
        "Key looks right. Add ?test=1 to this URL to try a real call and see Anthropic's own answer.";
      return json(report);
    }

    /* Smallest possible real call, so the reason is Anthropic's, not mine. */
    try {
      const ping = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": key,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: "claude-sonnet-4-6",
          max_tokens: 1,
          messages: [{ role: "user", content: "hi" }],
        }),
      });
      const text = await ping.text();
      let parsed = {};
      try {
        parsed = JSON.parse(text);
      } catch (e) {}

      report.liveTestStatus = ping.status;
      report.liveTestError = parsed?.error?.message || null;
      report.liveTestErrorType = parsed?.error?.type || null;

      if (ping.ok) report.verdict = "Working. The key is valid and has credit.";
      else if (ping.status === 401)
        report.verdict =
          "Anthropic rejected the key. It's been revoked, mistyped, or belongs to a different account. Generate a fresh one at console.anthropic.com > API keys, paste it in with no quotes, and redeploy.";
      else if (ping.status === 400 && /credit|balance/i.test(report.liveTestError || ""))
        report.verdict =
          "The key is valid but the account has no credit. Top up billing at console.anthropic.com.";
      else if (ping.status === 429)
        report.verdict = "Key is valid but rate limited right now. Try again shortly.";
      else if (ping.status === 404)
        report.verdict =
          "The model name was rejected. Your account may not have access to it.";
      else report.verdict = "Unexpected response — see liveTestError above.";

      return json(report);
    } catch (err) {
      report.verdict = "Could not reach the Anthropic API from this function.";
      return json(report);
    }
  }

  if (req.method !== "POST")
    return json({ error: { message: "Not found" } }, 404);

  if (gate && req.headers.get("x-fault-lab-code") !== gate) {
    return json(
      { error: { message: "Access code required", code: "access_code_required" } },
      403
    );
  }

  if (!key) {
    return json(
      {
        error: {
          message:
            "ANTHROPIC_API_KEY is not set on this site, or isn't scoped for Functions. Check it in Netlify, then trigger a new deploy.",
        },
      },
      500
    );
  }

  try {
    const upstream = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": key,
        "anthropic-version": "2023-06-01",
      },
      body: await req.text(),
    });

    return new Response(await upstream.text(), {
      status: upstream.status,
      headers: { ...CORS, "Content-Type": "application/json" },
    });
  } catch (err) {
    return json({ error: { message: "Could not reach the Anthropic API" } }, 502);
  }
};
