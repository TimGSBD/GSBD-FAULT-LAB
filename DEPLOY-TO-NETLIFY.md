# Put Fault Lab on Netlify

## Drop this one folder: `DROP-THIS-FOLDER`

Not the zip. Not the `gsbd-fault-lab` folder. The folder named
**`DROP-THIS-FOLDER`**.

That name isn't me being cute — Netlify publishes whatever folder you give it
exactly as-is, and it needs `index.html` sitting at the top level of that
folder. Drop the wrong one and you get **Page not found**, which is what
happened last time. My earlier instructions were wrong; sorry.

---

## Step 1 — Log in to Netlify first

An anonymous drop publishes files as-is with no setup. Log in before you drop.

## Step 2 — Drop it

Unzip, then drag **`DROP-THIS-FOLDER`** onto:

- **https://app.netlify.com/drop**, or
- the drop zone at the bottom of your team's **Projects** page

Updating later? Drop the same folder onto the drop zone at the bottom of that
site's **Deploys** page.

## Step 3 — Add the two settings

**Site configuration → Environment variables:**

| Key | Value |
|---|---|
| `ANTHROPIC_API_KEY` | Your key, starting `sk-ant-` |
| `ACCESS_CODE` | Any phrase, e.g. `gsbd2026` |

Then **Deploys → Trigger deploy → Deploy site**. Netlify only picks up
environment variables on a fresh deploy. Skipping this leaves you with a site
that loads but can't think.

## Step 4 — Check it before handing it out

Open `https://your-site.netlify.app/api/messages` in a browser.

Better still, open `https://your-site.netlify.app/api/messages?test=1`. That
makes one real call to Anthropic and tells you in plain words whether the key
works, with no secrets shown. You want `"verdict": "Working..."`.

If you get **Page not found** at that address, the function didn't deploy — see
below.

## Step 5 — Onto the phones

Send the link. On the phone: **Share → Add to Home Screen**. Installs with the
GS & BD logo, opens full screen.

---

## If `/api/messages` gives Page not found

The site is fine but the serverless function didn't come across. Drag-and-drop
is built for static sites, and functions on a manual drop are hit and miss —
Netlify's own recommendation for anything with functions is the CLI or Git.

Two reliable ways to fix it, both one-off:

**Option A — CLI, about two minutes.** On any machine with Node installed, in
the `gsbd-fault-lab` folder:

```bash
npx netlify-cli deploy --prod --dir=DROP-THIS-FOLDER --functions=DROP-THIS-FOLDER/netlify/functions
```

It'll ask you to log in and pick the existing site. This deploys the same files
plus the function, properly.

**Option B — Git, best long term.** Push the `gsbd-fault-lab` folder to GitHub
and link the repo in Netlify. Then any future change redeploys itself, and the
function is never in question. Worth doing once if this app is going to stick
around.

---

## "The API key was rejected"

The site and function are working — it's the key value. Find out which problem
it is in ten seconds:

```
https://your-site.netlify.app/api/messages?test=1
```

That makes one tiny real call to Anthropic and reports back what happened, with
no secrets shown. Read the `verdict` line. The usual causes, in order:

**1. The key was pasted with quotes or a line break.** The most common one by
far. Netlify stores exactly what you paste. This build now strips quotes and
whitespace automatically, so redeploying with this version may fix it on its
own. The check reports `hadQuotesOrSpaces: true` when it's cleaning something up.

**2. It isn't an API key.** It must start `sk-ant-api` and come from
**console.anthropic.com → API keys**. A key from the Claude app, a session
token, or an admin key won't work on this endpoint. The check reports
`looksLikeApiKey: false`.

**3. The key was revoked, or belongs to another account.** Generate a fresh one
in the console, paste it in, redeploy. The check shows `liveTestStatus: 401`.

**4. The account has no credit.** The key is fine but billing is empty — the
check says so plainly, and `liveTestStatus` will be 400 with a credit message.
Top up at console.anthropic.com.

**5. Scoping.** In Netlify, an environment variable can be limited to certain
scopes. If it's set to Builds only, the function can't read it. Edit the
variable and make sure all scopes, or at least Functions, are ticked.

After any change: **Deploys → Trigger deploy → Deploy site.** Editing a variable
does nothing until you redeploy.

---

## Other things that go wrong

**It keeps asking for an access code.** Check `/api/messages`. If
`accessCodeRequired` is false, the code isn't the problem. If it's true, the
code doesn't match `ACCESS_CODE` exactly — watch for trailing spaces and curly
quotes.

**"ANTHROPIC_API_KEY is not set on this site."** Missing, wrongly scoped, or
added without redeploying.

**Page loads, button does nothing.** The drop was probably anonymous. Log in and
drop again.

**Works on the laptop, not the phone.** Cached old version. Close the tab and
reopen, or remove and re-add the home screen shortcut.

## What's in the zip

| | |
|---|---|
| **`DROP-THIS-FOLDER/`** | **The built site. This is the one you drop.** |
| `src/`, `package.json`, `vite.config.js` | Source, for changing the app later |
| `netlify/`, `netlify.toml` | Function and config for a Git deploy |
| `server/proxy.js` | Same proxy as plain Node, for local dev |
| `assets/` | Logo artwork including the master vector |
| `README.md` | Full technical notes |
