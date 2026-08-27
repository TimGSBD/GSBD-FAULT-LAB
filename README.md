# Fault Lab — GS & BD Electrics

A fault-finding assistant for our electricians. The tech describes the fault in
plain words and gets back likely causes ranked by probability, plus an ordered
sequence of tests with instrument, setting, connection point and the expected
reading. Recording results narrows the diagnosis down.

Built for a phone, at a switchboard, in bad light.

---

## What's in here

```
src/App.jsx                     The whole app — one file, no framework beyond React
src/main.jsx                    Entry point
src/index.css                   Tailwind import and a few resets
netlify/functions/messages.mjs  API proxy for Netlify — keeps the key server-side
netlify.toml                    Build, routing and header config
server/proxy.js                 The same proxy as plain Node, for local dev
public/                         Home-screen icons and web manifest
assets/                         Logo artwork, including the master vector
fault_lab.artifact.jsx          The version that runs inside Claude, for reference
index.html                      Shell, with mobile web-app meta tags
```

---

## Running it locally

Needs **Node 18 or newer**.

```bash
npm install
cp .env.example .env        # then paste the Anthropic API key into .env
```

Two terminals:

```bash
npm run proxy               # terminal 1 — API proxy on :8787
npm run dev                 # terminal 2 — app on :5173
```

Open http://localhost:5173

To test on a phone on the same network, run `npm run dev -- --host` and browse
to the machine's LAN address.

---

## Quickest way to deploy: drag and drop

Drop the **`DROP-THIS-FOLDER`** folder onto https://app.netlify.com/drop while
logged in. It has `index.html` at its top level, which is what Netlify requires —
dropping the project folder instead gives a "Page not found", because the built
site lives in a subfolder.

See **DEPLOY-TO-NETLIFY.md** for the full walkthrough.

Note that drag-and-drop is built for static sites and doesn't reliably carry
serverless functions across. If `/api/messages` 404s after a drop, deploy once
with the CLI or link a Git repo — both covered in the deploy guide. Everything
except the API call works from a plain drop.

---

## Deploying to Netlify

This is the intended way to get it onto the crew's phones.

### 1. Push to a Git repo

Netlify builds from Git. Push this folder to GitHub, then in Netlify choose
**Add new site > Import an existing project** and pick the repo.

Build settings are already in `netlify.toml`, so leave them as detected:

```
Build command:      npm run build
Publish directory:  dist
Functions:          netlify/functions
```

### 2. Set the environment variables

**Site configuration > Environment variables.** Nothing works without the first
one.

| Variable | Required | Notes |
|---|---|---|
| `ANTHROPIC_API_KEY` | Yes | The key. Server-side only, never sent to a phone. |
| `ACCESS_CODE` | Strongly recommended | Any string, e.g. `gsbd-2026`. See below. |

Redeploy after adding them — Netlify bakes environment variables in at build
time.

### 3. Lock it down

A Netlify URL is public. Anyone who finds it can spend our API budget, so set
`ACCESS_CODE`. Each tech is asked for it once on their phone, then it's stored
and they never see it again. Change the value and redeploy to lock everyone out
— worth doing if a phone goes missing or someone leaves.

If you're on a paid Netlify plan you can add site-wide password protection as
well. The access code protects the expensive part either way.

### 4. Put it on the home screen

Open the site on the phone, then **Share > Add to Home Screen**. It installs
with our logo and opens full screen with no browser chrome, which is what you
want one-handed at a board.

### Local development against the Netlify setup

```bash
npm install
cp .env.example .env         # add the key
npx netlify dev              # runs the site and the function together on :8888
```

`npm run dev` plus `npm run proxy` still works if you'd rather not use the
Netlify CLI — the `server/proxy.js` file is the same logic in plain Node.

---

## Deploying somewhere else

The app is static; the API proxy is not. Run `npm run build`, serve `dist/`, and
run `server/proxy.js` alongside it under pm2 or systemd, with the web server
routing `/api/messages` to it. Put the whole thing behind a login.

### Diagnosing a deployment

`GET /api/messages` returns a config check with no secrets: whether the API key
is set, whether it has the right shape, and whether an access code is required.
Open it in a browser before digging into anything else.

The function deliberately answers a bad access code with **403** and the code
`access_code_required`, never 401. Anthropic uses 401 for a rejected API key, so
if both used 401 the app couldn't tell a key problem from a code problem — and
the tech would sit there retyping a code that was never wrong. If you touch this
function, keep those two apart.

### The key

`ANTHROPIC_API_KEY` is read server-side only and never reaches the browser. Do
not move the fetch back to `api.anthropic.com` directly — that would ship the
key to every phone running the app.

---

## Settings the office controls

Both live behind the gear icon and save to the device.

**House rules** — text that goes into every diagnosis. It ships pre-loaded with
our licences, the Essential Energy and Level 2 ASP position, Essential
Connections, BCNSW eCert, AroFlo, our usual site types, and the gear we carry
(GoodWe, Sigenergy, Alpha ESS, Danfoss FC 51, Allen-Bradley, Carlo Gavazzi,
Pierlite). Add site-specific quirks here and the test sequences will follow
them. If sequences come back too generic, this is where to fix it.

**Video sources** — words appended to every "Watch how" search. Leave blank for
anything, or use it to steer apprentices toward sources we trust.

---

## Australian standards

The model is anchored to AS/NZS values, not UK or US ones. This matters: the UK
dropped the mandatory 5× RCD test in 2022 and we still use it, so an unanchored
answer will quietly hand back the wrong figures. Baked in:

| Item | Value |
|---|---|
| Supply | 230 V a.c., 400 V between phases, 216–253 V permissible (AS 60038) |
| Insulation resistance | 500 V d.c., min 1 MΩ (AS/NZS 3000 cl 8.3.6) |
| Consumer mains IR | ≥ 50 MΩ (NSW Service and Installation Rules cl 1.5.3.1) |
| Earth continuity | ≤ 0.5 Ω earthing conductor, ≤ 1 Ω appliance (AS/NZS 3760) |
| Earth fault loop | Zs for 0.4 s final subcircuits, 5 s submains (Table 8.1) |
| RCD 30 mA | no trip at 15 mA; ≤300 ms at 30 mA; ≤150 ms at 60 mA; ≤40 ms at 150 mA (AS/NZS 3017) |

Specialist work references AS/NZS 5033, 4777, 5139, 3760, 2293, 61439, 60079
and AS/CA S009. Each test card shows the clause it sits under, and that clause
carries through to the AroFlo note.

---

## Job notes

"Copy AroFlo note" puts a formatted report on the clipboard: job number, date,
technician, site, fault reported, assessment, every test performed with its
clause and result, what was found, and the CCEW flag. Paste straight into the
task in AroFlo.

---

## Design notes for whoever picks this up next

- **Red means live.** Nothing else in the interface may use it, which is why our
  brand red appears only in the logo and the meter readouts use instrument amber.
- The circuit status band is deliberately red until someone taps to confirm
  isolation. Don't make it default to safe.
- Video links are searches, not fixed URLs. Generated video IDs would 404, and a
  dead link at a switchboard is worse than no link.

---

## Known limits

- Guidance only, for licensed electricians. It does not replace AS/NZS 3000, the
  manufacturer's data, or judgement on site.
- History and settings save to the device, not to an account. Clearing browser
  data clears them, and each tech's house rules are their own copy. If we want
  one shared rule set across the crew, that needs a backend.
- The access code is a gate, not real authentication. It stops a stranger who
  finds the URL; it won't stop someone we've given the code to from sharing it.
- No offline mode. It needs signal to build a sequence, which is a real
  constraint in some of the sheds we work in.
