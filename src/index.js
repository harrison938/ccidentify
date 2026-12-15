/**
 * ChargeSecured CRM — ccidentify.com
 * Single-file Cloudflare Worker: serves the app and its API from the CRM's D1 database.
 *
 * Bindings (Worker → Settings):
 *   DB              D1 database binding → the "crm" database
 *   TEAM_PASSCODE   Secret — the passcode the team signs in with
 *   SESSION_SECRET  Secret — any long random string (signs login sessions)
 *   ALLOWED_DOMAIN  Optional variable — defaults to chargesecured.com
 *   TEAM_EMAILS     Optional variable — comma-separated allowlist; overrides ALLOWED_DOMAIN
 *
 * Tabs: Merchant Pipeline, Investor Relations, Advisors, Integrations.
 */
// Shared field definitions — used by the server (whitelists) and sent to the browser (forms, tables).
const TEAM = [
  { name: "Harrison", color: "#2F5D8C" },
  { name: "Cortland", color: "#7A4E9C" },
  { name: "Venkata",  color: "#1E7F6E" },
  { name: "Max",      color: "#A2621B" },
  { name: "Tim",      color: "#3B7A2E" },
  { name: "Jason",    color: "#9C3B5E" },
  { name: "Jared",    color: "#4A5B70" },
  { name: "Neel",     color: "#2C7FA8" },
  { name: "AI Agent", color: "#B3122E" },
];

const TEAM_NAMES = TEAM.map(t => t.name);
const LEVELS = ["High", "Medium", "Low"];
const YESNO = ["Yes", "No"];

const STAGES = [
  "Needs Contact", "Contacted", "Meeting Set", "Demo", "Proposal Sent",
  "Sent LOI", "Negotiating", "Onboarding", "Won", "Lost",
];

const KINDS = {
  merchants: {
    table: "merchants", act: "activity", fk: "merchant_id", title: "merchant",
    singular: "merchant", label: "Merchant Pipeline", sub: "Leads, referrals and outreach",
    sections: [
      ["Business", [
        { k: "merchant", l: "Merchant name", t: "text", req: true, w: 2 },
        { k: "industry", l: "Industry", t: "text" },
        { k: "biz_type", l: "Sells", t: "select", o: ["In person", "Online", "Both"] },
        { k: "city", l: "City", t: "text" },
        { k: "state", l: "State", t: "text" },
        { k: "processor", l: "Payment processor", t: "text", w: 2 },
      ]],
      ["Contact", [
        { k: "contact_name", l: "Contact name", t: "text" },
        { k: "contact_title", l: "Title", t: "text" },
        { k: "contact_email", l: "Email", t: "email" },
        { k: "contact_phone", l: "Phone", t: "tel" },
      ]],
      ["Pipeline", [
        { k: "status", l: "Stage", t: "select", o: STAGES },
        { k: "interest", l: "Interest", t: "select", o: LEVELS },
        { k: "rep", l: "Owner", t: "select", o: TEAM_NAMES },
        { k: "contact_priority", l: "Priority", t: "select", o: LEVELS },
        { k: "lead_source", l: "Lead source", t: "select", o: ["Referral", "Outbound", "Inbound", "Event", "AI Agent"] },
        { k: "referred_by", l: "Referred by", t: "text" },
        { k: "referrer_name", l: "Referrer name", t: "text" },
        { k: "commission_rate", l: "Referral commission (%)", t: "number" },
      ]],
      ["Outreach", [
        { k: "last_contact", l: "Last contact", t: "date" },
        { k: "last_contacted_by", l: "Contacted by", t: "select", o: TEAM_NAMES },
        { k: "contact_method", l: "Method", t: "select", o: ["Call", "Text", "Email", "In person", "LinkedIn"] },
        { k: "next_followup", l: "Next follow-up", t: "date" },
      ]],
      ["Economics", [
        { k: "volume", l: "Card volume ($)", t: "money" },
        { k: "tx_count", l: "Transactions", t: "number" },
        { k: "revenue", l: "Revenue ($)", t: "money" },
        { k: "rate", l: "Processing rate (%)", t: "number" },
        { k: "cb_count", l: "Chargebacks", t: "number" },
        { k: "cb_level", l: "Chargeback level", t: "select", o: LEVELS },
        { k: "revenue_note", l: "Revenue note", t: "text", w: 2 },
      ]],
      ["Notes", [
        { k: "notes", l: "Notes", t: "textarea", w: 2 },
      ]],
    ],
  },
  investors: {
    table: "investors", act: "investor_activity", fk: "investor_id", title: "name",
    singular: "investor", label: "Investor Relations", sub: "Prospects, terms and closing",
    sections: [
      ["Investor", [
        { k: "name", l: "Name", t: "text", req: true, w: 2 },
        { k: "email", l: "Email", t: "email" },
        { k: "phone", l: "Phone", t: "tel" },
        { k: "industry", l: "Industry", t: "text" },
        { k: "nationality", l: "Nationality", t: "text" },
        { k: "source", l: "Source", t: "text", w: 2 },
      ]],
      ["Terms", [
        { k: "intended", l: "Intended investment ($)", t: "money" },
        { k: "valuation", l: "Valuation ($)", t: "money" },
        { k: "val_type", l: "Valuation basis", t: "select", o: ["Pre-money", "Post-money", "SAFE"] },
        { k: "agreement", l: "Instrument", t: "select", o: ["SAFE", "Equity", "Convertible note"] },
        { k: "board_seats", l: "Board seats", t: "select", o: YESNO },
        { k: "board_count", l: "Number of seats", t: "number" },
        { k: "strategic", l: "Strategic value", t: "number" },
      ]],
      ["Relationship", [
        { k: "interest", l: "Interest", t: "select", o: LEVELS },
        { k: "first_contact", l: "First contact", t: "date" },
        { k: "last_contact", l: "Last contact", t: "date" },
        { k: "next_contact", l: "Next contact", t: "date" },
        { k: "next_steps", l: "Next steps", t: "textarea", w: 2 },
      ]],
      ["Closing", [
        { k: "wire_info_sent", l: "Wire instructions sent", t: "date" },
        { k: "check_received", l: "Check received", t: "date" },
        { k: "wire_sent", l: "Wire received", t: "date" },
        { k: "is_client", l: "Also a client", t: "select", o: YESNO },
        { k: "later_round", l: "Later round", t: "select", o: YESNO },
        { k: "not_interested", l: "Passed", t: "select", o: YESNO },
      ]],
    ],
  },
};

for (const k of Object.values(KINDS)) k.fields = k.sections.flatMap(s => s[1]);


const COOKIE = "cs_crm";
const SESSION_HOURS = 12;
const enc = new TextEncoder();

const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers },
  });

const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const b64uStr = (s) => b64u(enc.encode(s));
const fromB64u = (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0)));

async function hmac(secret, data) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64u(await crypto.subtle.sign("HMAC", key, enc.encode(data)));
}
async function sha(s) { return b64u(await crypto.subtle.digest("SHA-256", enc.encode(s))); }
function safeEq(a, b) {
  if (a.length !== b.length) return false;
  let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

const secretOf = (env) => env.SESSION_SECRET || env.TEAM_PASSCODE || "";

function displayName(email) {
  const byEmail = TEAM.find(t => t.email && t.email.toLowerCase() === String(email).toLowerCase());
  if (byEmail) return byEmail.name;
  const local = email.split("@")[0].split(/[._+-]/)[0];
  const hit = TEAM.find(t => t.name.toLowerCase() === local.toLowerCase());
  return hit ? hit.name : local.charAt(0).toUpperCase() + local.slice(1);
}

async function readSession(req, env) {
  const c = req.headers.get("cookie") || "";
  const m = c.match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`));
  if (!m || !secretOf(env)) return null;
  const [p, sig] = m[1].split(".");
  if (!p || !sig) return null;
  if (!safeEq(await hmac(secretOf(env), p), sig)) return null;
  try {
    const s = JSON.parse(fromB64u(p));
    return s.x > Date.now() ? s : null;
  } catch { return null; }
}

async function login(req, env) {
  const ip = req.headers.get("cf-connecting-ip") || "local";
  const now = Date.now(), windowStart = now - 15 * 60 * 1000;
  const recent = await env.DB.prepare("SELECT COUNT(*) n FROM attempts WHERE ip = ? AND at > ?").bind(ip, windowStart).first();
  if ((recent?.n || 0) >= 8) return json({ error: "Too many sign-in attempts. Wait 15 minutes and try again." }, 429);

  let body; try { body = await req.json(); } catch { return json({ error: "Invalid request." }, 400); }
  const email = String(body.email || "").trim().toLowerCase();
  const code = String(body.passcode || "");
  if (!env.TEAM_PASSCODE) return json({ error: "Sign-in isn't configured yet. Add the TEAM_PASSCODE secret to this Worker." }, 503);

  const allow = (env.TEAM_EMAILS || "").split(",").map(s => s.trim().toLowerCase()).filter(Boolean);
  const domain = (env.ALLOWED_DOMAIN || "chargesecured.com").toLowerCase();
  const emailOk = /^[^@\s]+@[^@\s]+$/.test(email) && (allow.length ? allow.includes(email) : email.endsWith("@" + domain));
  await loadTeam(env).catch(() => {});
  const dirRow = emailOk ? await directoryRowByEmail(env, email) : null;
  if (dirRow && /^no$/i.test(dirRow.active || "")) return json({ error: "Your access to the CRM is turned off. Ask Harrison to turn it back on." }, 403);
  const personal = emailOk ? await personalHash(env, email) : null;
  const codeOk = personal ? await verifyPw(code, personal) : safeEq(await sha(code), await sha(env.TEAM_PASSCODE));

  if (!emailOk || !codeOk) {
    await env.DB.batch([
      env.DB.prepare("INSERT INTO attempts (ip, at) VALUES (?, ?)").bind(ip, now),
      env.DB.prepare("DELETE FROM attempts WHERE at < ?").bind(now - 24 * 3600 * 1000),
    ]);
    return json({ error: emailOk ? "That password isn't right. Ask Harrison if you need a new one." : "Use your ChargeSecured work email." }, 401);
  }
  const payload = b64uStr(JSON.stringify({ e: email, n: displayName(email), x: now + SESSION_HOURS * 3600 * 1000 }));
  const token = `${payload}.${await hmac(secretOf(env), payload)}`;
  return json({ ok: true, name: displayName(email) }, 200, {
    "set-cookie": `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_HOURS * 3600}`,
  });
}

let readyChecked = false;
async function ensureTables(env) {
  if (readyChecked) return;
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS investor_activity(
    id INTEGER PRIMARY KEY AUTOINCREMENT, investor_id INTEGER, "by" TEXT, at TEXT, text TEXT)`).run();
  readyChecked = true;
}

function clean(field, v) {
  if (v === undefined) return undefined;
  if (MULTI_TYPES.has(field.t)) return normMulti(field.t, v);
  if (field.t === "url") {
    let s = String(v ?? "").trim().slice(0, 2000);
    if (s && !/^[a-z][a-z0-9+.-]*:/i.test(s) && /\./.test(s)) s = "https://" + s;
    return s;
  }
  if (field.t === "money" || field.t === "number") {
    const s = String(v ?? "").replace(/[$,%\s]/g, "");
    if (s === "") return null;
    const n = Number(s);
    return Number.isFinite(n) ? n : null;
  }
  return String(v ?? "").trim().slice(0, 20000);
}
const show = (v) => (v === null || v === undefined || v === "" ? "—" : String(v));

async function api(req, env, url, me) {
  const parts = url.pathname.split("/").filter(Boolean).slice(1); // [v2, kind, id, sub]
  const kind = KINDS[parts[1]];
  if (!kind) return json({ error: "Not found" }, 404);
  await ensureTables(env);
  const { table, act, fk } = kind;
  if (kind.canRead && !kind.canRead(me)) return json({ error: kind.readDenied || "You don't have access to this." }, 403);
  if (req.method !== "GET" && kind.canWrite && !kind.canWrite(me)) return json({ error: kind.denied || "You don't have access to change this." }, 403);
  const id = parts[2] ? Number(parts[2]) : null;
  const sub = parts[3];
  const now = new Date().toISOString();
  const byField = Object.fromEntries(kind.fields.map(f => [f.k, f]));

  if (!id) {
    if (req.method === "GET") {
      if (table === "merchants") await importAgentLeads(env).catch(() => {});
      const { results } = await env.DB.prepare(`SELECT * FROM ${table}${kind.where ? " WHERE " + kind.where : ""} ORDER BY COALESCE(updated_at, created_at) DESC`).all();
      const vis = kind.visible ? results.filter(r => kind.visible(r, me)) : results;
      return json({ rows: kind.scrub ? vis.map(r => kind.scrub(r, me)) : vis });
    }
    if (req.method === "POST") {
      const body = await req.json();
      if (kind.guard) { const g = kind.guard(me, body, null); if (g) return json({ error: g }, 403); }
      const cols = [], vals = [];
      for (const f of kind.fields) {
        const v = clean(f, body[f.k]);
        if (v !== undefined && v !== "" && v !== null) { cols.push(f.k); vals.push(v); }
      }
      if (!cols.includes(kind.title)) return json({ error: `Add a ${kind.singular} name first.` }, 400);
      const extra = kind.table === "merchants" ? ["added_by", "entered_by", "created_at", "updated_by", "updated_at"] : ["added_by", "created_at", "updated_by", "updated_at"];
      const extraVals = kind.table === "merchants" ? [me.n, me.n, now, me.n, now] : [me.n, now, me.n, now];
      for (const [c, v] of Object.entries(kind.scope || {})) { const i = cols.indexOf(c); if (i >= 0) vals[i] = v; else { cols.push(c); vals.push(v); } }
      const all = [...cols, ...extra];
      const res = await env.DB.prepare(`INSERT INTO ${table} (${all.join(",")}) VALUES (${all.map(() => "?").join(",")})`)
        .bind(...vals, ...extraVals).run();
      const newId = res.meta.last_row_id;
      await env.DB.prepare(`INSERT INTO ${act} (${fk}, "by", at, text) VALUES (?, ?, ?, ?)`).bind(newId, me.n, now, "Record created").run();
      const row = await env.DB.prepare(`SELECT * FROM ${table} WHERE id = ?`).bind(newId).first();
      const after = await afterSave(env, url, kind, parts[1], row, null, me);
      return json({ row: after.row, slack: after.slack }, 201);
    }
    return json({ error: "Method not allowed" }, 405);
  }

  const current = await env.DB.prepare(`SELECT * FROM ${table} WHERE id = ?`).bind(id).first();
  if (!current) return json({ error: "This record no longer exists. It may have been deleted by a teammate." }, 404);
  if (kind.match && !kind.match(current)) {
    const other = Object.entries(KINDS).find(([, v]) => v !== kind && v.table === kind.table && v.match && v.match(current));
    return json({ error: `This record was moved to ${other ? other[1].label : "another tab"}. Refresh to see it there.`, moved: other ? other[0] : null }, 409);
  }
  if (kind.visible && !kind.visible(current, me)) return json({ error: "This record isn't available to you." }, 404);
  if (sub === "share") return req.method === "POST" ? shareRecord(env, url, kind, parts[1], current, req, me) : json({ error: "Method not allowed" }, 405);
  if (sub === "action") return req.method === "POST" ? runAction(env, url, kind, parts[1], current, parts[4], me) : json({ error: "Method not allowed" }, 405);

  if (sub === "activity") {
    if (req.method === "GET") {
      const { results } = await env.DB.prepare(`SELECT id, "by" AS by, at, text FROM ${act} WHERE ${fk} = ? ORDER BY id DESC LIMIT 500`).bind(id).all();
      return json({ items: results });
    }
    if (req.method === "POST") {
      const { text } = await req.json();
      const t = String(text || "").trim().slice(0, 5000);
      if (!t) return json({ error: "Write a note first." }, 400);
      await env.DB.batch([
        env.DB.prepare(`INSERT INTO ${act} (${fk}, "by", at, text) VALUES (?, ?, ?, ?)`).bind(id, me.n, now, "Note: " + t),
        env.DB.prepare(`UPDATE ${table} SET updated_by = ?, updated_at = ? WHERE id = ?`).bind(me.n, now, id),
      ]);
      return json({ ok: true, updated_at: now });
    }
    return json({ error: "Method not allowed" }, 405);
  }

  if (req.method === "PATCH") {
    const body = await req.json();
    if (kind.guard) { const g = kind.guard(me, body.changes || {}, current); if (g) return json({ error: g }, 403); }
    if (body._v !== undefined && (current.updated_at || "") !== (body._v || "")) {
      return json({ error: `${current.updated_by || "A teammate"} changed this record while you were editing. Your edits are kept — review and save again.`, row: kind.scrub ? kind.scrub(current, me) : current }, 409);
    }
    const sets = [], vals = [], log = [];
    for (const [k, raw] of Object.entries(body.changes || {})) {
      const f = byField[k]; if (!f) continue;
      const v = clean(f, raw);
      const before = current[k] ?? null;
      if ((before ?? "") === (v ?? "")) continue;
      if (k === kind.title && !v) return json({ error: `The ${kind.singular} name can't be empty.` }, 400);
      sets.push(`${k} = ?`); vals.push(v);
      log.push(`${k}: ${showF(f, before)} → ${showF(f, v)}`);
    }
    if (!sets.length) return json({ row: kind.scrub ? kind.scrub(current, me) : current });
    const stmts = [env.DB.prepare(`UPDATE ${table} SET ${sets.join(", ")}, updated_by = ?, updated_at = ? WHERE id = ?`).bind(...vals, me.n, now, id)];
    for (const line of log) stmts.push(env.DB.prepare(`INSERT INTO ${act} (${fk}, "by", at, text) VALUES (?, ?, ?, ?)`).bind(id, me.n, now, line));
    await env.DB.batch(stmts);
    const row = await env.DB.prepare(`SELECT * FROM ${table} WHERE id = ?`).bind(id).first();
    const after = await afterSave(env, url, kind, parts[1], row, current, me);
    return json({ row: after.row, slack: after.slack });
  }

  if (req.method === "DELETE") {
    await env.DB.batch([
      env.DB.prepare(`DELETE FROM ${act} WHERE ${fk} = ?`).bind(id),
      env.DB.prepare(`DELETE FROM ${table} WHERE id = ?`).bind(id),
    ]);
    return json({ ok: true });
  }
  return json({ error: "Method not allowed" }, 405);
}

/* ---------- AI Agent leads → Merchant Pipeline ----------
 * If the lead agent's agent_merchants table lives in this database, each new lead is copied
 * once into merchants (owner AI Agent, stage Needs Contact). The agent's table is never changed;
 * crm_agent_imports remembers which leads were already brought in. */
const normName = (s) => String(s || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
  .replace(/&/g, " and ").replace(/[^a-z0-9 ]+/g, " ")
  .replace(/\b(llc|inc|incorporated|co|corp|corporation|company|ltd|the)\b/g, " ").replace(/\s+/g, " ").trim();
let lastImport = 0;
async function importAgentLeads(env) {
  if (Date.now() - lastImport < 20000) return;
  lastImport = Date.now();
  const has = await env.DB.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='agent_merchants'").first();
  if (!has) return;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS crm_agent_imports(agent_id TEXT PRIMARY KEY, merchant_id INTEGER, imported_at TEXT)").run();
  const { results } = await env.DB.prepare(`SELECT a.id, a.business_name, a.data, a.created_at FROM agent_merchants a
    LEFT JOIN crm_agent_imports i ON i.agent_id = a.id WHERE i.agent_id IS NULL ORDER BY a.created_at LIMIT 40`).all();
  if (!results.length) return;
  const existing = new Map();
  const { results: names } = await env.DB.prepare("SELECT id, merchant FROM merchants").all();
  for (const r of names) existing.set(normName(r.merchant), r.id);
  const now = new Date().toISOString();
  for (const a of results) {
    let d = {}; try { d = JSON.parse(a.data || "{}"); } catch {}
    const name = d.business_name || a.business_name;
    const dupe = existing.get(normName(name));
    if (dupe) {
      await env.DB.prepare("INSERT OR IGNORE INTO crm_agent_imports VALUES (?, ?, ?)").bind(a.id, dupe, now).run();
      continue;
    }
    const cap = (v) => v ? String(v).charAt(0).toUpperCase() + String(v).slice(1).toLowerCase() : null;
    const num = (v) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v))) ? null : Number(v);
    const contacts = Array.isArray(d.additional_contacts) ? d.additional_contacts.filter(c => c && c.name)
      .map(c => [c.name, c.title, c.email, c.direct_phone].filter(Boolean).join(", ")) : [];
    const lines = [
      d.next_step && `Next step: ${d.next_step}`,
      d.website && `Website: ${d.website}`,
      d.business_description && `About: ${d.business_description}`,
      d.fit_score != null && `Fit score: ${d.fit_score}/100${d.fit_reasons ? ` (${d.fit_reasons})` : ""}`,
      d.suggested_pitch_angle && `Suggested pitch: ${d.suggested_pitch_angle}`,
      d.chargeback_risk_level && `Chargeback risk: ${d.chargeback_risk_level}${d.chargeback_risk_factors ? ` (${d.chargeback_risk_factors})` : ""}`,
      d.customer_dispute_signals && `Dispute signals: ${d.customer_dispute_signals}`,
      (d.card_brands || d.card_evidence) && `Cards: ${[d.card_brands, d.card_evidence].filter(Boolean).join(" — ")}`,
      d.legal_name && `Legal name: ${d.legal_name}`,
      d.street_address && `Address: ${[d.street_address, d.city, d.state, d.zip].filter(Boolean).join(", ")}`,
      d.legitimacy_check && `Legitimacy review: ${d.legitimacy_check}`,
      contacts.length && `Other contacts: ${contacts.join("; ")}`,
      [d.linkedin_company_url, d.instagram_url, d.facebook_url].some(Boolean) && `Social: ${[d.linkedin_company_url, d.instagram_url, d.facebook_url].filter(Boolean).join(" ")}`,
      d.sources && `Sources: ${d.sources}`,
    ].filter(Boolean);
    const rev = [d.revenue_range, d.revenue_basis && `basis: ${d.revenue_basis}`, d.est_monthly_card_volume_usd && "card volume is an estimated monthly figure"].filter(Boolean).join("; ");
    const row = {
      merchant: String(name || "Unnamed merchant").slice(0, 300), city: d.city || null, state: d.state || null,
      biz_type: { brick_and_mortar: "In person", online: "Online", both: "Both" }[d.channel] || null,
      industry: [d.industry, d.sub_industry].filter(Boolean).join(" — ") || null,
      rep: "AI Agent", status: "Needs Contact", lead_source: "AI Agent",
      contact_name: d.primary_contact_name || null, contact_title: d.primary_contact_title || null,
      contact_email: d.primary_contact_email || d.general_email || null, contact_phone: d.primary_contact_phone || d.business_phone || null,
      processor: d.payment_processor || null, revenue: num(d.est_annual_revenue_usd), volume: num(d.est_monthly_card_volume_usd),
      cb_level: cap(d.chargeback_risk_level), revenue_note: rev || null, notes: lines.join("\n") || null,
      added_by: "AI Agent", entered_by: "AI Agent", created_at: a.created_at || now, updated_by: "AI Agent", updated_at: a.created_at || now,
    };
    const cols = Object.keys(row);
    const res = await env.DB.prepare(`INSERT INTO merchants (${cols.join(",")}) VALUES (${cols.map(() => "?").join(",")})`).bind(...Object.values(row)).run();
    const mid = res.meta.last_row_id;
    existing.set(normName(name), mid);
    await env.DB.batch([
      env.DB.prepare(`INSERT INTO activity (merchant_id, "by", at, text) VALUES (?, ?, ?, ?)`).bind(mid, "AI Agent", row.created_at, "Lead researched and added by the AI Agent"),
      env.DB.prepare("INSERT OR IGNORE INTO crm_agent_imports VALUES (?, ?, ?)").bind(a.id, mid, now),
    ]);
  }
}

const SECURITY_HEADERS = {
  "content-security-policy": "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  "x-frame-options": "DENY",
  "x-content-type-options": "nosniff",
  "referrer-policy": "same-origin",
  "permissions-policy": "camera=(), microphone=(), geolocation=()",
};

const PAGE = "<!doctype html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">\n<meta name=\"robots\" content=\"noindex,nofollow\">\n<title>ChargeSecured | Client Relationship Platform</title>\n<link rel=\"preconnect\" href=\"https://fonts.googleapis.com\">\n<link rel=\"preconnect\" href=\"https://fonts.gstatic.com\" crossorigin>\n<link href=\"https://fonts.googleapis.com/css2?family=Host+Grotesk:wght@300;400;500;600&display=swap\" rel=\"stylesheet\">\n<link rel=\"icon\" href=\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 26 30'%3E%3Cpath d='M13 1.5 2.5 5.2v8.6c0 6.8 4.4 11.9 10.5 14.7 6.1-2.8 10.5-7.9 10.5-14.7V5.2Z' fill='%230F1B2D'/%3E%3Crect x='7' y='10.5' width='12' height='8' rx='1.5' fill='%23B3122E'/%3E%3C/svg%3E\">\n<style>:root{\n  --ink:#0F1B2D; --ink-2:#17263B; --ink-line:#24354D; --ink-text:#C9D3E0; --ink-muted:#7F8DA3;\n  --paper:#F5F6F8; --surface:#FFFFFF; --sunk:#F0F2F5; --line:#E1E5EB; --line-2:#CDD3DC;\n  --text:#152031; --muted:#667386; --faint:#98A2B1;\n  --blue:#2F5D8C; --blue-soft:#E8EFF7; --red:#B3122E; --red-soft:#FBEDEF;\n  --green:#1E7458; --green-soft:#E6F3EE; --amber:#9A6200; --amber-soft:#FBF2E1;\n  --shadow:0 1px 2px rgba(16,27,45,.06),0 8px 24px rgba(16,27,45,.08);\n  --r:6px; --font:\"Host Grotesk\",-apple-system,BlinkMacSystemFont,\"Segoe UI\",Roboto,Helvetica,Arial,sans-serif;\n  color-scheme:light;\n}\n:root[data-theme=\"dark\"]{\n  --ink:#0A121E; --ink-2:#111C2B; --ink-line:#1F2C3E;\n  --paper:#0D1520; --surface:#131D2A; --sunk:#0F1824; --line:#223044; --line-2:#2E3F57;\n  --text:#E4E9F0; --muted:#94A1B3; --faint:#66748A;\n  --blue:#7EA6D3; --blue-soft:#1A2B40; --red:#E35A6E; --red-soft:#2E1820;\n  --green:#5FBF98; --green-soft:#14291F; --amber:#E0A84A; --amber-soft:#2B2213;\n  --shadow:0 1px 2px rgba(0,0,0,.3),0 10px 30px rgba(0,0,0,.35);\n  color-scheme:dark;\n}\n*{box-sizing:border-box}\n[hidden]{display:none!important}\nhtml,body{height:100%;margin:0}\nbody{font:14px/1.45 var(--font);color:var(--text);background:var(--paper);-webkit-font-smoothing:antialiased;font-feature-settings:\"tnum\" 1}\nbutton,input,select,textarea{font:inherit;color:inherit}\nbutton{cursor:pointer}\n:focus-visible{outline:2px solid var(--blue);outline-offset:2px}\n.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}\n.num{text-align:right;font-variant-numeric:tabular-nums}\n\n/* ---------- Wordmark ---------- */\n.mark{display:flex;align-items:center;gap:10px;color:#fff;text-decoration:none}\n.mark svg{flex:none}\n.mark b{font-weight:600;font-size:16px;letter-spacing:-.01em}\n.mark small{display:block;font-size:11.5px;color:var(--ink-muted);font-weight:400;letter-spacing:0}\n\n/* ---------- Sign in ---------- */\n.login{display:grid;grid-template-columns:minmax(320px,44%) 1fr;min-height:100%}\n.login-side{background:var(--ink);color:#fff;padding:40px 48px;display:flex;flex-direction:column;justify-content:space-between;position:relative;overflow:hidden}\n.login-side h1{font-weight:300;font-size:clamp(30px,3.4vw,46px);line-height:1.08;letter-spacing:-.025em;margin:0;max-width:16ch}\n.login-side h1 strong{font-weight:600;display:block}\n.login-side p{color:var(--ink-muted);margin:0;font-size:13px}\n.login-side .grid{position:absolute;inset:auto -40px -60px auto;width:420px;height:420px;opacity:.5;pointer-events:none}\n.login-main{display:flex;align-items:center;justify-content:center;padding:40px 24px}\n.login-form{width:100%;max-width:360px}\n.login-form h2{font-size:24px;font-weight:600;letter-spacing:-.015em;margin:0 0 6px}\n.login-form .lede{color:var(--muted);margin:0 0 28px}\n.field{display:flex;flex-direction:column;gap:6px;margin-bottom:16px}\n.field label{font-size:12.5px;color:var(--muted);font-weight:500}\n.input{height:40px;border:1px solid var(--line-2);border-radius:var(--r);background:var(--surface);padding:0 12px;width:100%;transition:border-color .12s,box-shadow .12s}\n.input:hover{border-color:var(--faint)}\n.input:focus{outline:none;border-color:var(--blue);box-shadow:0 0 0 3px var(--blue-soft)}\nselect.input{appearance:none;padding-right:30px;background-image:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6'%3E%3Cpath d='M1 1l4 4 4-4' stroke='%23889' fill='none' stroke-width='1.5'/%3E%3C/svg%3E\");background-repeat:no-repeat;background-position:right 12px center}\ntextarea.input{height:auto;min-height:88px;padding:10px 12px;resize:vertical;line-height:1.5}\n.err{color:var(--red);font-size:13px;min-height:20px;margin:-4px 0 12px}\n\n/* ---------- Buttons ---------- */\n.btn{height:34px;padding:0 14px;border-radius:var(--r);border:1px solid var(--line-2);background:var(--surface);display:inline-flex;align-items:center;gap:8px;font-weight:500;font-size:13.5px;white-space:nowrap}\n.btn:hover{background:var(--sunk)}\n.btn.primary{background:var(--ink);border-color:var(--ink);color:#fff}\n:root[data-theme=\"dark\"] .btn.primary{background:var(--blue);border-color:var(--blue);color:#0A121E}\n.btn.primary:hover{filter:brightness(1.15)}\n.btn.primary:disabled{opacity:.4;cursor:default;filter:none}\n.btn.danger{color:var(--red);border-color:transparent;background:transparent}\n.btn.danger:hover{background:var(--red-soft)}\n.btn.ghost{border-color:transparent;background:transparent}\n.btn.ghost:hover{background:var(--sunk)}\n.btn.lg{height:40px;width:100%;justify-content:center;font-size:14px}\n.kbd{font-size:11px;color:var(--faint);border:1px solid var(--line);border-radius:4px;padding:0 5px;line-height:17px;font-weight:500}\n.btn.primary .kbd{color:rgba(255,255,255,.6);border-color:rgba(255,255,255,.25)}\n.icon-btn{width:32px;height:32px;display:inline-flex;align-items:center;justify-content:center;border-radius:var(--r);border:0;background:transparent;color:var(--muted)}\n.icon-btn:hover{background:var(--sunk);color:var(--text)}\n.icon-btn:disabled{opacity:.3;cursor:default;background:none}\n\n/* ---------- App shell ---------- */\n.app{display:grid;grid-template-columns:248px 1fr;height:100vh}\n.rail{background:var(--ink);color:var(--ink-text);display:flex;flex-direction:column;padding:20px 12px 14px;overflow-y:auto}\n.rail .mark{padding:0 8px 22px;border-bottom:1px solid var(--ink-line);margin-bottom:16px}\n.rail h3{font-size:12px;font-weight:500;color:var(--ink-muted);margin:18px 10px 6px}\n.nav{display:flex;align-items:center;gap:10px;width:100%;border:0;background:transparent;color:var(--ink-text);padding:8px 10px;border-radius:var(--r);text-align:left;font-size:14px}\n.nav:hover{background:var(--ink-2);color:#fff}\n.nav[aria-current=\"true\"]{background:var(--ink-2);color:#fff;box-shadow:inset 2px 0 0 var(--red)}\n.nav .count{margin-left:auto;font-size:12px;color:var(--ink-muted)}\n.nav svg{opacity:.75;flex:none}\n.team{display:flex;flex-wrap:wrap;gap:4px 10px;padding:2px 10px}\n.team span{display:inline-flex;align-items:center;gap:6px;font-size:12.5px;color:var(--ink-text)}\n.team i,.dot{width:8px;height:8px;border-radius:50%;display:inline-block;flex:none}\n.rail-foot{margin-top:auto;padding:14px 10px 0;border-top:1px solid var(--ink-line);display:flex;align-items:center;gap:10px}\n.rail-foot .who{font-size:13px;color:#fff;line-height:1.2;flex:1;min-width:0}\n.rail-foot .who small{display:block;color:var(--ink-muted);font-size:11.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.rail-foot .icon-btn{color:var(--ink-muted);flex:none}\n.rail-foot .icon-btn:hover{background:var(--ink-2);color:#fff}\n\n.main{display:flex;flex-direction:column;min-width:0;height:100vh}\n.head{padding:22px 28px 0;background:var(--surface);border-bottom:1px solid var(--line)}\n.title-row{display:flex;align-items:flex-end;gap:16px;flex-wrap:wrap}\n.title-row h1{font-size:24px;font-weight:600;letter-spacing:-.02em;margin:0;line-height:1.15}\n.title-row .sub{color:var(--muted);font-size:13px;margin-top:2px}\n.title-row .actions{margin-left:auto;display:flex;gap:8px}\n\n.kpis{display:flex;margin:20px 0 0;border-top:1px solid var(--line)}\n.kpi{padding:14px 24px 16px 0;margin-right:24px;border-right:1px solid var(--line);min-width:0}\n.kpi:last-child{border-right:0}\n.kpi .v{font-size:22px;font-weight:500;letter-spacing:-.02em;line-height:1.1;white-space:nowrap}\n.kpi .l{font-size:12.5px;color:var(--muted);margin-top:3px;white-space:nowrap}\n.kpi.alert .v{color:var(--red)}\n.kpi button{all:unset;cursor:pointer;display:block;border-radius:4px}\n.kpi button:hover .l{color:var(--text);text-decoration:underline}\n.kpi button:focus-visible{outline:2px solid var(--blue);outline-offset:4px}\n\n.toolbar{display:flex;align-items:center;gap:8px;padding:12px 28px;background:var(--surface);border-bottom:1px solid var(--line);flex-wrap:wrap}\n.search{position:relative;flex:0 1 300px}\n.search svg{position:absolute;left:10px;top:50%;transform:translateY(-50%);color:var(--faint)}\n.search .input{height:34px;padding-left:32px;padding-right:30px}\n.search .kbd{position:absolute;right:8px;top:50%;transform:translateY(-50%)}\n.seg{display:inline-flex;border:1px solid var(--line-2);border-radius:var(--r);overflow:hidden;background:var(--surface)}\n.seg button{border:0;background:transparent;height:32px;padding:0 12px;font-size:13px;color:var(--muted);font-weight:500}\n.seg button+button{border-left:1px solid var(--line)}\n.seg button[aria-pressed=\"true\"]{background:var(--sunk);color:var(--text)}\n.filter{height:34px;border:1px solid var(--line-2);border-radius:var(--r);background:var(--surface);padding:0 28px 0 10px;font-size:13px;color:var(--muted);appearance:none;background-image:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6'%3E%3Cpath d='M1 1l4 4 4-4' stroke='%23889' fill='none' stroke-width='1.5'/%3E%3C/svg%3E\");background-repeat:no-repeat;background-position:right 10px center}\n.filter.on{color:var(--text);border-color:var(--blue);background-color:var(--blue-soft)}\n.toolbar .spacer{flex:1}\n.toolbar .result{font-size:12.5px;color:var(--muted)}\n.clear{font-size:12.5px;color:var(--blue);border:0;background:none;padding:4px}\n\n/* ---------- Table ---------- */\n.content{flex:1;overflow:auto;position:relative}\ntable.grid{width:100%;border-collapse:separate;border-spacing:0;font-size:13.5px}\n.grid th{position:sticky;top:0;z-index:2;background:var(--sunk);text-align:left;font-weight:500;font-size:12.5px;color:var(--muted);padding:0 12px;height:36px;border-bottom:1px solid var(--line);white-space:nowrap;user-select:none}\n.grid th button{all:unset;cursor:pointer;display:inline-flex;align-items:center;gap:4px}\n.grid th button:hover{color:var(--text)}\n.grid th button:focus-visible{outline:2px solid var(--blue);outline-offset:2px}\n.grid th.num button{flex-direction:row-reverse}\n.grid th[aria-sort] button{color:var(--text)}\n.grid td{padding:0 12px;height:48px;border-bottom:1px solid var(--line);white-space:nowrap;max-width:260px;overflow:hidden;text-overflow:ellipsis;background:var(--surface)}\n.grid th:first-child,.grid td:first-child{padding-left:28px}\n.grid th:last-child,.grid td:last-child{padding-right:28px}\n.grid tbody tr{cursor:pointer}\n.grid tbody tr:hover td{background:var(--sunk)}\n.grid tbody tr.sel td{background:var(--blue-soft)}\n.grid tbody tr.sel td:first-child{box-shadow:inset 3px 0 0 var(--blue)}\n.grid tbody tr:focus-visible{outline:none}\n.grid tbody tr:focus-visible td{background:var(--blue-soft)}\n.name{font-weight:500;color:var(--text);display:block;overflow:hidden;text-overflow:ellipsis}\n.subline{font-size:12px;color:var(--muted);display:block;overflow:hidden;text-overflow:ellipsis}\n.cell2{line-height:1.3}\n.muted{color:var(--muted)}\n.faint{color:var(--faint)}\n\n.stage{display:inline-flex;align-items:center;gap:6px;font-size:12.5px;font-weight:500;padding:2px 8px 2px 7px;border-radius:4px;background:var(--sunk);color:var(--text);border:1px solid var(--line)}\n.stage::before{content:\"\";width:6px;height:6px;border-radius:50%;background:var(--faint)}\n.stage[data-tone=\"new\"]::before{background:var(--red)}\n.stage[data-tone=\"active\"]::before{background:var(--blue)}\n.stage[data-tone=\"late\"]::before{background:var(--amber)}\n.stage[data-tone=\"won\"]{background:var(--green-soft);border-color:transparent;color:var(--green)}\n.stage[data-tone=\"won\"]::before{background:var(--green)}\n.stage[data-tone=\"lost\"]{color:var(--muted)}\n.stage[data-tone=\"none\"]{color:var(--faint);background:transparent;border-style:dashed}\n\n.lvl{display:inline-flex;align-items:center;gap:7px;font-size:13px}\n.bars{display:inline-flex;gap:2px;align-items:flex-end;height:12px}\n.bars i{width:3px;background:var(--line-2);border-radius:1px}\n.bars i:nth-child(1){height:5px}.bars i:nth-child(2){height:8px}.bars i:nth-child(3){height:12px}\n.lvl[data-n=\"1\"] .bars i:nth-child(-n+1),.lvl[data-n=\"2\"] .bars i:nth-child(-n+2),.lvl[data-n=\"3\"] .bars i:nth-child(-n+3){background:var(--blue)}\n.lvl[data-n=\"3\"] .bars i{background:var(--text)}\n\n.owner{display:inline-flex;align-items:center;gap:8px}\n.av{width:24px;height:24px;border-radius:50%;color:#fff;font-size:10.5px;font-weight:600;display:inline-flex;align-items:center;justify-content:center;flex:none;letter-spacing:.02em}\n.due{font-weight:500}\n.due.today{color:var(--amber)}\n.due.over{color:var(--red)}\n.due small{display:block;font-size:11.5px;font-weight:400}\n\n.empty{max-width:420px;margin:80px auto;text-align:center;color:var(--muted)}\n.empty h2{color:var(--text);font-size:17px;font-weight:600;margin:0 0 6px}\n.empty p{margin:0 0 18px}\n\n/* ---------- Board ---------- */\n.board{display:flex;gap:12px;padding:16px 28px 28px;min-height:100%;align-items:flex-start;width:max-content}\n.col{width:268px;flex:none;background:var(--sunk);border-radius:8px;border:1px solid var(--line);display:flex;flex-direction:column;max-height:calc(100vh - 260px)}\n.col-head{display:flex;align-items:center;gap:8px;padding:10px 12px;font-size:13px;font-weight:600}\n.col-head .n{color:var(--muted);font-weight:400}\n.col-head .sum{margin-left:auto;color:var(--muted);font-weight:400;font-size:12px}\n.col-body{padding:0 8px 8px;overflow-y:auto;display:flex;flex-direction:column;gap:6px;min-height:40px}\n.col.drop{border-color:var(--blue);background:var(--blue-soft)}\n.card{background:var(--surface);border:1px solid var(--line);border-radius:6px;padding:10px 12px;cursor:pointer;text-align:left;width:100%;display:block}\n.card:hover{border-color:var(--line-2);box-shadow:var(--shadow)}\n.card.dragging{opacity:.4}\n.card .name{font-size:13.5px}\n.card .meta{display:flex;align-items:center;gap:8px;margin-top:8px;font-size:12px;color:var(--muted)}\n.card .meta .av{width:20px;height:20px;font-size:9px}\n.card .meta .r{margin-left:auto}\n\n/* ---------- Drawer ---------- */\n.scrim{position:fixed;inset:0;background:rgba(10,18,30,.32);z-index:20;opacity:0;pointer-events:none;transition:opacity .18s}\n.scrim.on{opacity:1;pointer-events:auto}\n.drawer{position:fixed;top:0;right:0;bottom:0;width:min(620px,100vw);background:var(--surface);z-index:21;display:flex;flex-direction:column;box-shadow:-12px 0 40px rgba(10,18,30,.18);transform:translateX(102%);visibility:hidden;transition:transform .22s cubic-bezier(.2,.8,.2,1),visibility 0s linear .22s}\n.drawer.on{transform:none;visibility:visible;transition:transform .22s cubic-bezier(.2,.8,.2,1)}\n.d-top{display:flex;align-items:center;gap:4px;padding:12px 16px 0 24px}\n.d-top .crumb{font-size:12.5px;color:var(--muted);margin-right:auto}\n.d-head{padding:6px 24px 0}\n.d-head h2{font-size:22px;font-weight:600;letter-spacing:-.02em;margin:0;line-height:1.2;word-break:break-word}\n.d-head .facts{display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center;margin-top:10px;font-size:13px;color:var(--muted)}\n.tabs{display:flex;gap:20px;padding:0 24px;border-bottom:1px solid var(--line);margin-top:18px}\n.tabs button{border:0;background:none;padding:10px 0;font-size:13.5px;font-weight:500;color:var(--muted);border-bottom:2px solid transparent;margin-bottom:-1px}\n.tabs button[aria-selected=\"true\"]{color:var(--text);border-color:var(--text)}\n.tabs .n{color:var(--faint);font-weight:400;margin-left:4px}\n.d-body{flex:1;overflow-y:auto;padding:4px 24px 32px}\n.sec{padding:20px 0 4px;border-bottom:1px solid var(--line)}\n.sec:last-child{border-bottom:0}\n.sec h3{font-size:13px;font-weight:600;margin:0 0 14px;color:var(--text)}\n.fgrid{display:grid;grid-template-columns:1fr 1fr;gap:0 16px}\n.fgrid .w2{grid-column:span 2}\n.fgrid .field{margin-bottom:14px}\n.fgrid .input{height:36px}\n.fgrid select.input{appearance:none;padding-right:30px;background-image:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6'%3E%3Cpath d='M1 1l4 4 4-4' stroke='%23889' fill='none' stroke-width='1.5'/%3E%3C/svg%3E\");background-repeat:no-repeat;background-position:right 12px center}\ntextarea.input{height:auto}\n.fgrid .field.changed label::after{content:\" · edited\";color:var(--blue)}\n.fgrid .field.changed .input{border-color:var(--blue)}\n.fgrid .field.bad .input{border-color:var(--red)}\n.d-foot{display:flex;align-items:center;gap:8px;padding:12px 24px;border-top:1px solid var(--line);background:var(--surface)}\n.d-foot .note{font-size:12.5px;color:var(--muted);margin-right:auto}\n.d-foot .note.dirty{color:var(--blue)}\n.d-foot .spacer{margin-right:auto}\n\n.composer{padding:20px 0 8px;border-bottom:1px solid var(--line)}\n.composer .row{display:flex;justify-content:flex-end;margin-top:8px;gap:8px;align-items:center}\n.composer .row span{font-size:12px;color:var(--faint);margin-right:auto}\n.feed{list-style:none;margin:0;padding:8px 0}\n.feed li{display:grid;grid-template-columns:24px 1fr;gap:12px;padding:12px 0;border-bottom:1px solid var(--line)}\n.feed li:last-child{border-bottom:0}\n.feed .who{font-size:13px;font-weight:500}\n.feed .when{font-size:12px;color:var(--faint);margin-left:6px;font-weight:400}\n.feed .what{font-size:13.5px;margin-top:2px;white-space:pre-wrap;word-break:break-word}\n.feed .what.note{background:var(--sunk);border-radius:6px;padding:8px 10px;margin-top:6px}\n.chg b{font-weight:500}\n.chg s{color:var(--faint);text-decoration-color:var(--faint)}\n\n/* ---------- Palette ---------- */\n.pal{position:fixed;inset:0;z-index:40;display:none;align-items:flex-start;justify-content:center;padding-top:12vh;background:rgba(10,18,30,.32)}\n.pal.on{display:flex}\n.pal-box{width:min(620px,92vw);background:var(--surface);border-radius:10px;box-shadow:0 24px 60px rgba(10,18,30,.35);overflow:hidden;border:1px solid var(--line)}\n.pal-box input{width:100%;border:0;border-bottom:1px solid var(--line);height:52px;padding:0 18px;font-size:16px;background:transparent}\n.pal-box input:focus{outline:none}\n.pal-list{max-height:52vh;overflow-y:auto;padding:6px}\n.pal-group{font-size:12px;color:var(--faint);padding:10px 12px 4px}\n.pal-item{display:flex;align-items:center;gap:10px;padding:9px 12px;border-radius:6px;cursor:pointer;font-size:14px}\n.pal-item small{color:var(--muted);margin-left:auto;font-size:12.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:50%}\n.pal-item[aria-selected=\"true\"]{background:var(--blue-soft)}\n.pal-foot{display:flex;gap:16px;padding:8px 14px;border-top:1px solid var(--line);font-size:12px;color:var(--faint)}\n\n/* ---------- Toast ---------- */\n.toasts{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:60;display:flex;flex-direction:column;gap:8px;align-items:center}\n.toast{background:var(--ink);color:#fff;padding:10px 16px;border-radius:8px;font-size:13.5px;box-shadow:var(--shadow);display:flex;gap:12px;align-items:center;animation:t .2s ease-out}\n.toast.err{background:var(--red)}\n:root[data-theme=\"dark\"] .toast{background:#22324A;border:1px solid var(--line-2)}\n:root[data-theme=\"dark\"] .toast.err{background:#5A1B26}\n@keyframes t{from{opacity:0;transform:translateY(6px)}}\n.loading{padding:60px;text-align:center;color:var(--muted)}\n\n.menu-btn{display:none}\n@media (max-width:900px){\n  .app{grid-template-columns:1fr}\n  .rail{position:fixed;inset:0 auto 0 0;width:260px;z-index:30;transform:translateX(-100%);transition:transform .2s}\n  .rail.open{transform:none;box-shadow:0 0 40px rgba(0,0,0,.4)}\n  .menu-btn{display:inline-flex}\n  .head{padding:16px 16px 0}\n  .toolbar{padding:10px 16px}\n  .kpis{overflow-x:auto}\n  .kpi{padding-right:16px;margin-right:16px;flex:none}\n  .grid th:first-child,.grid td:first-child{padding-left:16px}\n  .search{flex:1 1 100%}\n  .title-row .actions .hide-sm{display:none}\n  .login{grid-template-columns:1fr}\n  .login-side{min-height:220px;padding:28px}\n  .fgrid{grid-template-columns:1fr}\n  .fgrid .w2{grid-column:auto}\n  .board{padding:12px 16px}\n}\n@media (prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}\n</style>\n</head>\n<body>\n<script>window.__CFG = /*__CONFIG__*/null;</script>\n<script>(() => {\n\"use strict\";\nconst CFG = window.__CFG;\nconst TEAM = Object.fromEntries(CFG.team.map(t => [t.name, t.color]));\nconst $ = (s, el = document) => el.querySelector(s);\nconst $$ = (s, el = document) => [...el.querySelectorAll(s)];\nconst esc = (v) => String(v ?? \"\").replace(/[&<>\"']/g, c => ({ \"&\": \"&amp;\", \"<\": \"&lt;\", \">\": \"&gt;\", '\"': \"&quot;\", \"'\": \"&#39;\" }[c]));\nconst isMac = /Mac|iPhone|iPad/.test(navigator.platform);\nconst MOD = isMac ? \"⌘\" : \"Ctrl \";\n\nconst S = {\n  me: null, kind: localStorage.getItem(\"cs.kind\") || \"merchants\", view: localStorage.getItem(\"cs.view\") || \"table\",\n  rows: { merchants: [], investors: [] }, loaded: false,\n  q: \"\", f: { owner: \"\", stage: \"\", interest: \"\" }, quick: \"all\",\n  sort: { merchants: { k: \"_touched\", d: -1 }, investors: { k: \"_touched\", d: -1 } },\n  openId: null, draft: {}, base: null, tab: \"details\", activity: [], selIdx: -1,\n};\nif (!CFG.kinds[S.kind]) S.kind = \"merchants\";\n\n/* ---------------- helpers ---------------- */\nconst today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };\nconst money = (n) => n == null || n === \"\" ? \"\" : new Intl.NumberFormat(\"en-US\", { style: \"currency\", currency: \"USD\", notation: Math.abs(n) >= 100000 ? \"compact\" : \"standard\", maximumFractionDigits: Math.abs(n) >= 100000 ? 1 : 0 }).format(n);\nconst fmtDate = (s) => {\n  if (!s) return \"\";\n  if (!/^\\d{4}-\\d{2}-\\d{2}/.test(s)) return s;\n  const d = new Date(s.length === 10 ? s + \"T12:00:00\" : s);\n  const sameYear = d.getFullYear() === new Date().getFullYear();\n  return d.toLocaleDateString(\"en-US\", { month: \"short\", day: \"numeric\", ...(sameYear ? {} : { year: \"numeric\" }) });\n};\nconst ago = (iso) => {\n  if (!iso) return \"\";\n  const s = (Date.now() - new Date(iso).getTime()) / 1000;\n  if (s < 60) return \"just now\";\n  if (s < 3600) return Math.floor(s / 60) + \"m ago\";\n  if (s < 86400) return Math.floor(s / 3600) + \"h ago\";\n  if (s < 86400 * 6) return Math.floor(s / 86400) + \"d ago\";\n  return fmtDate(iso);\n};\nconst days = (a, b) => Math.round((new Date(a + \"T12:00:00\") - new Date(b + \"T12:00:00\")) / 86400000);\nconst yes = (v) => v != null && String(v).trim() !== \"\" && !/^(no|n|false|0)$/i.test(String(v).trim());\nconst initials = (n) => (n || \"?\").split(/\\s+/).map(w => w[0]).join(\"\").slice(0, 2).toUpperCase();\nconst colorOf = (n) => TEAM[n] || \"#6B7686\";\nconst av = (n) => n ? `<span class=\"av\" style=\"background:${colorOf(n)}\" title=\"${esc(n)}\">${esc(initials(n))}</span>` : \"\";\nconst K = () => CFG.kinds[S.kind];\nconst fieldMap = (kind) => Object.fromEntries(CFG.kinds[kind].fields.map(f => [f.k, f]));\n\nfunction invStage(r) {\n  if (yes(r.not_interested)) return \"Passed\";\n  if (yes(r.wire_sent) || yes(r.check_received)) return \"Funded\";\n  if (yes(r.wire_info_sent)) return \"Closing\";\n  if (yes(r.later_round)) return \"Later round\";\n  return \"In discussion\";\n}\nconst INV_STAGES = [\"In discussion\", \"Closing\", \"Funded\", \"Later round\", \"Passed\"];\nconst stageOf = (r, kind = S.kind) => kind === \"investors\" ? invStage(r) : (r.status || \"\");\nconst stageList = (kind = S.kind) => {\n  if (kind === \"investors\") return INV_STAGES;\n  const extra = [...new Set(S.rows.merchants.map(r => r.status).filter(s => s && !CFG.stages.includes(s)))];\n  return [...CFG.stages, ...extra];\n};\nfunction tone(s) {\n  if (!s) return \"none\";\n  if (/^(won|funded|onboarding)$/i.test(s)) return \"won\";\n  if (/^(lost|passed)$/i.test(s)) return \"lost\";\n  if (/^needs contact$/i.test(s)) return \"new\";\n  if (/^later round$/i.test(s)) return \"late\";\n  return \"active\";\n}\nconst stagePill = (s) => `<span class=\"stage\" data-tone=\"${tone(s)}\">${esc(s || \"No stage\")}</span>`;\nconst lvl = (v) => {\n  if (!v) return `<span class=\"faint\">—</span>`;\n  const n = { high: 3, medium: 2, low: 1, hot: 3, warm: 2, cold: 1 }[String(v).toLowerCase()] || 0;\n  return `<span class=\"lvl\" data-n=\"${n}\"><span class=\"bars\"><i></i><i></i><i></i></span>${esc(v)}</span>`;\n};\nconst ownerOf = (r) => S.kind === \"investors\" ? (r.added_by || \"\") : (r.rep || \"\");\nconst dueOf = (r) => S.kind === \"investors\" ? r.next_contact : r.next_followup;\nfunction dueCell(d) {\n  if (!d) return `<span class=\"faint\">—</span>`;\n  if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(d)) return esc(d);\n  const t = today(), n = days(d, t);\n  if (n < 0) return `<span class=\"due over\">${fmtDate(d)}<small>${-n}d overdue</small></span>`;\n  if (n === 0) return `<span class=\"due today\">Today</span>`;\n  if (n === 1) return `<span class=\"due\">Tomorrow</span>`;\n  return `<span>${fmtDate(d)}</span>`;\n}\n\nfunction dueShort(d) {\n  if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(d || \"\")) return esc(d || \"\");\n  const n = days(d, today());\n  const cls = n < 0 ? \"due over\" : n === 0 ? \"due today\" : \"\";\n  return `<span class=\"${cls}\">${n === 0 ? \"today\" : n === 1 ? \"tomorrow\" : fmtDate(d)}${n < 0 ? ` (${-n}d overdue)` : \"\"}</span>`;\n}\n\n/* ---------------- API ---------------- */\nasync function api(method, path, body) {\n  const res = await fetch(path, {\n    method, credentials: \"same-origin\",\n    headers: { \"content-type\": \"application/json\", \"x-cs\": \"1\" },\n    body: body ? JSON.stringify(body) : undefined,\n  });\n  let data = {}; try { data = await res.json(); } catch {}\n  if (res.status === 401 && path !== \"/api/v2/login\") { S.me = null; renderLogin(\"Your session ended. Sign in again.\"); throw Object.assign(new Error(data.error || \"Signed out\"), { quiet: true }); }\n  if (!res.ok) throw Object.assign(new Error(data.error || `Request failed (${res.status})`), { status: res.status, data });\n  return data;\n}\nfunction toast(msg, isErr) {\n  const box = $(\".toasts\") || document.body.appendChild(Object.assign(document.createElement(\"div\"), { className: \"toasts\", role: \"status\" }));\n  const t = document.createElement(\"div\");\n  t.className = \"toast\" + (isErr ? \" err\" : \"\"); t.textContent = msg;\n  box.appendChild(t); setTimeout(() => t.remove(), isErr ? 6000 : 2800);\n}\nconst fail = (e) => { if (!e.quiet) toast(e.message, true); };\n\n/* ---------------- Brand ---------------- */\nconst SHIELD = `<svg width=\"26\" height=\"30\" viewBox=\"0 0 26 30\" aria-hidden=\"true\"><path d=\"M13 1.5 2.5 5.2v8.6c0 6.8 4.4 11.9 10.5 14.7 6.1-2.8 10.5-7.9 10.5-14.7V5.2L13 1.5Z\" fill=\"none\" stroke=\"#fff\" stroke-width=\"1.6\"/><rect x=\"7\" y=\"10.5\" width=\"12\" height=\"8\" rx=\"1.5\" fill=\"#B3122E\"/><rect x=\"7\" y=\"12.5\" width=\"12\" height=\"1.6\" fill=\"#0F1B2D\"/></svg>`;\nconst WORDMARK = `<span class=\"mark\">${SHIELD}<span><b>ChargeSecured</b><small>Client relationship platform</small></span></span>`;\nconst I = {\n  merchants: `<svg width=\"16\" height=\"16\" viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><path d=\"M2 6.5 3 2.5h10l1 4M2 6.5h12M2 6.5v7h12v-7M6 13.5v-4h4v4\"/></svg>`,\n  investors: `<svg width=\"16\" height=\"16\" viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><path d=\"M2 13.5h12M3.5 11V7M6.5 11V4.5M9.5 11V6M12.5 11V2.5\"/></svg>`,\n  search: `<svg width=\"14\" height=\"14\" viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\"><circle cx=\"7\" cy=\"7\" r=\"4.8\"/><path d=\"m10.5 10.5 3.5 3.5\"/></svg>`,\n  close: `<svg width=\"16\" height=\"16\" viewBox=\"0 0 16 16\" stroke=\"currentColor\" stroke-width=\"1.6\"><path d=\"m4 4 8 8M12 4l-8 8\"/></svg>`,\n  up: `<svg width=\"16\" height=\"16\" viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\"><path d=\"m4 10 4-4 4 4\"/></svg>`,\n  down: `<svg width=\"16\" height=\"16\" viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\"><path d=\"m4 6 4 4 4-4\"/></svg>`,\n  moon: `<svg width=\"16\" height=\"16\" viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><path d=\"M13.5 9.5A5.5 5.5 0 0 1 6.5 2.5a5.5 5.5 0 1 0 7 7Z\"/></svg>`,\n  out: `<svg width=\"16\" height=\"16\" viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><path d=\"M6 2.5H3v11h3M10.5 5 13.5 8l-3 3M13.5 8H6\"/></svg>`,\n  menu: `<svg width=\"18\" height=\"18\" viewBox=\"0 0 18 18\" stroke=\"currentColor\" stroke-width=\"1.6\"><path d=\"M3 5h12M3 9h12M3 13h12\"/></svg>`,\n  sort: (d) => `<svg width=\"10\" height=\"10\" viewBox=\"0 0 10 10\" fill=\"currentColor\">${d > 0 ? '<path d=\"M5 2 9 7H1z\"/>' : '<path d=\"M5 8 1 3h8z\"/>'}</svg>`,\n};\n\n/* ---------------- Sign in ---------------- */\nfunction renderLogin(msg) {\n  closePalette();\n  document.body.innerHTML = `\n  <main class=\"login\">\n    <section class=\"login-side\">\n      ${WORDMARK}\n      <h1>Intelligence for every transaction. <strong>Protection for every dollar.</strong></h1>\n      <p>Charge Secured LLC · Authorized team members only</p>\n      ${gridArt()}\n    </section>\n    <section class=\"login-main\">\n      <form class=\"login-form\" novalidate>\n        <h2>Sign in</h2>\n        <p class=\"lede\">Use your ChargeSecured work email and the team passcode.</p>\n        <div class=\"field\"><label for=\"em\">Work email</label><input class=\"input\" id=\"em\" type=\"email\" autocomplete=\"username\" placeholder=\"name@chargesecured.com\" required></div>\n        <div class=\"field\" id=\"pcw\" hidden><label for=\"pc\">Team passcode</label><input class=\"input\" id=\"pc\" type=\"password\" autocomplete=\"current-password\" required></div>\n        <div class=\"err\" role=\"alert\">${esc(msg || \"\")}</div>\n        <button class=\"btn primary lg\" type=\"submit\">Continue</button>\n      </form>\n    </section>\n  </main>`;\n  const form = $(\".login-form\"), em = $(\"#em\"), pc = $(\"#pc\"), pcw = $(\"#pcw\"), err = $(\".err\"), btn = $(\"button[type=submit]\", form);\n  em.value = localStorage.getItem(\"cs.email\") || \"\";\n  (em.value ? (pcw.hidden = false, btn.textContent = \"Sign in\", pc) : em).focus();\n  form.addEventListener(\"submit\", async (e) => {\n    e.preventDefault(); err.textContent = \"\";\n    if (!/^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/.test(em.value.trim())) { err.textContent = \"Enter your work email.\"; em.focus(); return; }\n    if (pcw.hidden) { pcw.hidden = false; btn.textContent = \"Sign in\"; pc.focus(); return; }\n    if (!pc.value) { err.textContent = \"Enter the team passcode.\"; pc.focus(); return; }\n    btn.disabled = true; btn.textContent = \"Signing in…\";\n    try {\n      await api(\"POST\", \"/api/v2/login\", { email: em.value.trim(), passcode: pc.value });\n      localStorage.setItem(\"cs.email\", em.value.trim());\n      boot();\n    } catch (ex) { err.textContent = ex.message; btn.disabled = false; btn.textContent = \"Sign in\"; pc.select(); }\n  });\n}\nfunction gridArt() {\n  let dots = \"\";\n  for (let y = 0; y < 14; y++) for (let x = 0; x < 14; x++) {\n    const d = Math.hypot(x - 13, y - 13);\n    if (d > 13.5) continue;\n    const red = (x * 7 + y * 13) % 17 === 0 && d < 10;\n    dots += `<circle cx=\"${x * 30 + 6}\" cy=\"${y * 30 + 6}\" r=\"${red ? 3 : 1.6}\" fill=\"${red ? \"#B3122E\" : \"#3A4C66\"}\"/>`;\n  }\n  return `<svg class=\"grid\" viewBox=\"0 0 420 420\" aria-hidden=\"true\">${dots}</svg>`;\n}\n\n/* ---------------- Shell ---------------- */\nfunction renderShell() {\n  document.body.innerHTML = `\n  <div class=\"app\">\n    <nav class=\"rail\" aria-label=\"Workspace\">\n      ${WORDMARK}\n      <h3>Workspace</h3>\n      ${Object.entries(CFG.kinds).map(([k, v]) => `<button class=\"nav\" data-kind=\"${k}\">${I[k]}<span>${esc(v.label)}</span><span class=\"count\" data-count=\"${k}\"></span></button>`).join(\"\")}\n      <h3>Shortcuts</h3>\n      <button class=\"nav\" data-act=\"new\"><span>New record</span><span class=\"count\"><span class=\"kbd\">N</span></span></button>\n      <button class=\"nav\" data-act=\"palette\"><span>Search everything</span><span class=\"count\"><span class=\"kbd\">${MOD}K</span></span></button>\n      <button class=\"nav\" data-act=\"export\"><span>Export view as CSV</span></button>\n      <h3>Team</h3>\n      <div class=\"team\">${CFG.team.map(t => `<span><i style=\"background:${t.color}\"></i>${esc(t.name)}</span>`).join(\"\")}</div>\n      <div class=\"rail-foot\">\n        ${av(S.me.name)}<span class=\"who\">${esc(S.me.name)}<small>${esc(S.me.email)}</small></span>\n        <button class=\"icon-btn\" data-act=\"theme\" title=\"Switch light or dark\">${I.moon}</button>\n        <button class=\"icon-btn\" data-act=\"signout\" title=\"Sign out\">${I.out}</button>\n      </div>\n    </nav>\n    <div class=\"main\">\n      <header class=\"head\"></header>\n      <div class=\"toolbar\"></div>\n      <div class=\"content\" tabindex=\"-1\"><div class=\"loading\">Loading records…</div></div>\n    </div>\n  </div>\n  <div class=\"scrim\"></div>\n  <aside class=\"drawer\" role=\"dialog\" aria-modal=\"true\" aria-label=\"Record\"></aside>\n  <div class=\"pal\" role=\"dialog\" aria-modal=\"true\" aria-label=\"Search\"><div class=\"pal-box\"><input placeholder=\"Search records or type a command\" aria-label=\"Search records or commands\"><div class=\"pal-list\" role=\"listbox\"></div><div class=\"pal-foot\"><span>↑↓ to move</span><span>Enter to open</span><span>Esc to close</span></div></div></div>\n  <div class=\"toasts\" role=\"status\" aria-live=\"polite\"></div>`;\n\n  $(\".rail\").addEventListener(\"click\", (e) => {\n    const b = e.target.closest(\"button\"); if (!b) return;\n    if (b.dataset.kind) switchKind(b.dataset.kind);\n    const a = b.dataset.act;\n    if (a === \"new\") openRecord(\"new\");\n    if (a === \"palette\") openPalette();\n    if (a === \"export\") exportCSV();\n    if (a === \"theme\") toggleTheme();\n    if (a === \"signout\") signOut();\n    $(\".rail\").classList.remove(\"open\");\n  });\n  $(\".scrim\").addEventListener(\"click\", () => closeRecord());\n  bindPalette();\n}\n\nfunction switchKind(k) {\n  if (!guardDirty()) return;\n  closeRecord(true);\n  S.kind = k; localStorage.setItem(\"cs.kind\", k);\n  S.f = { owner: \"\", stage: \"\", interest: \"\" }; S.quick = \"all\"; S.q = \"\"; S.selIdx = -1;\n  renderMain();\n}\n\n/* ---------------- Data shaping ---------------- */\nfunction filtered() {\n  const t = today(), me = S.me.name, q = S.q.trim().toLowerCase();\n  const fm = K().fields;\n  let rows = S.rows[S.kind].filter(r => {\n    if (S.f.owner && ownerOf(r) !== S.f.owner) return false;\n    if (S.f.stage && stageOf(r) !== S.f.stage) return false;\n    if (S.f.interest && (r.interest || \"\") !== S.f.interest) return false;\n    if (S.quick === \"mine\" && ownerOf(r) !== me) return false;\n    if (S.quick === \"due\") { const d = dueOf(r); if (!d || d > t) return false; }\n    if (S.quick === \"high\" && !/^(high|hot)$/i.test(r.interest || \"\")) return false;\n    if (q) {\n      const hay = fm.map(f => r[f.k]).filter(v => v != null).join(\" \").toLowerCase();\n      if (!q.split(/\\s+/).every(w => hay.includes(w))) return false;\n    }\n    return true;\n  });\n  const { k, d } = S.sort[S.kind];\n  const val = (r) => k === \"_touched\" ? (r.updated_at || r.created_at || \"\") : k === \"_stage\" ? stageOf(r) : k === \"_owner\" ? ownerOf(r) : r[k];\n  rows.sort((a, b) => {\n    const x = val(a), y = val(b);\n    const ex = x == null || x === \"\", ey = y == null || y === \"\";\n    if (ex && ey) return 0; if (ex) return 1; if (ey) return -1;\n    if (typeof x === \"number\" && typeof y === \"number\") return (x - y) * d;\n    return String(x).localeCompare(String(y), undefined, { numeric: true, sensitivity: \"base\" }) * d;\n  });\n  return rows;\n}\n\nfunction kpis() {\n  const rows = S.rows[S.kind], t = today();\n  const due = rows.filter(r => { const d = dueOf(r); return d && d <= t; });\n  const over = due.filter(r => dueOf(r) < t).length;\n  const sum = (k, list = rows) => list.reduce((a, r) => a + (Number(r[k]) || 0), 0);\n  if (S.kind === \"investors\") {\n    const funded = rows.filter(r => invStage(r) === \"Funded\");\n    const closing = rows.filter(r => invStage(r) === \"Closing\");\n    return [\n      { v: rows.length, l: \"Investors\", q: \"all\" },\n      { v: money(sum(\"intended\")) || \"$0\", l: \"Intended capital\" },\n      { v: money(sum(\"intended\", closing)) || \"$0\", l: `In closing (${closing.length})` },\n      { v: money(sum(\"intended\", funded)) || \"$0\", l: `Funded (${funded.length})` },\n      { v: due.length, l: over ? `Contacts due · ${over} overdue` : \"Contacts due\", q: \"due\", alert: over > 0 },\n    ];\n  }\n  const active = rows.filter(r => !/^(won|lost)$/i.test(r.status || \"\"));\n  return [\n    { v: active.length, l: \"Open merchants\", q: \"all\" },\n    { v: rows.filter(r => /^(high|hot)$/i.test(r.interest || \"\")).length, l: \"High interest\", q: \"high\" },\n    { v: money(sum(\"volume\", active)) || \"—\", l: \"Pipeline card volume\" },\n    { v: money(sum(\"revenue\", active)) || \"—\", l: \"Pipeline revenue\" },\n    { v: due.length, l: over ? `Follow-ups due · ${over} overdue` : \"Follow-ups due\", q: \"due\", alert: over > 0 },\n  ];\n}\n\n/* ---------------- Main render ---------------- */\nfunction renderMain() {\n  const k = K();\n  $$(\".nav[data-kind]\").forEach(b => b.setAttribute(\"aria-current\", String(b.dataset.kind === S.kind)));\n  for (const kk of Object.keys(CFG.kinds)) { const c = $(`[data-count=\"${kk}\"]`); if (c) c.textContent = S.loaded ? S.rows[kk].length : \"\"; }\n  document.title = `${k.label} | ChargeSecured`;\n\n  $(\".head\").innerHTML = `\n    <div class=\"title-row\">\n      <button class=\"icon-btn menu-btn\" aria-label=\"Open menu\">${I.menu}</button>\n      <div><h1>${esc(k.label)}</h1><div class=\"sub\">${esc(k.sub)}</div></div>\n      <div class=\"actions\">\n        <button class=\"btn hide-sm\" data-act=\"export\">Export CSV</button>\n        <button class=\"btn primary\" data-act=\"new\">New ${esc(k.singular)} <span class=\"kbd\">N</span></button>\n      </div>\n    </div>\n    <div class=\"kpis\">${kpis().map(x => `<div class=\"kpi${x.alert ? \" alert\" : \"\"}\">${x.q ? `<button data-quick=\"${x.q}\" title=\"Show these records\">` : \"<div>\"}<div class=\"v\">${esc(x.v)}</div><div class=\"l\">${esc(x.l)}</div>${x.q ? \"</button>\" : \"</div>\"}</div>`).join(\"\")}</div>`;\n  $(\".head .menu-btn\").onclick = () => $(\".rail\").classList.toggle(\"open\");\n  $(\".head [data-act=new]\").onclick = () => openRecord(\"new\");\n  $(\".head [data-act=export]\").onclick = exportCSV;\n  $$(\".kpi [data-quick]\").forEach(b => b.onclick = () => { S.quick = b.dataset.quick; S.f = { owner: \"\", stage: \"\", interest: \"\" }; renderMain(); });\n\n  renderToolbar();\n  renderContent();\n}\n\nfunction renderToolbar() {\n  const owners = [...new Set([...CFG.team.map(t => t.name), ...S.rows[S.kind].map(ownerOf).filter(Boolean)])];\n  const sel = (name, label, opts) => `<select class=\"filter${S.f[name] ? \" on\" : \"\"}\" data-f=\"${name}\" aria-label=\"${label}\"><option value=\"\">${label}</option>${opts.map(o => `<option${S.f[name] === o ? \" selected\" : \"\"}>${esc(o)}</option>`).join(\"\")}</select>`;\n  const quick = [[\"all\", \"All\"], [\"mine\", \"Mine\"], [\"due\", \"Due\"], [\"high\", \"High interest\"]];\n  const any = S.q || S.f.owner || S.f.stage || S.f.interest || S.quick !== \"all\";\n  $(\".toolbar\").innerHTML = `\n    <div class=\"search\">${I.search}<input class=\"input\" type=\"search\" placeholder=\"Search ${esc(K().label.toLowerCase())}\" value=\"${esc(S.q)}\" aria-label=\"Search\"><span class=\"kbd\">/</span></div>\n    <div class=\"seg\" role=\"group\" aria-label=\"Quick views\">${quick.map(([v, l]) => `<button data-quick=\"${v}\" aria-pressed=\"${S.quick === v}\">${l}</button>`).join(\"\")}</div>\n    ${sel(\"owner\", S.kind === \"investors\" ? \"Added by\" : \"Owner\", owners)}\n    ${sel(\"stage\", \"Stage\", stageList())}\n    ${sel(\"interest\", \"Interest\", [\"High\", \"Medium\", \"Low\"])}\n    ${any ? `<button class=\"clear\">Clear</button>` : \"\"}\n    <span class=\"spacer\"></span>\n    <span class=\"result\"></span>\n    <div class=\"seg\" role=\"group\" aria-label=\"Layout\"><button data-view=\"table\" aria-pressed=\"${S.view === \"table\"}\">Table</button><button data-view=\"board\" aria-pressed=\"${S.view === \"board\"}\">Board</button></div>`;\n  const inp = $(\".toolbar .search input\");\n  inp.addEventListener(\"input\", () => { S.q = inp.value; S.selIdx = -1; renderContent(); });\n  inp.addEventListener(\"keydown\", (e) => { if (e.key === \"Escape\") { inp.value = \"\"; S.q = \"\"; renderContent(); inp.blur(); } if (e.key === \"ArrowDown\" || e.key === \"Enter\") { e.preventDefault(); moveSel(e.key === \"Enter\" ? 0 : 1, e.key === \"Enter\"); } });\n  $$(\".toolbar [data-quick]\").forEach(b => b.onclick = () => { S.quick = b.dataset.quick; renderMain(); });\n  $$(\".toolbar [data-f]\").forEach(s => s.onchange = () => { S.f[s.dataset.f] = s.value; renderMain(); });\n  $$(\".toolbar [data-view]\").forEach(b => b.onclick = () => { S.view = b.dataset.view; localStorage.setItem(\"cs.view\", S.view); renderMain(); });\n  const c = $(\".toolbar .clear\"); if (c) c.onclick = () => { S.q = \"\"; S.f = { owner: \"\", stage: \"\", interest: \"\" }; S.quick = \"all\"; renderMain(); };\n}\n\nfunction columns() {\n  if (S.kind === \"investors\") return [\n    { k: \"name\", l: \"Investor\", r: r => `<span class=\"cell2\"><span class=\"name\">${esc(r.name)}</span><span class=\"subline\">${esc([r.industry, r.nationality].filter(Boolean).join(\", \") || r.email || \"\")}</span></span>` },\n    { k: \"_stage\", l: \"Stage\", r: r => stagePill(invStage(r)) },\n    { k: \"interest\", l: \"Interest\", r: r => lvl(r.interest) },\n    { k: \"intended\", l: \"Intended\", num: 1, r: r => esc(money(r.intended)) || `<span class=\"faint\">—</span>` },\n    { k: \"valuation\", l: \"Valuation\", num: 1, r: r => r.valuation ? `${esc(money(r.valuation))}${r.val_type ? ` <span class=\"faint\">${esc(r.val_type)}</span>` : \"\"}` : `<span class=\"faint\">—</span>` },\n    { k: \"source\", l: \"Source\", r: r => esc(r.source) || `<span class=\"faint\">—</span>` },\n    { k: \"last_contact\", l: \"Last contact\", r: r => esc(fmtDate(r.last_contact)) || `<span class=\"faint\">—</span>` },\n    { k: \"next_contact\", l: \"Next contact\", r: r => dueCell(r.next_contact) },\n    { k: \"next_steps\", l: \"Next steps\", r: r => `<span class=\"muted\">${esc(r.next_steps || \"\")}</span>` },\n  ];\n  return [\n    { k: \"merchant\", l: \"Merchant\", r: r => `<span class=\"cell2\"><span class=\"name\">${esc(r.merchant)}</span><span class=\"subline\">${esc([[r.city, r.state].filter(Boolean).join(\", \"), r.industry].filter(Boolean).join(\" · \"))}</span></span>` },\n    { k: \"status\", l: \"Stage\", r: r => stagePill(r.status) },\n    { k: \"interest\", l: \"Interest\", r: r => lvl(r.interest) },\n    { k: \"rep\", l: \"Owner\", r: r => r.rep ? `<span class=\"owner\">${av(r.rep)}${esc(r.rep)}</span>` : `<span class=\"faint\">Unassigned</span>` },\n    { k: \"contact_name\", l: \"Contact\", r: r => r.contact_name ? `<span class=\"cell2\"><span class=\"name\" style=\"font-weight:400\">${esc(r.contact_name)}</span><span class=\"subline\">${esc(r.contact_title || r.contact_phone || r.contact_email || \"\")}</span></span>` : `<span class=\"faint\">—</span>` },\n    { k: \"processor\", l: \"Processor\", r: r => esc(r.processor) || `<span class=\"faint\">—</span>` },\n    { k: \"volume\", l: \"Card volume\", num: 1, r: r => esc(money(r.volume)) || `<span class=\"faint\">—</span>` },\n    { k: \"revenue\", l: \"Revenue\", num: 1, r: r => esc(money(r.revenue)) || `<span class=\"faint\">—</span>` },\n    { k: \"last_contact\", l: \"Last contact\", r: r => r.last_contact ? `<span class=\"cell2\"><span>${esc(fmtDate(r.last_contact))}</span><span class=\"subline\">${esc([r.contact_method, r.last_contacted_by].filter(Boolean).join(\" by \"))}</span></span>` : `<span class=\"faint\">—</span>` },\n    { k: \"next_followup\", l: \"Follow-up\", r: r => dueCell(r.next_followup) },\n  ];\n}\n\nfunction renderContent() {\n  const el = $(\".content\");\n  if (!S.loaded) return;\n  const rows = filtered();\n  S.visible = rows;\n  $(\".toolbar .result\").textContent = `${rows.length} of ${S.rows[S.kind].length}`;\n  if (!S.rows[S.kind].length) {\n    el.innerHTML = `<div class=\"empty\"><h2>No ${esc(K().singular)}s yet</h2><p>Add the first one and it will appear here for the whole team.</p><button class=\"btn primary\" data-act=\"new\">New ${esc(K().singular)}</button></div>`;\n    $(\"[data-act=new]\", el).onclick = () => openRecord(\"new\");\n    return;\n  }\n  if (!rows.length) {\n    el.innerHTML = `<div class=\"empty\"><h2>Nothing matches these filters</h2><p>Try a broader search or clear the filters.</p><button class=\"btn\" data-act=\"clear\">Clear filters</button></div>`;\n    $(\"[data-act=clear]\", el).onclick = () => { S.q = \"\"; S.f = { owner: \"\", stage: \"\", interest: \"\" }; S.quick = \"all\"; renderMain(); };\n    return;\n  }\n  if (S.view === \"board\") return renderBoard(el, rows);\n  const cols = columns(), s = S.sort[S.kind];\n  el.innerHTML = `<table class=\"grid\"><thead><tr>${cols.map(c => `<th class=\"${c.num ? \"num\" : \"\"}\"${s.k === c.k ? ` aria-sort=\"${s.d > 0 ? \"ascending\" : \"descending\"}\"` : \"\"}><button data-sort=\"${c.k}\">${esc(c.l)}${s.k === c.k ? I.sort(s.d) : \"\"}</button></th>`).join(\"\")}</tr></thead>\n  <tbody>${rows.map((r, i) => `<tr data-id=\"${r.id}\" tabindex=\"-1\" class=\"${r.id === S.openId ? \"sel\" : \"\"}\">${cols.map(c => `<td class=\"${c.num ? \"num\" : \"\"}\">${c.r(r)}</td>`).join(\"\")}</tr>`).join(\"\")}</tbody></table>`;\n  $$(\"th [data-sort]\", el).forEach(b => b.onclick = () => {\n    const k = b.dataset.sort, cur = S.sort[S.kind];\n    S.sort[S.kind] = { k, d: cur.k === k ? -cur.d : (cols.find(c => c.k === k)?.num ? -1 : 1) };\n    renderContent();\n  });\n  $(\"tbody\", el).onclick = (e) => { const tr = e.target.closest(\"tr\"); if (tr) openRecord(Number(tr.dataset.id)); };\n}\n\nfunction renderBoard(el, rows) {\n  const stages = stageList();\n  const groups = new Map(stages.map(s => [s, []]));\n  const none = [];\n  rows.forEach(r => { const s = stageOf(r); (groups.get(s) || none).push(r); });\n  const cols = [...(S.kind === \"merchants\" ? [[\"\", none]] : []), ...groups].filter(([s, list]) => list.length || s);\n  const draggable = S.kind === \"merchants\";\n  el.innerHTML = `<div class=\"board\">${cols.map(([s, list]) => `\n    <section class=\"col\" data-stage=\"${esc(s)}\">\n      <div class=\"col-head\">${stagePill(s || \"\")}<span class=\"n\">${list.length}</span><span class=\"sum\">${(() => { const t = list.reduce((a, r) => a + (Number(S.kind === \"investors\" ? r.intended : r.volume) || 0), 0); return t ? esc(money(t)) : \"\"; })()}</span></div>\n      <div class=\"col-body\">${list.map(r => `\n        <button class=\"card\" data-id=\"${r.id}\" ${draggable ? 'draggable=\"true\"' : \"\"}>\n          <span class=\"name\">${esc(r[K().title])}</span>\n          <span class=\"subline\">${esc(S.kind === \"investors\" ? (r.source || r.industry || \"\") : [r.city, r.state].filter(Boolean).join(\", \") || r.industry || \"\")}</span>\n          <span class=\"meta\">${av(ownerOf(r))}${lvl(r.interest)}<span class=\"r\">${dueOf(r) ? dueShort(dueOf(r)) : \"\"}</span></span>\n        </button>`).join(\"\")}</div>\n    </section>`).join(\"\")}</div>`;\n  el.onclick = (e) => { const c = e.target.closest(\".card\"); if (c) openRecord(Number(c.dataset.id)); };\n  if (!draggable) return;\n  let dragId = null;\n  $$(\".card\", el).forEach(c => {\n    c.addEventListener(\"dragstart\", (e) => { dragId = Number(c.dataset.id); c.classList.add(\"dragging\"); e.dataTransfer.effectAllowed = \"move\"; });\n    c.addEventListener(\"dragend\", () => { c.classList.remove(\"dragging\"); $$(\".col.drop\", el).forEach(x => x.classList.remove(\"drop\")); });\n  });\n  $$(\".col\", el).forEach(col => {\n    col.addEventListener(\"dragover\", (e) => { e.preventDefault(); col.classList.add(\"drop\"); });\n    col.addEventListener(\"dragleave\", (e) => { if (!col.contains(e.relatedTarget)) col.classList.remove(\"drop\"); });\n    col.addEventListener(\"drop\", async (e) => {\n      e.preventDefault(); col.classList.remove(\"drop\");\n      const r = S.rows.merchants.find(x => x.id === dragId); const to = col.dataset.stage;\n      if (!r || (r.status || \"\") === to) return;\n      const prev = r.status; r.status = to; renderContent();\n      try {\n        const { row } = await api(\"PATCH\", `/api/v2/merchants/${r.id}`, { changes: { status: to }, _v: r.updated_at });\n        Object.assign(r, row); toast(`${r.merchant} moved to ${to || \"No stage\"}`); renderMain();\n      } catch (ex) { r.status = prev; renderContent(); fail(ex); if (ex.status === 409) refresh(); }\n    });\n  });\n}\n\n/* ---------------- Drawer ---------------- */\nconst isDirty = () => Object.keys(S.draft).length > 0;\nfunction guardDirty() { return !isDirty() || confirm(\"Discard your unsaved changes to this record?\"); }\n\nfunction openRecord(id) {\n  if (S.openId !== null && id !== S.openId && !guardDirty()) return;\n  S.openId = id; S.draft = {}; S.tab = \"details\"; S.activity = [];\n  if (id === \"new\") {\n    S.base = {};\n    if (S.kind === \"merchants\") Object.assign(S.draft, { rep: S.me.name, status: \"Needs Contact\" });\n  } else {\n    S.base = S.rows[S.kind].find(r => r.id === id);\n    if (!S.base) return toast(\"That record is no longer available.\", true);\n    loadActivity();\n  }\n  $(\".scrim\").classList.add(\"on\"); $(\".drawer\").classList.add(\"on\");\n  renderDrawer();\n  $$(\".grid tbody tr\").forEach(tr => tr.classList.toggle(\"sel\", Number(tr.dataset.id) === id));\n  setTimeout(() => { const f = id === \"new\" ? $(\".drawer [data-k] .input\") : $(\".drawer .d-top .icon-btn:last-child\"); f && f.focus(); }, 60);\n}\nfunction closeRecord(force) {\n  if (S.openId === null) return;\n  if (!force && !guardDirty()) return;\n  S.openId = null; S.draft = {};\n  $(\".scrim\").classList.remove(\"on\"); $(\".drawer\").classList.remove(\"on\");\n  $$(\".grid tbody tr.sel\").forEach(tr => tr.classList.remove(\"sel\"));\n}\nasync function loadActivity() {\n  const id = S.openId;\n  try { const { items } = await api(\"GET\", `/api/v2/${S.kind}/${id}/activity`); if (S.openId === id) { S.activity = items; renderTabsCount(); if (S.tab === \"activity\") renderDrawerBody(); } }\n  catch (e) { fail(e); }\n}\nfunction renderTabsCount() { const n = $(\".tabs [data-tab=activity] .n\"); if (n) n.textContent = S.activity.length || \"\"; }\n\nfunction renderDrawer() {\n  const k = K(), r = { ...S.base, ...S.draft }, isNew = S.openId === \"new\";\n  const list = S.visible || [];\n  const idx = list.findIndex(x => x.id === S.openId);\n  const facts = isNew ? \"\" : S.kind === \"merchants\"\n    ? [stagePill(r.status), r.rep ? `<span class=\"owner\">${av(r.rep)}${esc(r.rep)}</span>` : \"\", r.interest ? lvl(r.interest) : \"\", r.next_followup ? `<span>Follow-up ${dueShort(r.next_followup)}</span>` : \"\"].filter(Boolean).join(\"\")\n    : [stagePill(invStage(r)), r.intended ? `<span>${esc(money(r.intended))} intended</span>` : \"\", r.interest ? lvl(r.interest) : \"\"].filter(Boolean).join(\"\");\n  $(\".drawer\").innerHTML = `\n    <div class=\"d-top\">\n      <span class=\"crumb\">${esc(k.label)}${!isNew && idx >= 0 ? ` · ${idx + 1} of ${list.length}` : \"\"}</span>\n      ${isNew ? \"\" : `<button class=\"icon-btn\" data-nav=\"-1\" title=\"Previous (K)\" ${idx <= 0 ? \"disabled\" : \"\"}>${I.up}</button><button class=\"icon-btn\" data-nav=\"1\" title=\"Next (J)\" ${idx < 0 || idx >= list.length - 1 ? \"disabled\" : \"\"}>${I.down}</button>`}\n      <button class=\"icon-btn\" data-close title=\"Close (Esc)\">${I.close}</button>\n    </div>\n    <div class=\"d-head\"><h2>${isNew ? `New ${esc(k.singular)}` : esc(r[k.title] || \"Untitled\")}</h2>${facts ? `<div class=\"facts\">${facts}</div>` : \"\"}</div>\n    ${isNew ? `<div style=\"height:14px;border-bottom:1px solid var(--line)\"></div>` : `<div class=\"tabs\" role=\"tablist\"><button role=\"tab\" data-tab=\"details\" aria-selected=\"${S.tab === \"details\"}\">Details</button><button role=\"tab\" data-tab=\"activity\" aria-selected=\"${S.tab === \"activity\"}\">Activity<span class=\"n\">${S.activity.length || \"\"}</span></button></div>`}\n    <div class=\"d-body\"></div>\n    <div class=\"d-foot\"></div>`;\n  $(\".drawer [data-close]\").onclick = () => closeRecord();\n  $$(\".drawer [data-nav]\").forEach(b => b.onclick = () => stepRecord(Number(b.dataset.nav)));\n  $$(\".drawer [data-tab]\").forEach(b => b.onclick = () => { S.tab = b.dataset.tab; $$(\".drawer [data-tab]\").forEach(x => x.setAttribute(\"aria-selected\", String(x === b))); renderDrawerBody(); });\n  renderDrawerBody();\n}\nfunction stepRecord(n) {\n  const list = S.visible || []; const i = list.findIndex(x => x.id === S.openId);\n  const nx = list[i + n]; if (nx) { openRecord(nx.id); const tr = $(`.grid tr[data-id=\"${nx.id}\"]`); tr && tr.scrollIntoView({ block: \"nearest\" }); }\n}\n\nfunction inputFor(f, v) {\n  const id = \"f_\" + f.k, val = v ?? \"\";\n  const common = `class=\"input\" id=\"${id}\" data-input=\"${f.k}\"`;\n  if (f.t === \"textarea\") return `<textarea ${common} rows=\"${f.k === \"notes\" ? 6 : 3}\">${esc(val)}</textarea>`;\n  if (f.t === \"select\") {\n    const opts = [...f.o]; if (val && !opts.includes(val)) opts.unshift(val);\n    return `<select ${common}><option value=\"\">—</option>${opts.map(o => `<option${o === val ? \" selected\" : \"\"}>${esc(o)}</option>`).join(\"\")}</select>`;\n  }\n  if (f.t === \"date\") {\n    if (val && !/^\\d{4}-\\d{2}-\\d{2}$/.test(val)) return `<input ${common} type=\"text\" value=\"${esc(val)}\">`;\n    return `<input ${common} type=\"date\" value=\"${esc(val)}\">`;\n  }\n  if (f.t === \"money\" || f.t === \"number\") return `<input ${common} type=\"text\" inputmode=\"decimal\" value=\"${esc(val)}\" ${f.t === \"money\" ? 'placeholder=\"$\"' : \"\"}>`;\n  return `<input ${common} type=\"${f.t === \"email\" ? \"email\" : f.t === \"tel\" ? \"tel\" : \"text\"}\" value=\"${esc(val)}\" ${f.req ? \"required\" : \"\"}>`;\n}\n\nfunction renderDrawerBody() {\n  const body = $(\".drawer .d-body\"), foot = $(\".drawer .d-foot\"), k = K(), isNew = S.openId === \"new\";\n  if (S.tab === \"activity\" && !isNew) {\n    const fm = fieldMap(S.kind);\n    body.innerHTML = `\n      <div class=\"composer\"><label class=\"sr\" for=\"note\">Add a note</label><textarea class=\"input\" id=\"note\" placeholder=\"Log a call, meeting or next step\"></textarea>\n        <div class=\"row\"><span>${MOD}Enter to add</span><button class=\"btn primary\" data-addnote>Add note</button></div></div>\n      ${S.activity.length ? `<ul class=\"feed\">${S.activity.map(a => {\n        const m = /^([a-z_]+): (.*) → (.*)$/s.exec(a.text || \"\");\n        const isNote = /^Note: /.test(a.text || \"\");\n        const what = m && fm[m[1]]\n          ? `<span class=\"chg\">Changed <b>${esc(fm[m[1]].l.replace(/ \\(.*\\)$/, \"\"))}</b> from <s>${esc(m[2])}</s> to <b>${esc(m[3])}</b></span>`\n          : esc(isNote ? a.text.slice(6) : a.text);\n        return `<li>${av(a.by)}<div><span class=\"who\">${esc(a.by || \"Unknown\")}</span><span class=\"when\" title=\"${esc(new Date(a.at).toLocaleString())}\">${esc(ago(a.at))}</span><div class=\"what${isNote ? \" note\" : \"\"}\">${what}</div></div></li>`;\n      }).join(\"\")}</ul>` : `<div class=\"empty\" style=\"margin:40px auto\"><p>No activity yet. Notes and every field change will appear here.</p></div>`}`;\n    const ta = $(\"#note\"), btn = $(\"[data-addnote]\");\n    const add = async () => {\n      const text = ta.value.trim(); if (!text) return ta.focus();\n      btn.disabled = true;\n      try {\n        const res = await api(\"POST\", `/api/v2/${S.kind}/${S.openId}/activity`, { text });\n        S.base.updated_at = res.updated_at; S.base.updated_by = S.me.name;\n        ta.value = \"\"; await loadActivity(); toast(\"Note added\");\n      } catch (e) { fail(e); } finally { btn.disabled = false; }\n    };\n    btn.onclick = add;\n    ta.onkeydown = (e) => { if (e.key === \"Enter\" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); add(); } };\n    foot.innerHTML = `<span class=\"note\">${S.base.updated_at ? `Last updated ${esc(ago(S.base.updated_at))}${S.base.updated_by ? ` by ${esc(S.base.updated_by)}` : \"\"}` : \"\"}</span>`;\n    return;\n  }\n  const r = { ...S.base, ...S.draft };\n  body.innerHTML = k.sections.map(([title, fields]) => `\n    <section class=\"sec\"><h3>${esc(title)}</h3><div class=\"fgrid\">\n      ${fields.map(f => `<div class=\"field${f.w === 2 ? \" w2\" : \"\"}${f.k in S.draft ? \" changed\" : \"\"}\" data-k=\"${f.k}\"><label for=\"f_${f.k}\">${esc(f.l)}${f.req ? \"\" : \"\"}</label>${inputFor(f, r[f.k])}</div>`).join(\"\")}\n    </div></section>`).join(\"\") + (isNew ? \"\" : `<p class=\"faint\" style=\"font-size:12px;margin-top:16px\">Created ${esc(fmtDate(S.base.created_at))}${S.base.added_by ? ` by ${esc(S.base.added_by)}` : \"\"}.</p>`);\n  body.oninput = body.onchange = (e) => {\n    const inp = e.target.closest(\"[data-input]\"); if (!inp) return;\n    const key = inp.dataset.input, base = S.base[key] ?? \"\";\n    const v = inp.value;\n    if (String(base) === v) delete S.draft[key]; else S.draft[key] = v;\n    inp.closest(\".field\").classList.toggle(\"changed\", key in S.draft);\n    inp.closest(\".field\").classList.remove(\"bad\");\n    syncFoot();\n  };\n  renderFoot();\n}\n\n// Update the footer in place while typing; rebuilding it on blur would swallow the Save click.\nfunction syncFoot() {\n  const foot = $(\".drawer .d-foot\"), save = $(\"[data-save]\", foot);\n  if (!save) return renderFoot();\n  const isNew = S.openId === \"new\", n = Object.keys(S.draft).length;\n  save.disabled = !n;\n  const note = $(\".note\", foot);\n  if (note) { note.textContent = n ? `${n} unsaved change${n > 1 ? \"s\" : \"\"}` : (S.base.updated_at ? `Saved · updated ${ago(S.base.updated_at)}${S.base.updated_by ? ` by ${S.base.updated_by}` : \"\"}` : \"\"); note.classList.toggle(\"dirty\", !!n); }\n  const c = $(\"[data-cancel]\", foot); if (c) c.textContent = n || isNew ? \"Cancel\" : \"Close\";\n}\nfunction renderFoot() {\n  const foot = $(\".drawer .d-foot\"), isNew = S.openId === \"new\", n = Object.keys(S.draft).length;\n  if (S.tab === \"activity\" && !isNew) return;\n  const msg = isNew ? \"\" : n ? `${n} unsaved change${n > 1 ? \"s\" : \"\"}` : (S.base.updated_at ? `Saved · updated ${ago(S.base.updated_at)}${S.base.updated_by ? ` by ${S.base.updated_by}` : \"\"}` : \"\");\n  foot.innerHTML = `\n    ${isNew ? `<span class=\"spacer\"></span>` : `<button class=\"btn danger\" data-del>Delete</button><span class=\"note${n ? \" dirty\" : \"\"}\">${esc(msg)}</span>`}\n    <button class=\"btn ghost\" data-cancel>${n || isNew ? \"Cancel\" : \"Close\"}</button>\n    <button class=\"btn primary\" data-save ${!n ? \"disabled\" : \"\"}>${isNew ? `Create ${esc(K().singular)}` : \"Save changes\"} <span class=\"kbd\">${MOD}S</span></button>`;\n  $(\"[data-save]\", foot).onclick = save;\n  $(\"[data-cancel]\", foot).onclick = () => {\n    if (isNew || !n) return closeRecord(true);\n    S.draft = {}; renderDrawerBody();\n  };\n  const d = $(\"[data-del]\", foot); if (d) d.onclick = del;\n}\n\nasync function save() {\n  if (!isDirty()) return;\n  const k = K(), isNew = S.openId === \"new\";\n  const name = (S.draft[k.title] ?? S.base[k.title] ?? \"\").trim();\n  if (!name) {\n    const f = $(`.drawer [data-k=\"${k.title}\"]`); f.classList.add(\"bad\"); $(\".input\", f).focus();\n    return toast(`Add a ${k.singular} name first.`, true);\n  }\n  const btn = $(\".drawer [data-save]\"); btn.disabled = true;\n  try {\n    if (isNew) {\n      const { row } = await api(\"POST\", `/api/v2/${S.kind}`, S.draft);\n      S.rows[S.kind].unshift(row); S.draft = {};\n      toast(`${row[k.title]} created`); renderMain(); openRecord(row.id);\n    } else {\n      const { row } = await api(\"PATCH\", `/api/v2/${S.kind}/${S.openId}`, { changes: S.draft, _v: S.base.updated_at || \"\" });\n      Object.assign(S.base, row); S.draft = {};\n      toast(\"Changes saved\"); renderMain(); renderDrawer(); loadActivity();\n    }\n  } catch (e) {\n    if (e.status === 409 && e.data?.row) { Object.assign(S.base, e.data.row); const i = S.rows[S.kind].findIndex(x => x.id === S.openId); if (i >= 0) S.rows[S.kind][i] = S.base; renderDrawerBody(); }\n    fail(e); const b = $(\".drawer [data-save]\"); if (b) b.disabled = false;\n  }\n}\nasync function del() {\n  const k = K(), name = S.base[k.title];\n  if (!confirm(`Delete ${name}? This removes the record and its activity for the whole team. It can't be undone.`)) return;\n  try {\n    await api(\"DELETE\", `/api/v2/${S.kind}/${S.openId}`);\n    S.rows[S.kind] = S.rows[S.kind].filter(r => r.id !== S.openId);\n    closeRecord(true); renderMain(); toast(`${name} deleted`);\n  } catch (e) { fail(e); }\n}\n\n/* ---------------- Palette ---------------- */\nlet palItems = [], palIdx = 0;\nfunction openPalette() { const p = $(\".pal\"); if (!p) return; p.classList.add(\"on\"); const i = $(\"input\", p); i.value = \"\"; renderPalette(\"\"); i.focus(); }\nfunction closePalette() { const p = $(\".pal\"); p && p.classList.remove(\"on\"); }\nfunction renderPalette(q) {\n  q = q.trim().toLowerCase();\n  const actions = [\n    { g: \"Actions\", t: `New ${K().singular}`, run: () => openRecord(\"new\") },\n    ...Object.entries(CFG.kinds).filter(([k]) => k !== S.kind).map(([k, v]) => ({ g: \"Actions\", t: `Go to ${v.label}`, run: () => switchKind(k) })),\n    { g: \"Actions\", t: \"Show follow-ups due\", run: () => { S.quick = \"due\"; renderMain(); } },\n    { g: \"Actions\", t: `Switch to ${S.view === \"table\" ? \"board\" : \"table\"} layout`, run: () => { S.view = S.view === \"table\" ? \"board\" : \"table\"; localStorage.setItem(\"cs.view\", S.view); renderMain(); } },\n    { g: \"Actions\", t: \"Export this view as CSV\", run: exportCSV },\n    { g: \"Actions\", t: \"Switch light or dark theme\", run: toggleTheme },\n    { g: \"Actions\", t: \"Sign out\", run: signOut },\n  ].filter(a => !q || a.t.toLowerCase().includes(q));\n  const recs = [];\n  for (const [kind, v] of Object.entries(CFG.kinds)) {\n    for (const r of S.rows[kind]) {\n      const hay = [r[v.title], r.contact_name, r.contact_email, r.email, r.city, r.industry, r.processor, r.source].filter(Boolean).join(\" \").toLowerCase();\n      if (q && !q.split(/\\s+/).every(w => hay.includes(w))) continue;\n      recs.push({ g: v.label, t: r[v.title] || \"Untitled\", sub: kind === \"merchants\" ? [r.status, r.rep, r.city].filter(Boolean).join(\" · \") : [invStage(r), money(r.intended)].filter(Boolean).join(\" · \"), run: () => { if (kind !== S.kind) switchKind(kind); openRecord(r.id); } });\n    }\n  }\n  palItems = q ? [...recs.slice(0, 30), ...actions] : [...actions, ...recs.slice(0, 12)];\n  palIdx = 0;\n  let last = \"\";\n  $(\".pal-list\").innerHTML = palItems.length ? palItems.map((it, i) => {\n    const g = it.g !== last ? `<div class=\"pal-group\">${esc(it.g)}</div>` : \"\"; last = it.g;\n    return `${g}<div class=\"pal-item\" role=\"option\" data-i=\"${i}\" aria-selected=\"${i === 0}\">${esc(it.t)}${it.sub ? `<small>${esc(it.sub)}</small>` : \"\"}</div>`;\n  }).join(\"\") : `<div class=\"pal-group\">No matches</div>`;\n}\nfunction bindPalette() {\n  const p = $(\".pal\"), inp = $(\"input\", p), list = $(\".pal-list\", p);\n  p.addEventListener(\"mousedown\", (e) => { if (e.target === p) closePalette(); });\n  inp.addEventListener(\"input\", () => renderPalette(inp.value));\n  const mark = () => { $$(\".pal-item\", list).forEach(el => el.setAttribute(\"aria-selected\", String(Number(el.dataset.i) === palIdx))); const s = $(`.pal-item[data-i=\"${palIdx}\"]`, list); s && s.scrollIntoView({ block: \"nearest\" }); };\n  inp.addEventListener(\"keydown\", (e) => {\n    if (e.key === \"ArrowDown\") { e.preventDefault(); palIdx = Math.min(palItems.length - 1, palIdx + 1); mark(); }\n    else if (e.key === \"ArrowUp\") { e.preventDefault(); palIdx = Math.max(0, palIdx - 1); mark(); }\n    else if (e.key === \"Enter\") { e.preventDefault(); const it = palItems[palIdx]; if (it) { closePalette(); it.run(); } }\n    else if (e.key === \"Escape\") { e.preventDefault(); closePalette(); }\n  });\n  list.addEventListener(\"click\", (e) => { const el = e.target.closest(\".pal-item\"); if (el) { closePalette(); palItems[Number(el.dataset.i)].run(); } });\n}\n\n/* ---------------- Misc actions ---------------- */\nfunction exportCSV() {\n  const k = K(), rows = S.visible || filtered();\n  const cols = [...k.fields.map(f => [f.k, f.l]), ...(S.kind === \"investors\" ? [[\"_stage\", \"Stage\"]] : []), [\"added_by\", \"Added by\"], [\"created_at\", \"Created\"], [\"updated_by\", \"Updated by\"], [\"updated_at\", \"Updated\"]];\n  const cell = (v) => { let s = String(v ?? \"\"); if (/^[=+\\-@]/.test(s)) s = \"'\" + s; return /[\",\\n]/.test(s) ? `\"${s.replace(/\"/g, '\"\"')}\"` : s; };\n  const csv = [cols.map(c => cell(c[1])).join(\",\"), ...rows.map(r => cols.map(([key]) => cell(key === \"_stage\" ? invStage(r) : r[key])).join(\",\"))].join(\"\\r\\n\");\n  const a = document.createElement(\"a\");\n  a.href = URL.createObjectURL(new Blob([\"\\ufeff\" + csv], { type: \"text/csv\" }));\n  a.download = `chargesecured-${S.kind}-${today()}.csv`; a.click(); URL.revokeObjectURL(a.href);\n  toast(`Exported ${rows.length} ${rows.length === 1 ? k.singular : k.singular + \"s\"}`);\n}\nfunction toggleTheme() {\n  const d = document.documentElement, next = d.dataset.theme === \"dark\" ? \"light\" : \"dark\";\n  d.dataset.theme = next; localStorage.setItem(\"cs.theme\", next);\n}\nasync function signOut() {\n  if (!guardDirty()) return;\n  try { await api(\"POST\", \"/api/v2/logout\"); } catch {}\n  S.me = null; renderLogin();\n}\nfunction moveSel(d, open) {\n  const rows = $$(\".grid tbody tr\"); if (!rows.length) return;\n  if (open && S.selIdx < 0) S.selIdx = 0;\n  else if (!open) S.selIdx = Math.max(0, Math.min(rows.length - 1, S.selIdx + d));\n  const tr = rows[S.selIdx]; if (!tr) return;\n  if (open) return openRecord(Number(tr.dataset.id));\n  tr.focus(); tr.scrollIntoView({ block: \"nearest\" });\n}\n\ndocument.addEventListener(\"keydown\", (e) => {\n  if (!S.me) return;\n  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName);\n  const mod = e.metaKey || e.ctrlKey;\n  if (mod && e.key.toLowerCase() === \"k\") { e.preventDefault(); $(\".pal.on\") ? closePalette() : openPalette(); return; }\n  if ($(\".pal.on\")) return;\n  if (mod && e.key.toLowerCase() === \"s\" && S.openId !== null) { e.preventDefault(); save(); return; }\n  if (mod && e.key === \"Enter\" && S.openId !== null && S.tab === \"details\") { e.preventDefault(); save(); return; }\n  if (e.key === \"Escape\") { if (S.openId !== null) { e.preventDefault(); if (typing) document.activeElement.blur(); else closeRecord(); } return; }\n  if (typing || mod || e.altKey) return;\n  if (e.key === \"n\" || e.key === \"N\") { e.preventDefault(); openRecord(\"new\"); }\n  else if (e.key === \"/\") { e.preventDefault(); $(\".toolbar .search input\")?.focus(); }\n  else if (S.openId !== null && S.openId !== \"new\" && (e.key === \"j\" || e.key === \"k\")) stepRecord(e.key === \"j\" ? 1 : -1);\n  else if (S.openId === null && S.view === \"table\" && (e.key === \"j\" || e.key === \"ArrowDown\")) { e.preventDefault(); moveSel(1); }\n  else if (S.openId === null && S.view === \"table\" && (e.key === \"k\" || e.key === \"ArrowUp\")) { e.preventDefault(); moveSel(-1); }\n  else if (S.openId === null && e.key === \"Enter\" && S.selIdx >= 0) { e.preventDefault(); moveSel(0, true); }\n});\nwindow.addEventListener(\"beforeunload\", (e) => { if (isDirty()) { e.preventDefault(); e.returnValue = \"\"; } });\n\n/* ---------------- Boot ---------------- */\nasync function refresh(quiet) {\n  try {\n    const [m, i] = await Promise.all([api(\"GET\", \"/api/v2/merchants\"), api(\"GET\", \"/api/v2/investors\")]);\n    S.rows.merchants = m.rows; S.rows.investors = i.rows; S.loaded = true;\n    if (S.openId !== null && S.openId !== \"new\" && !isDirty()) {\n      const fresh = S.rows[S.kind].find(r => r.id === S.openId);\n      if (fresh && fresh.updated_at !== S.base.updated_at) { S.base = fresh; renderDrawer(); loadActivity(); }\n    }\n    if (!quiet || !$(\".toolbar .search input:focus\")) renderMain(); else renderContent();\n  } catch (e) { if (!quiet) fail(e); }\n}\nasync function boot() {\n  try { S.me = await api(\"GET\", \"/api/v2/me\"); }\n  catch { return renderLogin(); }\n  renderShell(); renderMain(); await refresh();\n  clearInterval(S.timer);\n  S.timer = setInterval(() => { if (document.visibilityState === \"visible\" && S.me && !isDirty()) refresh(true); }, 45000);\n  document.addEventListener(\"visibilitychange\", () => { if (document.visibilityState === \"visible\" && S.me && !isDirty()) refresh(true); });\n}\ndocument.documentElement.dataset.theme = localStorage.getItem(\"cs.theme\") || (matchMedia(\"(prefers-color-scheme: dark)\").matches ? \"dark\" : \"light\");\nboot();\n})();\n</script>\n</body>\n</html>\n";

/* ============================================================================
 * ADVISORS tab (Board of Advisors) — added under Merchant Pipeline and Investor Relations.
 * Fields: name, email, phone, current title, current company, date added,
 * agreement sent (Yes/No), agreement signed (Yes/No), interest (High/Medium/Low).
 * Data lives in the "advisors" table of the crm database; changes are logged in advisor_activity.
 * ========================================================================== */
KINDS.advisors = {
  table: "advisors", act: "advisor_activity", fk: "advisor_id", title: "name",
  singular: "advisor", label: "Advisors", sub: "Board of advisors: agreements and interest",
  sections: [
    ["Advisor", [
      { k: "name", l: "Name", t: "text", req: true, w: 2 },
      { k: "email", l: "Email", t: "email" },
      { k: "phone", l: "Phone", t: "tel" },
      { k: "title", l: "Current title", t: "text" },
      { k: "company", l: "Current company", t: "text" },
    ]],
    ["Agreement", [
      { k: "date_added", l: "Date added", t: "date" },
      { k: "interest", l: "Interest level", t: "select", o: LEVELS },
      { k: "agreement_sent", l: "Agreement sent", t: "select", o: YESNO },
      { k: "agreement_signed", l: "Agreement signed", t: "select", o: YESNO },
    ]],
  ],
};
KINDS.advisors.fields = KINDS.advisors.sections.flatMap(s => s[1]);

let advisorTablesReady = false;
async function ensureAdvisorTables(env) {
  if (advisorTablesReady) return;
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS advisors (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, email TEXT,
      phone TEXT, title TEXT, company TEXT, date_added TEXT, agreement_sent TEXT, agreement_signed TEXT, interest TEXT,
      added_by TEXT, created_at TEXT, updated_by TEXT, updated_at TEXT)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS advisor_activity (id INTEGER PRIMARY KEY AUTOINCREMENT, advisor_id INTEGER,
      "by" TEXT, at TEXT, text TEXT)`),
  ]);
  advisorTablesReady = true;
}

// Teach the browser app about the new tab. If any step doesn't match (e.g. the app was changed elsewhere),
// nothing is altered and the CRM keeps working exactly as before, just without the Advisors tab.
const ADVISOR_PATCHES = [
 [
  "rows: { merchants: [], investors: [] }, loaded: false,",
  "rows: { merchants: [], investors: [], advisors: [] }, loaded: false,"
 ],
 [
  "sort: { merchants: { k: \"_touched\", d: -1 }, investors: { k: \"_touched\", d: -1 } },",
  "sort: { merchants: { k: \"_touched\", d: -1 }, investors: { k: \"_touched\", d: -1 }, advisors: { k: \"_touched\", d: -1 } },"
 ],
 [
  "const I = {",
  "const I = {\n  advisors: `<svg width=\"16\" height=\"16\" viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><circle cx=\"5.5\" cy=\"5\" r=\"2.2\"/><circle cx=\"11\" cy=\"5.5\" r=\"1.8\"/><path d=\"M1.8 13.5c.4-2.6 1.8-4 3.7-4s3.3 1.4 3.7 4M9.4 9.6c.5-.2 1-.3 1.6-.3 1.6 0 2.8 1.2 3.2 3.4\"/></svg>`,"
 ],
 [
  "const INV_STAGES = [\"In discussion\", \"Closing\", \"Funded\", \"Later round\", \"Passed\"];",
  "const INV_STAGES = [\"In discussion\", \"Closing\", \"Funded\", \"Later round\", \"Passed\"];\nconst ADV_STAGES = [\"Not sent\", \"Agreement sent\", \"Signed\"];\nfunction advStage(r) { if (yes(r.agreement_signed)) return \"Signed\"; if (yes(r.agreement_sent)) return \"Agreement sent\"; return \"Not sent\"; }"
 ],
 [
  "const stageOf = (r, kind = S.kind) => kind === \"investors\" ? invStage(r) : (r.status || \"\");",
  "const stageOf = (r, kind = S.kind) => kind === \"investors\" ? invStage(r) : kind === \"advisors\" ? advStage(r) : (r.status || \"\");"
 ],
 [
  "if (kind === \"investors\") return INV_STAGES;",
  "if (kind === \"advisors\") return ADV_STAGES;\n  if (kind === \"investors\") return INV_STAGES;"
 ],
 [
  "if (/^(won|funded|onboarding)$/i.test(s)) return \"won\";",
  "if (/^(won|funded|onboarding|signed)$/i.test(s)) return \"won\";"
 ],
 [
  "if (/^needs contact$/i.test(s)) return \"new\";",
  "if (/^(needs contact|not sent)$/i.test(s)) return \"new\";"
 ],
 [
  "const ownerOf = (r) => S.kind === \"investors\" ? (r.added_by || \"\") : (r.rep || \"\");",
  "const ownerOf = (r) => S.kind !== \"merchants\" ? (r.added_by || \"\") : (r.rep || \"\");"
 ],
 [
  "if (S.kind === \"investors\") {\n    const funded",
  "if (S.kind === \"advisors\") {\n    const signed = rows.filter(r => advStage(r) === \"Signed\").length;\n    const awaiting = rows.filter(r => advStage(r) === \"Agreement sent\").length;\n    const notSent = rows.filter(r => advStage(r) === \"Not sent\").length;\n    return [\n      { v: rows.length, l: \"Advisors\", q: \"all\" },\n      { v: notSent, l: \"Agreement not sent\" },\n      { v: awaiting, l: \"Awaiting signature\" },\n      { v: signed, l: \"Agreements signed\" },\n      { v: rows.filter(r => /^(high|hot)$/i.test(r.interest || \"\")).length, l: \"High interest\", q: \"high\" },\n    ];\n  }\n  if (S.kind === \"investors\") {\n    const funded"
 ],
 [
  "function columns() {",
  "function columns() {\n  if (S.kind === \"advisors\") return [\n    { k: \"name\", l: \"Advisor\", r: r => `<span class=\"cell2\"><span class=\"name\">${esc(r.name)}</span><span class=\"subline\">${esc([r.title, r.company].filter(Boolean).join(\" at \"))}</span></span>` },\n    { k: \"_stage\", l: \"Agreement\", r: r => stagePill(advStage(r)) },\n    { k: \"interest\", l: \"Interest\", r: r => lvl(r.interest) },\n    { k: \"email\", l: \"Email\", r: r => esc(r.email) || `<span class=\"faint\">—</span>` },\n    { k: \"phone\", l: \"Phone\", r: r => esc(r.phone) || `<span class=\"faint\">—</span>` },\n    { k: \"agreement_sent\", l: \"Sent\", r: r => esc(r.agreement_sent) || `<span class=\"faint\">—</span>` },\n    { k: \"agreement_signed\", l: \"Signed\", r: r => esc(r.agreement_signed) || `<span class=\"faint\">—</span>` },\n    { k: \"date_added\", l: \"Date added\", r: r => esc(fmtDate(r.date_added)) || `<span class=\"faint\">—</span>` },\n  ];"
 ],
 [
  "S.kind === \"investors\" ? (r.source || r.industry || \"\")",
  "S.kind === \"advisors\" ? [r.title, r.company].filter(Boolean).join(\" at \") : S.kind === \"investors\" ? (r.source || r.industry || \"\")"
 ],
 [
  "const facts = isNew ? \"\" : S.kind === \"merchants\"",
  "const facts = isNew ? \"\" : S.kind === \"advisors\"\n    ? [stagePill(advStage(r)), (r.title || r.company) ? `<span>${esc([r.title, r.company].filter(Boolean).join(\" at \"))}</span>` : \"\", r.interest ? lvl(r.interest) : \"\"].filter(Boolean).join(\"\")\n    : S.kind === \"merchants\""
 ],
 [
  "if (S.kind === \"merchants\") Object.assign(S.draft, { rep: S.me.name, status: \"Needs Contact\" });",
  "if (S.kind === \"merchants\") Object.assign(S.draft, { rep: S.me.name, status: \"Needs Contact\" });\n    if (S.kind === \"advisors\") Object.assign(S.draft, { date_added: today(), agreement_sent: \"No\", agreement_signed: \"No\" });"
 ],
 [
  "sub: kind === \"merchants\" ?",
  "sub: kind === \"advisors\" ? [advStage(r), [r.title, r.company].filter(Boolean).join(\" at \")].filter(Boolean).join(\" · \") : kind === \"merchants\" ?"
 ],
 [
  "r.processor, r.source].filter(Boolean).join(\" \").toLowerCase();",
  "r.processor, r.source, r.title, r.company].filter(Boolean).join(\" \").toLowerCase();"
 ],
 [
  "const [m, i] = await Promise.all([api(\"GET\", \"/api/v2/merchants\"), api(\"GET\", \"/api/v2/investors\")]);",
  "const [m, i, a] = await Promise.all([api(\"GET\", \"/api/v2/merchants\"), api(\"GET\", \"/api/v2/investors\"), api(\"GET\", \"/api/v2/advisors\").catch(() => ({ rows: [] }))]);"
 ],
 [
  "S.rows.merchants = m.rows; S.rows.investors = i.rows; S.loaded = true;",
  "S.rows.merchants = m.rows; S.rows.investors = i.rows; S.rows.advisors = a.rows; S.loaded = true;"
 ],
 [
  "S.kind === \"investors\" ? [[\"_stage\", \"Stage\"]]",
  "S.kind !== \"merchants\" ? [[\"_stage\", \"Stage\"]]"
 ],
 [
  "key === \"_stage\" ? invStage(r)",
  "key === \"_stage\" ? stageOf(r)"
 ],
 [
  "S.kind === \"investors\" ? \"Added by\" : \"Owner\"",
  "S.kind !== \"merchants\" ? \"Added by\" : \"Owner\""
 ]
];
let PAGE_V = PAGE, ADVISORS_ON = true;
for (const [find, repl] of ADVISOR_PATCHES) {
  if (PAGE_V.split(find).length !== 2) { ADVISORS_ON = false; break; }
  PAGE_V = PAGE_V.replace(find, () => repl);
}
if (!ADVISORS_ON) PAGE_V = PAGE;

/* ============================================================================
 * INTEGRATIONS tab + "Integrations they use" on every merchant / client record.
 * Integrations live in the "integrations" table (changes logged in integration_activity).
 * Each merchant's software list lives in merchants.integrations as JSON:
 *   [{ "name": "Toast", "use": "POS", "note": "" }, ...]
 * Multi-value integration fields are JSON too:
 *   contacts      [{ name, title, phone, email }, ...]
 *   team          ["Harrison", "Tim", ...]
 *   requested_by  [{ id: <merchant id or null>, name: "Client name" }, ...]
 * ========================================================================== */
const INT_INDUSTRIES = [
  "Restaurants & Hospitality", "Bars & Nightlife", "Hotels & Lodging", "Retail", "E-commerce",
  "Fitness & Wellness", "Beauty & Salons", "Healthcare & Medical", "Travel & Transportation",
  "Events & Ticketing", "Entertainment", "Professional Services", "Home Services", "Automotive",
  "Education", "Real Estate", "Nonprofit", "Multi-industry", "Other",
];
const INT_STAGES = [
  "Researching", "Needs Contact", "Contacted", "In Discussions", "Proposal Sent", "Negotiating",
  "Agreement Signed", "Building Integration", "Live", "On Hold", "Declined",
];
const INT_USES = [
  "Accounting", "Staff pay / Payroll", "Tipping", "Marketing", "CRM", "Reservations", "POS",
  "Payments", "Online ordering", "Delivery", "Scheduling", "Inventory", "Loyalty / Gift cards",
  "Email / SMS", "E-commerce", "Booking / Ticketing", "Reviews", "Other",
];
// Suggestions only (shown as type-ahead); anything can be typed.
const INT_KNOWN = [
  "Toast", "Square", "Clover", "Lightspeed", "Shopify", "SpotOn", "Revel", "TouchBistro", "Stripe",
  "OpenTable", "Resy", "SevenRooms", "Tock", "7shifts", "Homebase", "Gusto", "ADP", "Paychex",
  "Rippling", "QuickBooks", "Xero", "Restaurant365", "Mailchimp", "Klaviyo", "HubSpot", "Salesforce",
  "Mindbody", "Vagaro", "Olo", "DoorDash", "Uber Eats", "Grubhub",
];
const INT_CFG = { industries: INT_INDUSTRIES, stages: INT_STAGES, uses: INT_USES, known: INT_KNOWN };
const MULTI_TYPES = new Set(["contacts", "team", "requests", "intlist", "tags", "links", "people", "files", "checklist", "callnotes"]);

KINDS.integrations = {
  table: "integrations", act: "integration_activity", fk: "integration_id", title: "name",
  singular: "integration", label: "Integrations", sub: "Partner software, deals and client demand",
  sections: [
    ["Integration", [
      { k: "name", l: "Integration name", t: "text", req: true, w: 2 },
      { k: "industry", l: "Industry they service", t: "select", o: INT_INDUSTRIES },
      { k: "status", l: "Status", t: "select", o: INT_STAGES },
      { k: "revenue", l: "Revenue ($)", t: "money" },
      { k: "client_count", l: "How many clients", t: "number" },
      { k: "website", l: "Website", t: "url", w: 2 },
    ]],
    ["Contacts", [
      { k: "contacts", l: "Contact people", t: "contacts", w: 2 },
    ]],
    ["Relationship", [
      { k: "owner", l: "Who's dealing with them", t: "select", o: TEAM_NAMES },
      { k: "date_contacted", l: "Date of contact", t: "date" },
      { k: "last_contact", l: "Last contact", t: "date" },
      { k: "team", l: "Team members on this case", t: "team", w: 2 },
      { k: "next_steps", l: "Next steps", t: "textarea", w: 2 },
    ]],
    ["Deal", [
      { k: "offering", l: "Their offering", t: "textarea", w: 2 },
      { k: "pricing", l: "Their pricing", t: "textarea", w: 2 },
      { k: "our_deal", l: "Our deal with them", t: "textarea", w: 2 },
    ]],
    ["Client demand", [
      { k: "requested", l: "Requested by clients", t: "select", o: YESNO },
      { k: "requested_by", l: "Clients who requested it", t: "requests", w: 2 },
      { k: "_usage", l: "Clients already using it (from merchant records)", t: "usage", w: 2, virtual: true },
    ]],
    ["Notes", [
      { k: "notes", l: "Notes", t: "textarea", w: 2 },
    ]],
  ],
};
KINDS.integrations.fields = KINDS.integrations.sections.flatMap(s => s[1]).filter(f => !f.virtual);

// "Integrations they use" on every merchant / client record (unlimited rows).
{
  const secs = KINDS.merchants.sections.slice();
  const at = secs.findIndex(s => s[0] === "Notes");
  secs.splice(at < 0 ? secs.length : at, 0, ["Integrations they use", [
    { k: "integrations", l: "Software they use (name, what it's for, notes)", t: "intlist", w: 2 },
  ]]);
  KINDS.merchants.sections = secs;
  KINDS.merchants.fields = secs.flatMap(s => s[1]);
}

// "Team members on this case" on every tab, and "Next steps" where a tab didn't have one.
const TEAM_FIELD = { k: "team", l: "Team members on this case", t: "team", w: 2 };
const NEXT_FIELD = { k: "next_steps", l: "Next steps", t: "textarea", w: 2 };
function addFields(kind, sectionName, fields, afterKey) {
  const sec = kind.sections.find(s => s[0] === sectionName);
  if (!sec) return;
  const list = sec[1].slice();
  const i = afterKey ? list.findIndex(f => f.k === afterKey) : -1;
  list.splice(i < 0 ? list.length : i + 1, 0, ...fields);
  kind.sections = kind.sections.map(s => (s === sec ? [s[0], list] : s));
  kind.fields = kind.sections.flatMap(s => s[1]).filter(f => !f.virtual);
}
addFields(KINDS.merchants, "Pipeline", [TEAM_FIELD]);
addFields(KINDS.merchants, "Outreach", [NEXT_FIELD]);
addFields(KINDS.investors, "Relationship", [TEAM_FIELD], "next_contact");
addFields(KINDS.advisors, "Agreement", [TEAM_FIELD, NEXT_FIELD]);
const EXTRA_COLUMNS = { merchants: ["integrations", "team", "next_steps"], investors: ["team"], advisors: ["team", "next_steps"] };

// What the browser gets. If the app patches below ever fail to apply, the new field types are hidden
// so the CRM keeps working as before.
const RICH_TYPES = new Set(["contacts", "team", "requests", "intlist", "usage", "url", "tags", "links", "people", "datetime", "suggest", "files", "attendees", "checklist", "callnotes", "approval"]);
function clientKinds() {
  const out = {};
  for (const [k, v] of Object.entries(KINDS)) {
    if (k === "advisors" && !ADVISORS_ON) continue;
    if (k === "integrations" && !INTEGRATIONS_ON) continue;
    if (!INTEGRATIONS_ON && !["merchants", "investors", "advisors"].includes(k)) continue;
    if (INTEGRATIONS_ON) { out[k] = v; continue; }
    const sections = v.sections.map(([t, fs]) => [t, fs.filter(f => !RICH_TYPES.has(f.t))]).filter(([, fs]) => fs.length);
    out[k] = { ...v, sections, fields: sections.flatMap(x => x[1]).filter(f => !f.virtual) };
  }
  return out;
}

// Normalizes the JSON multi-value fields. Self-contained: the browser app gets this exact function too,
// so both sides store byte-identical values (that's what keeps "unsaved changes" accurate).
function normMulti(t, v) {
  let a = v;
  if (typeof a === "string") {
    const s = a.trim();
    if (!s) return "";
    try { a = JSON.parse(s); } catch { a = s.split(/[;\n]/); }
  }
  if (!Array.isArray(a)) return "";
  const str = (x, n) => String(x == null ? "" : x).trim().slice(0, n || 300);
  const obj = (x) => (x && typeof x === "object" ? x : { name: x });
  let out;
  if (t === "team" || t === "tags") {
    out = [...new Set(a.map(x => str(x && typeof x === "object" ? x.name : x, t === "tags" ? 120 : 80)).filter(Boolean))]
      .sort((x, y) => x.localeCompare(y));
  } else if (t === "contacts") {
    out = a.map(obj).map(c => ({ name: str(c.name), title: str(c.title), phone: str(c.phone, 60), email: str(c.email) }))
      .filter(c => c.name || c.title || c.phone || c.email);
  } else if (t === "requests") {
    const seen = new Set();
    out = a.map(obj).map(c => {
      const n = c.id === null || c.id === undefined || c.id === "" ? NaN : Number(c.id);
      return { id: Number.isFinite(n) ? n : null, name: str(c.name) };
    }).filter(c => {
      const key = c.name.toLowerCase();
      if (!key || seen.has(key)) return false;
      seen.add(key); return true;
    });
  } else if (t === "links") {
    const seen = new Set();
    out = a.filter(x => x && typeof x === "object").map(c => {
      const n = c.id === null || c.id === undefined || c.id === "" ? NaN : Number(c.id);
      return { k: str(c.k, 40), id: Number.isFinite(n) ? n : null, name: str(c.name) };
    }).filter(c => {
      const key = c.k + ":" + (c.id === null ? c.name.toLowerCase() : c.id);
      if (!c.name || seen.has(key)) return false;
      seen.add(key); return true;
    });
  } else if (t === "callnotes") {
    const names = (x) => [...new Set((Array.isArray(x) ? x : []).map(n => str(n, 120)).filter(Boolean))];
    out = a.map(obj).map((c, i) => ({
      id: str(c.id, 40) || ("n" + Date.now().toString(36) + i),
      date: /^\d{4}-\d{2}-\d{2}$/.test(String(c.date || "")) ? String(c.date) : "",
      theirs: names(c.theirs), ours: names(c.ours), notes: str(c.notes, 50000),
      files: (Array.isArray(c.files) ? c.files : []).filter(x => x && Number.isFinite(Number(x.id))).map(x => ({ id: Number(x.id), name: str(x.name, 200), size: Number(x.size) || 0, type: str(x.type, 100) })),
      by: str(c.by, 80), at: str(c.at, 40),
    })).filter(c => c.notes || c.files.length || c.theirs.length || c.date)
      .sort((x, y) => (y.date || "").localeCompare(x.date || "") || (y.at || "").localeCompare(x.at || ""));
  } else if (t === "checklist") {
    out = a.map(obj).map(c => ({ text: str(c.text != null ? c.text : c.name, 300), done: c.done === true || c.done === "true" || c.done === 1 }))
      .filter(c => c.text);
  } else if (t === "files") {
    const seen = new Set();
    out = a.filter(x => x && typeof x === "object" && Number.isFinite(Number(x.id)) && x.id !== null && x.id !== "")
      .map(x => ({ id: Number(x.id), name: str(x.name, 200), size: Number(x.size) || 0, type: str(x.type, 100) }))
      .filter(x => !seen.has(x.id) && seen.add(x.id));
  } else if (t === "people") {
    out = a.map(obj).map(c => ({ name: str(c.name), title: str(c.title), background: str(c.background, 3000) }))
      .filter(c => c.name || c.title || c.background);
  } else if (t === "intlist") {
    out = a.map(obj).map(c => ({ name: str(c.name), use: str(c.use, 80), note: str(c.note) }))
      .filter(c => c.name || c.use || c.note);
  } else return "";
  return out.length ? JSON.stringify(out) : "";
}

// Plain-English version of a multi-value field (activity log, CSV export, search). Self-contained.
function describeMulti(t, v) {
  let a;
  try { a = typeof v === "string" ? JSON.parse(v || "[]") : v; } catch { return String(v || ""); }
  if (!Array.isArray(a) || !a.length) return "";
  const j = (xs, sep) => xs.filter(Boolean).join(sep);
  if (t === "team" || t === "tags") return a.join(", ");
  if (t === "callnotes") return a.length ? `${a.length} dated call note${a.length === 1 ? "" : "s"}${a[0] && a[0].date ? ` (latest ${a[0].date})` : ""}` : "";
  if (t === "checklist") return a.map(c => (c.done ? "☑ " : "☐ ") + c.text).join("; ");
  if (t === "links" || t === "files") return a.map(c => c && c.name).filter(Boolean).join(", ");
  if (t === "people") return a.map(c => j([c.name || "(no name)", c.title && "(" + c.title + ")", c.background && "— " + c.background], " ")).join("; ");
  if (t === "requests") return a.map(c => c && c.name).filter(Boolean).join(", ");
  if (t === "contacts") return a.map(c => j([c.name || "(no name)", c.title && "(" + c.title + ")", c.phone, c.email], " ")).join("; ");
  if (t === "intlist") return a.map(c => j([c.name || "(unnamed)", c.use && "(" + c.use + ")", c.note && "— " + c.note], " ")).join("; ");
  return "";
}
const showF = (f, v) => show(f && MULTI_TYPES.has(f.t) ? describeMulti(f.t, v) : v);

let integrationTablesReady = false;
async function ensureIntegrationTables(env) {
  if (integrationTablesReady) return;
  await ensureAdvisorTables(env);
  // Every tab's table, its activity log, and every field's column; missing pieces are added, nothing is removed.
  const tables = new Map();
  for (const k of Object.values(KINDS)) {
    if (!tables.has(k.table)) tables.set(k.table, { act: k.act, fk: k.fk, cols: new Map() });
    const t = tables.get(k.table);
    for (const fd of k.fields) t.cols.set(fd.k, fd.t === "money" || fd.t === "number" ? "REAL" : "TEXT");
    for (const c of k.extraCols || []) t.cols.set(c, "TEXT");
  }
  const stmts = [];
  for (const [table, t] of tables) {
    stmts.push(env.DB.prepare(`CREATE TABLE IF NOT EXISTS ${table} (id INTEGER PRIMARY KEY AUTOINCREMENT, added_by TEXT, created_at TEXT, updated_by TEXT, updated_at TEXT)`));
    stmts.push(env.DB.prepare(`CREATE TABLE IF NOT EXISTS ${t.act} (id INTEGER PRIMARY KEY AUTOINCREMENT, ${t.fk} INTEGER, "by" TEXT, at TEXT, text TEXT)`));
  }
  await env.DB.batch(stmts);
  for (const [table, t] of tables) {
    const { results } = await env.DB.prepare(`PRAGMA table_info(${table})`).all();
    const have = new Set(results.map(x => x.name));
    for (const [c, type] of t.cols) {
      if (have.has(c)) continue;
      try { await env.DB.prepare(`ALTER TABLE ${table} ADD COLUMN ${c} ${type}`).run(); } catch {}
    }
  }
  integrationTablesReady = true;
}

/* ---------- Slack: brief each team member when they're put on a case ----------
 * Secret SLACK_BOT_TOKEN (xoxb-…) from a Slack app with bot scopes chat:write, users:read, users:read.email.
 * Team members are found on Slack by their work email (firstname@chargesecured.com). If someone's Slack email
 * is different, add an optional variable SLACK_USER_IDS, e.g. {"Max":"U0123ABC"}.
 * Slack problems never block a save: the result is reported back to the screen and in the Activity log. */
const parseTeam = (v) => { try { const a = JSON.parse(v || "[]"); return Array.isArray(a) ? a.map(String) : []; } catch { return []; } };
const SLACK_ERRORS = {
  invalid_auth: "the Slack token isn't valid (check the SLACK_BOT_TOKEN secret)",
  not_authed: "the Slack token is missing",
  token_revoked: "the Slack token was revoked; reinstall the Slack app and update SLACK_BOT_TOKEN",
  missing_scope: "the Slack app needs the chat:write, users:read and users:read.email permissions",
  account_inactive: "the Slack app was deactivated",
  ratelimited: "Slack is rate-limiting; try again in a minute",
  not_in_channel: "the ChargeSecured CRM app isn't in that Slack channel yet (in the channel, type /invite @ChargeSecured CRM)",
  channel_not_found: "Slack can't find that channel (create #issue-reporting, or set SLACK_ISSUES_CHANNEL)",
  is_archived: "that Slack channel is archived",
};
async function slackApi(env, method, params, get) {
  const u = new URL("https://slack.com/api/" + method);
  const init = { method: get ? "GET" : "POST", headers: { authorization: `Bearer ${env.SLACK_BOT_TOKEN}` } };
  if (get) for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  else { init.headers["content-type"] = "application/json; charset=utf-8"; init.body = JSON.stringify(params); }
  const r = await fetch(u, init);
  const data = await r.json().catch(() => ({ ok: false, error: `HTTP ${r.status}` }));
  if (!data.ok) throw new Error(SLACK_ERRORS[data.error] || `Slack said "${data.error}"`);
  return data;
}
const slackIds = new Map();
async function slackUserId(env, name) {
  if (slackIds.has(name)) return slackIds.get(name);
  let map = {}; try { map = JSON.parse(env.SLACK_USER_IDS || "{}"); } catch {}
  const person = TEAM.find(t => t.name === name);
  let id = map[name] || (person && person.slack_id);
  if (!id) {
    const email = (person && person.email) || `${name.toLowerCase().replace(/\s+/g, "")}@${(env.ALLOWED_DOMAIN || "chargesecured.com").toLowerCase()}`;
    try { id = (await slackApi(env, "users.lookupByEmail", { email }, true)).user.id; }
    catch (e) { throw new Error(/users_not_found/.test(e.message) ? `no Slack account uses ${email}` : e.message); }
  }
  slackIds.set(name, id);
  return id;
}
const mrk = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const clip = (s, n) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);
function slackVal(f, v) {
  if (v === null || v === undefined || v === "") return "";
  if (f.t === "contacts") {
    let a = []; try { a = JSON.parse(v); } catch {}
    return Array.isArray(a) ? a.map(c => "• " + [c.name, c.title, c.phone, c.email].filter(Boolean).join(" · ")).join("\n") : "";
  }
  if (f.t === "people") {
    let a = []; try { a = JSON.parse(v); } catch {}
    return Array.isArray(a) ? a.map(c => "• " + [c.name, c.title].filter(Boolean).join(", ") + (c.background ? "\n   " + c.background : "")).join("\n") : "";
  }
  if (MULTI_TYPES.has(f.t)) return describeMulti(f.t, v);
  if (f.t === "datetime" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(String(v))) {
    const [d, tm] = String(v).split("T"); const [h, m] = tm.split(":").map(Number);
    return `${slackVal({ t: "date" }, d)}, ${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
  }
  if (f.t === "money" && Number.isFinite(Number(v))) return "$" + Number(v).toLocaleString("en-US", { maximumFractionDigits: 0 });
  if (f.t === "number" && Number.isFinite(Number(v))) return Number(v).toLocaleString("en-US");
  if (f.t === "date" && /^\d{4}-\d{2}-\d{2}$/.test(String(v)))
    return new Date(v + "T12:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
  return String(v);
}
function slackBrief({ kind, kindKey, row, me, origin, notes, usedBy, header }) {
  const title = String(row[kind.title] || "Untitled");
  const team = parseTeam(row.team);
  const owner = kind.ownerKey ? row[kind.ownerKey] || "" : row.rep || row.owner || "";
  const what = kind.what || kind.singular;
  const stage = row[kind.stageKey || "status"];
  const due = row.next_followup || row.next_contact;
  const next = [row.next_steps && String(row.next_steps).trim(), due && `Next follow-up: ${slackVal({ t: "date" }, due)}`].filter(Boolean).join("\n");
  const blocks = [
    { type: "header", text: { type: "plain_text", text: clip(`${header || kind.slackHeader || "You're on the case"}: ${title}`, 150), emoji: true } },
    { type: "context", elements: [{ type: "mrkdwn", text: clip(mrk([`${kind.label} · ${what}`, `assigned by ${me.n}`, owner && `${(kind.ownerLabel || "owner").toLowerCase()} ${owner}`, stage && `${(kind.stageLabel || "status").toLowerCase()} ${stage}`].filter(Boolean).join("  ·  ")), 2900) }] },
    { type: "section", text: { type: "mrkdwn", text: clip(`*Next steps*\n${next ? mrk(next) : "_None recorded yet. Add them in the CRM._"}`, 2900) } },
    { type: "section", text: { type: "mrkdwn", text: clip(`*Team on this case:* ${mrk(team.join(", ") || "—")}`, 2900) } },
    { type: "divider" },
  ];
  const skip = new Set([kind.title, "team", "next_steps", "notes"]);
  for (const [secTitle, fields] of kind.sections) {
    const lines = [];
    for (const f of fields) {
      if (f.virtual || skip.has(f.k)) continue;
      const v = slackVal(f, row[f.k]);
      if (!v) continue;
      const label = mrk(f.l.replace(/ \(.*\)$/, ""));
      lines.push(f.t === "contacts" || f.t === "people" || f.t === "textarea" ? `*${label}:*\n${mrk(clip(v, 900))}` : `*${label}:* ${mrk(clip(v, 500))}`);
    }
    if (secTitle === "Client demand" && usedBy && usedBy.length) lines.push(`*Clients already using it:* ${mrk(clip(usedBy.join(", "), 900))}`);
    if (lines.length) blocks.push({ type: "section", text: { type: "mrkdwn", text: clip(`*${mrk(secTitle)}*\n${lines.join("\n")}`, 2900) } });
  }
  if (row.notes) blocks.push({ type: "section", text: { type: "mrkdwn", text: clip(`*Notes*\n${mrk(String(row.notes))}`, 2900) } });
  if (notes && notes.length) blocks.push({ type: "section", text: { type: "mrkdwn", text: clip("*Latest activity notes*\n" + notes.map(n => `• ${mrk(n.by || "")}: ${mrk(clip(String(n.text).replace(/^Note: /, ""), 400))}`).join("\n"), 2900) } });
  blocks.push({ type: "actions", elements: [{ type: "button", style: "primary", text: { type: "plain_text", text: "Open in CRM" }, url: `${origin}/#${kindKey}/${row.id}` }] });
  return { text: `${header || kind.slackHeader || "You're on the case"}: ${title} (${kind.label}), from ${me.n}`, blocks: blocks.slice(0, 48), unfurl_links: false };
}
function casePeople(kind, r) {
  const out = new Set();
  if (!r) return out;
  for (const k of kind.notify || ["team"]) {
    if (k === "team") parseTeam(r.team).forEach(n => out.add(n));
    else if (r[k]) out.add(String(r[k]));
  }
  return out;
}
async function notifyTeam(env, url, kind, kindKey, row, current, me) {
  try {
    if (!(kind.notify || ["team"]).some(k => kind.fields.some(f => f.k === k))) return null;
    const prev = casePeople(kind, current);
    const added = [...casePeople(kind, row)].filter(n => !prev.has(n) && n !== me.n && n !== "AI Agent" && TEAM_NAMES.includes(n));
    if (!added.length) return null;
    const asg = await recordAssignments(env, kindKey, row, added, me).catch(() => ({}));
    if (!env.SLACK_BOT_TOKEN) return { skipped: added, reason: "Slack isn't connected yet (add the SLACK_BOT_TOKEN secret to the Worker)" };
    const { results: notes } = await env.DB.prepare(`SELECT "by" AS by, text FROM ${kind.act} WHERE ${kind.fk} = ? AND text LIKE 'Note: %' ORDER BY id DESC LIMIT 3`).bind(row.id).all();
    let usedBy = [];
    if (kindKey === "integrations" && row.name) {
      const key = (s) => String(s || "").toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "");
      const { results } = await env.DB.prepare("SELECT merchant, integrations FROM merchants WHERE integrations IS NOT NULL AND integrations != ''").all();
      usedBy = results.filter(m => (() => { try { return JSON.parse(m.integrations).some(x => key(x.name) === key(row.name)); } catch { return false; } })()).map(m => m.merchant);
    }
    const msg = slackBrief({ kind, kindKey, row, me, origin: url.origin, notes, usedBy });
    const sent = [], failed = [];
    for (const name of added) {
      const own = asg[name] ? { ...msg, blocks: [...msg.blocks.filter(b => b.type !== "actions"), ...assignButtons(kindKey, asg[name], me.n), ...msg.blocks.filter(b => b.type === "actions")] } : msg;
      try { await slackApi(env, "chat.postMessage", { channel: await slackUserId(env, name), ...own }); sent.push(name); }
      catch (e) { failed.push(`${name}: ${e.message}`); }
    }
    const now = new Date().toISOString(), log = [];
    if (sent.length) log.push(`Slack brief sent to ${sent.join(", ")}`);
    if (failed.length) log.push(`Slack brief not sent: ${failed.join("; ")}`);
    if (log.length) await env.DB.batch(log.map(t => env.DB.prepare(`INSERT INTO ${kind.act} (${kind.fk}, "by", at, text) VALUES (?, ?, ?, ?)`).bind(row.id, me.n, now, t)));
    return { sent, failed };
  } catch (e) {
    return { failed: [String((e && e.message) || e)] };
  }
}

// Teach the browser app about the Integrations tab and the merchant integrations list.
// Same safety net as the Advisors tab: if any step doesn't match, the app is served unchanged.
const INT_PATCHES = [
 [
  "@media (max-width:900px){\n  .app{grid-template-columns:1fr}",
  "/* ---------- Integrations ---------- */\n.mw{display:flex;flex-direction:column;gap:10px}\n.mw-list{display:flex;flex-direction:column;gap:10px}\n.mw-list:empty{display:none}\n.mw-card{border:1px solid var(--line);border-radius:8px;padding:12px;background:var(--sunk)}\n.mw-card-h{display:flex;align-items:center;justify-content:space-between;font-size:12.5px;color:var(--muted);margin-bottom:10px;font-weight:500}\n.mw-card-h b{font-weight:600;color:var(--text)}\n.mw-g2{display:grid;grid-template-columns:1fr 1fr;gap:10px 12px}\n.mw-f{display:flex;flex-direction:column;gap:4px;min-width:0}\n.mw-l{font-size:12px;color:var(--muted);font-weight:500}\n.mw-g3{display:grid;grid-template-columns:1.2fr 1fr 1.2fr 30px;gap:8px;align-items:center}\n.mw-head{font-size:12px;color:var(--muted);font-weight:500}\n.mw-x{border:0;background:none;color:var(--muted);font-size:12.5px;padding:4px 6px;border-radius:4px}\n.mw-x:hover{color:var(--red);background:var(--red-soft)}\n.mw-add{align-self:flex-start}\n.mw-addrow{display:flex;gap:8px}\n.mw-addrow .input{flex:1;min-width:0}\n.chips{display:flex;flex-wrap:wrap;gap:6px}\n.chip{display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 10px 0 4px;border-radius:15px;border:1px solid var(--line-2);background:var(--surface);font-size:13px;color:var(--muted)}\n.chip .av{width:22px;height:22px;font-size:9.5px;opacity:.4}\n.chip[aria-pressed=\"true\"]{border-color:var(--blue);background:var(--blue-soft);color:var(--text)}\n.chip[aria-pressed=\"true\"] .av{opacity:1}\n.chip.on{padding:0 4px 0 12px;color:var(--text);background:var(--sunk);border-color:var(--line)}\n.chip.ro{padding:0 12px}\n.chip small{color:var(--muted);font-size:12px}\n.chip .mw-x{font-size:15px;line-height:1;padding:2px 7px}\n.mw-empty{font-size:13px;color:var(--muted);padding:2px 0}\n.avs{display:inline-flex}\n.avs .av{box-shadow:0 0 0 2px var(--surface)}\n.avs .av+.av{margin-left:-6px}\na.btn{text-decoration:none;color:var(--text)}\n.urg{display:inline-flex;align-items:center;font-size:12px;font-weight:600;padding:2px 8px;border-radius:4px;background:var(--sunk);color:var(--muted);border:1px solid var(--line)}\n.urg[data-u=\"Critical\"]{background:var(--red);color:#fff;border-color:transparent}\n.urg[data-u=\"High\"]{background:var(--red-soft);color:var(--red);border-color:transparent}\n.urg[data-u=\"Medium\"]{background:var(--amber-soft);color:var(--amber);border-color:transparent}\n.urg[data-u=\"Low\"]{background:var(--green-soft);color:var(--green);border-color:transparent}\n.pickup{display:inline-flex;align-items:center;font-size:12px;font-weight:500;padding:1px 8px;border-radius:4px;border:1px dashed var(--blue);color:var(--blue);white-space:nowrap}\n.warn{color:var(--red);font-weight:500}\n.flags{display:inline-flex;gap:8px;font-size:12px;color:var(--muted)}\n.flags .warn{font-weight:600}\n.facts .acts{margin-left:auto;display:inline-flex;gap:6px;flex-wrap:wrap}\n.btn.sm{height:28px;padding:0 10px;font-size:12.5px}\n.chip.link{padding:0 4px 0 2px}\n.chip-open{border:0;background:none;color:var(--blue);font-size:13px;padding:3px 8px;border-radius:12px}\n.chip-open:hover{text-decoration:underline}\n.chip.tag{padding:0 12px}\n.chip.free small,.chip.busy small{font-size:11px;margin-left:2px}\n.chip.free small{color:var(--green)}\n.chip.busy{border-style:dashed}\n.chip.busy small{color:var(--red)}\n.chip.busy[aria-pressed=\"true\"]{border-color:var(--red);background:var(--red-soft)}\n.avail-h{font-size:12.5px;color:var(--muted)}\n.avail-h b{color:var(--text);font-weight:600}\n.avail-warn{font-size:12.5px;color:var(--red);background:var(--red-soft);border-radius:6px;padding:8px 10px}\n.sch{padding:8px 28px 32px;display:flex;flex-direction:column;gap:18px}\n.sch-day h3{font-size:13px;font-weight:600;margin:0 0 6px;display:flex;gap:8px;align-items:center;position:sticky;top:0;background:var(--paper);padding:8px 0;z-index:1}\n.sch-day h3 span{font-size:12px;color:var(--muted);font-weight:400}\n.sch-day.now h3{color:var(--blue)}\n.sch-row{all:unset;box-sizing:border-box;cursor:pointer;display:grid;grid-template-columns:92px 1fr auto;gap:14px;align-items:center;width:100%;padding:10px 14px;background:var(--surface);border:1px solid var(--line);border-radius:8px;margin-bottom:6px}\n.sch-row:hover{border-color:var(--line-2);box-shadow:var(--shadow)}\n.sch-row:focus-visible{outline:2px solid var(--blue)}\n.sch-row.off{opacity:.55}\n.sch-row.off .name{text-decoration:line-through}\n.sch-time{font-size:14px;font-weight:600;white-space:nowrap}\n.sch-time small{display:block;font-size:11.5px;font-weight:400;color:var(--muted)}\n.sch-main{min-width:0}\n.sch-main .name{font-size:14px}\n.sch-flag{display:block;font-size:12px;margin-top:2px}\n.sch-side{display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:flex-end}\n@media (max-width:900px){.sch{padding:8px 16px 28px}.sch-row{grid-template-columns:76px 1fr;gap:10px}.sch-side{grid-column:1 / -1;justify-content:flex-start}}\n/* ---------- V6 ---------- */\n.modal{position:fixed;inset:0;z-index:50;background:rgba(10,18,30,.42);display:flex;align-items:flex-start;justify-content:center;padding:6vh 16px;overflow-y:auto}\n.modal-box{width:min(620px,100%);background:var(--surface);border-radius:12px;box-shadow:0 24px 60px rgba(10,18,30,.35);padding:22px 24px 18px;display:flex;flex-direction:column;gap:12px}\n.modal-box h2{margin:0;font-size:19px;font-weight:600;letter-spacing:-.01em}\n.m-sub{margin:-6px 0 2px;color:var(--muted);font-size:13px}\n.m-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px 12px}\n.modal-box label{display:flex;flex-direction:column;gap:5px;font-size:12.5px;color:var(--muted);font-weight:500}\n.modal-box label.m-check{flex-direction:row;align-items:center;gap:8px;color:var(--text);font-weight:400;font-size:13.5px}\n.modal-box label.m-check small{color:var(--muted)}\n.m-w2{grid-column:1 / -1}\n.m-l{font-size:12.5px;color:var(--muted);font-weight:500}\n.m-to,.m-files{display:flex;flex-direction:column;gap:6px}\n.m-recips{display:flex;flex-direction:column;gap:4px}\n.m-foot{display:flex;justify-content:flex-end;gap:8px;margin-top:4px}\n.slots-h{display:flex;justify-content:space-between;font-size:12.5px;color:var(--muted);font-weight:500}\n.slots-key{display:flex;gap:10px;align-items:center}\n.slots-key i{width:10px;height:10px;border-radius:3px;display:inline-block;margin:0 3px 0 6px}\n.k-free{background:var(--green-soft);border:1px solid var(--green)}\n.k-busy{background:var(--sunk);border:1px dashed var(--red)}\n.slots{display:grid;grid-template-columns:repeat(auto-fill,minmax(84px,1fr));gap:6px;max-height:240px;overflow-y:auto}\n.slot{border:1px solid var(--green);background:var(--green-soft);color:var(--text);border-radius:6px;padding:7px 4px;font-size:13px;font-weight:500;display:flex;flex-direction:column;align-items:center}\n.slot small{font-size:10.5px;color:var(--red);font-weight:400}\n.slot.busy{background:var(--sunk);border-style:dashed;border-color:var(--line-2);color:var(--muted)}\n.slot.on{background:var(--blue);border-color:var(--blue);color:#fff}\n.slot.on small{color:#fff}\n.inb{display:grid;grid-template-columns:1fr auto;gap:6px 10px;align-items:center;padding:8px;border-radius:6px}\n.inb:hover{background:var(--sunk)}\n.inb-t{all:unset;cursor:pointer;min-width:0;font-size:13.5px}\n.inb-t b{font-weight:500;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.inb-t small{display:block;font-size:12px;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.inb-a{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}\n.inb-f{grid-column:1 / -1;display:flex;gap:6px}\n.inb-f .input{height:32px;flex:1;min-width:0}\n.okc{color:var(--green);font-weight:500}\n.resp{display:inline-flex;gap:6px;flex-wrap:wrap}\n.resp-i{position:relative;display:inline-flex}\n.resp-i b{position:absolute;right:-4px;bottom:-4px;width:14px;height:14px;border-radius:50%;font-size:9px;line-height:14px;text-align:center;color:#fff;box-shadow:0 0 0 2px var(--surface)}\n.resp-i.ok b{background:var(--green)}\n.resp-i.wait b{background:var(--faint)}\n.resp-i.no b{background:var(--red)}\n.resp-i.wait .av{opacity:.55}\n.sch-rsvp{grid-column:2 / -1;font-size:12px;margin-top:-4px}\n.chip.going{border-color:var(--green);background:var(--green-soft)}\n.cn-bar{display:flex;align-items:center;gap:10px}\n.cn-list{gap:12px}\n.cn-card{border:1px solid var(--line);border-radius:10px;padding:12px 14px;background:var(--sunk);display:flex;flex-direction:column;gap:10px}\n.cn-head{display:flex;align-items:flex-end;gap:12px;flex-wrap:wrap}\n.cn-date{display:flex;flex-direction:column;gap:4px}\n.cn-date .input{width:170px;height:34px}\n.cn-by{font-size:12px;color:var(--muted);margin-left:auto;padding-bottom:8px}\n.cn-head .mw-x{padding-bottom:8px}\n.cn-who{display:flex;flex-direction:column;gap:6px}\n.cn-addname .input{height:32px}\n.cn-notes{display:flex;flex-direction:column;gap:4px}\n.cn-filesrow{display:flex;gap:8px;align-items:center;flex-wrap:wrap}\n.req{color:var(--red);font-weight:600}\n.loc-card .ov-s{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.loc-h{display:flex;align-items:center;gap:12px;flex-wrap:wrap}\n.loc-h .seg{margin-left:auto}\n.loc-h .seg button{height:28px;font-size:12.5px}\n.loc-sum{display:flex;gap:16px;flex-wrap:wrap;font-size:13px;color:var(--muted)}\n.loc-sum b{font-size:18px;color:var(--text);font-weight:600;margin-right:4px}\n.loc-tabs{margin:0;padding:0}\n.loc-body{max-height:52vh;overflow-y:auto}\n.loc-row{cursor:pointer}\n.loc-row:hover td{background:var(--sunk)}\n.loc-tip{margin:0}\n.place-chip{height:30px;cursor:pointer}\n.exp-what{padding:10px 12px;border:1px solid var(--line);border-radius:8px;background:var(--sunk);font-size:13.5px}\n.exp-panel{border-color:var(--amber)}\n.chip-open.locked{color:var(--muted);cursor:not-allowed}\n.appr-wait{display:inline-flex;align-items:center;font-size:12px;font-weight:600;padding:2px 8px;border-radius:12px;background:var(--amber-soft);color:var(--amber)}\n.sub-badge{display:inline-flex;align-items:center;font-size:12px;font-weight:600;padding:2px 8px;border-radius:12px;background:var(--blue-soft);color:var(--blue)}\n.inv-badge{display:inline-flex;align-items:center;font-size:12px;font-weight:600;padding:2px 8px;border-radius:12px;background:var(--amber-soft);color:var(--amber)}\n.chip.going small{color:var(--green);font-weight:600}\n.rep-panel h2{flex-wrap:wrap}\n.rep-tools{margin-left:auto;display:flex;gap:8px;align-items:center}\n.rep-tools .seg button{height:28px;font-size:12.5px}\n.rep-wrap{overflow-x:auto;padding:0 8px 6px}\n.rep{width:100%;border-collapse:collapse;font-size:13px}\n.rep th{text-align:left;font-weight:500;color:var(--muted);font-size:12px;padding:6px 8px;border-bottom:1px solid var(--line);white-space:nowrap}\n.rep td{padding:8px;border-bottom:1px solid var(--line);vertical-align:middle;white-space:nowrap}\n.rep tr:last-child td{border-bottom:0}\n.rep td small{color:var(--muted)}\n.rep th.num,.rep td.num{text-align:right;padding-right:18px}\n.modal.stacked{background:rgba(10,18,30,.25);z-index:51}\n.mw-uprow{display:flex;gap:8px;align-items:center;flex-wrap:wrap}\n.lib-list{display:flex;flex-direction:column;gap:6px;max-height:50vh;overflow-y:auto}\n.modal-box label.lib-item{flex-direction:row;align-items:flex-start;gap:10px;padding:10px 12px;border:1px solid var(--line);border-radius:8px;color:var(--text);font-weight:400;cursor:pointer}\n.modal-box label.lib-item.on{border-color:var(--blue);background:var(--blue-soft)}\n.lib-item input{margin-top:3px}\n.lib-main{display:flex;flex-direction:column;gap:2px;min-width:0}\n.lib-main b{font-weight:500;font-size:14px}\n.lib-main small{font-size:12px;color:var(--muted);overflow:hidden;text-overflow:ellipsis}\n.m-lib{align-self:flex-start;margin-top:2px}\n.ck-prog{height:6px;border-radius:3px;background:var(--sunk);overflow:hidden}\n.ck-prog span{display:block;height:100%;background:var(--green)}\n.ck-row{display:grid;grid-template-columns:20px 1fr 30px;gap:8px;align-items:center}\n.ck-row input[type=checkbox]{width:18px;height:18px;accent-color:var(--green)}\n.pts{display:inline-flex;align-items:center;justify-content:center;min-width:20px;height:18px;padding:0 5px;border-radius:9px;background:var(--sunk);border:1px solid var(--line);font-size:11px;font-weight:600;color:var(--muted)}\n.cl{padding:12px 28px 32px;display:flex;flex-direction:column;gap:18px;max-width:980px}\n.cl-wk h3{font-size:13px;font-weight:600;margin:0 0 6px;display:flex;gap:10px;align-items:baseline}\n.cl-wk h3 span{font-size:12px;color:var(--muted);font-weight:400}\n.cl-item{all:unset;box-sizing:border-box;cursor:pointer;display:grid;grid-template-columns:118px 1fr auto;gap:14px;align-items:center;width:100%;padding:10px 14px;background:var(--surface);border:1px solid var(--line);border-radius:8px;margin-bottom:6px}\n.cl-item:hover{border-color:var(--line-2);box-shadow:var(--shadow)}\n.cl-tag{font-size:12px;font-weight:600;padding:3px 8px;border-radius:12px;background:var(--sunk);justify-self:start}\n.cl-tag[data-t=\"Fixed\"]{background:var(--amber-soft);color:var(--amber)}\n.cl-tag[data-t=\"New\"]{background:var(--blue-soft);color:var(--blue)}\n.cl-tag[data-t=\"Launched\"]{background:var(--green-soft);color:var(--green)}\n.cl-main{min-width:0}\n.cl-main b{font-weight:500;font-size:14px;display:block}\n.cl-main small,.cl-side small{display:block;font-size:12px;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.cl-side{text-align:right;font-size:12.5px;white-space:nowrap}\n@media (max-width:900px){.cl{padding:10px 12px}.cl-item{grid-template-columns:1fr;gap:6px}.cl-side{text-align:left}}\n.rep-bar{display:inline-block;width:70px;height:6px;border-radius:3px;background:var(--sunk);margin-right:8px;vertical-align:middle;overflow:hidden}\n.rep-bar i{display:block;height:100%;background:var(--blue)}\n.rep-calls{display:inline-flex;gap:4px;flex-wrap:wrap;white-space:normal}\n.rep-call{border:1px solid var(--line);background:var(--sunk);border-radius:4px;font-size:12px;padding:1px 6px;max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.rep-call:hover{border-color:var(--blue)}\n.ov-install{background:var(--blue-soft);border:1px solid var(--blue);border-radius:10px;padding:10px 38px 10px 12px;font-size:13.5px;line-height:1.6;position:relative}\n.ov-install .mw-x{position:absolute;top:6px;right:6px}\n.ios-share{display:inline-block;border:1px solid var(--line-2);border-radius:4px;padding:0 6px;font-size:12px;background:var(--surface)}\n.chip.file{padding:0 4px 0 2px}\n.mw-up{align-self:flex-start;cursor:pointer}\n.mw-hint{font-size:12px}\n.wk{padding:12px 28px 28px}\n.wk-bar{display:flex;align-items:center;gap:8px;margin-bottom:10px;flex-wrap:wrap}\n.wk-bar b{margin-left:6px;font-size:14px}\n.wk-key{margin-left:auto;display:flex;gap:10px;flex-wrap:wrap;font-size:12px;color:var(--muted)}\n.wk-key i{width:8px;height:8px;border-radius:50%;display:inline-block;margin-right:4px}\n.wk-grid{display:grid;grid-template-columns:52px repeat(7,minmax(110px,1fr));border:1px solid var(--line);border-radius:10px;overflow:auto;background:var(--surface);max-height:calc(100vh - 300px)}\n.wk-dh{height:34px;position:sticky;top:0;z-index:3;background:var(--sunk);border-bottom:1px solid var(--line);font-size:12.5px;font-weight:600;display:flex;align-items:center;justify-content:center}\n.wk-day.now .wk-dh{color:var(--blue)}\n.wk-hr{font-size:11px;color:var(--faint);text-align:right;padding-right:6px;transform:translateY(-6px)}\n.wk-day{border-left:1px solid var(--line);min-width:0}\n.wk-col{position:relative;height:var(--h)}\n.wk-cell{border-bottom:1px solid var(--line)}\n.wk-day.now .wk-col{background:color-mix(in srgb,var(--blue-soft) 45%,transparent)}\n.wk-ev{all:unset;box-sizing:border-box;position:absolute;cursor:pointer;border-radius:6px;padding:3px 6px;font-size:11.5px;line-height:1.25;overflow:hidden;color:var(--text);background:color-mix(in srgb,var(--c) 18%,var(--surface));border-left:3px solid var(--c)}\n.wk-ev:hover{box-shadow:var(--shadow);z-index:2}\n.wk-ev b{font-weight:600}\n.wk-ev small{display:block;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.wk-ev.off{opacity:.45;text-decoration:line-through}\n.wk-ev.req{border-left-style:dashed}\n.tabbar{display:none}\n.mlist{padding:10px 12px 18px;display:flex;flex-direction:column;gap:8px}\n.mcard{background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:12px 14px;cursor:pointer;display:flex;flex-direction:column;gap:8px}\n.mcard.sel{border-color:var(--blue)}\n.mc-main .name{font-size:15px}\n.mc-meta{display:grid;grid-template-columns:1fr 1fr;gap:6px 12px;font-size:13px}\n.mc-f{min-width:0;overflow:hidden;text-overflow:ellipsis}\n.mc-f small{display:block;font-size:11px;color:var(--faint)}\n@media (max-width:900px){\n  .tabbar{display:flex;position:fixed;left:0;right:0;bottom:0;z-index:25;background:var(--surface);border-top:1px solid var(--line);padding:6px 4px calc(6px + env(safe-area-inset-bottom));justify-content:space-around}\n  .tab{border:0;background:none;display:flex;flex-direction:column;align-items:center;gap:3px;font-size:10.5px;font-weight:500;color:var(--muted);padding:2px 6px;min-width:56px}\n  .tab svg{width:21px;height:21px}\n  .tab[aria-current=\"true\"]{color:var(--blue)}\n  .main{height:100vh;height:100dvh}\n  .content{padding-bottom:calc(68px + env(safe-area-inset-bottom))}\n  .head{padding-top:calc(14px + env(safe-area-inset-top))}\n  .title-row{gap:10px}\n  .title-row .menu-btn{display:none}\n  .title-row h1{font-size:23px}\n  .title-row .actions{margin-left:0;width:100%;flex-wrap:wrap}\n  .title-row .actions .btn.primary{flex:1;justify-content:center}\n  .kbd{display:none}\n  .toolbar .seg{overflow-x:auto;max-width:100%;flex-wrap:nowrap;-webkit-overflow-scrolling:touch}\n  .toolbar .seg button{white-space:nowrap}\n  .toolbar .filter{flex:1 1 30%}\n  .input,select.input,textarea.input,.filter,.search .input,.modal-box .input{font-size:16px}\n  .drawer{width:100vw;padding-top:env(safe-area-inset-top)}\n  .d-foot{padding-bottom:calc(12px + env(safe-area-inset-bottom));flex-wrap:wrap}\n  .facts .acts{margin-left:0;width:100%}\n  .toasts{bottom:calc(80px + env(safe-area-inset-bottom));width:calc(100% - 24px)}\n  .toast{width:100%}\n  .rail{padding-top:calc(20px + env(safe-area-inset-top));padding-bottom:calc(14px + env(safe-area-inset-bottom))}\n  .login-side{padding-top:calc(28px + env(safe-area-inset-top))}\n  .modal{padding:calc(12px + env(safe-area-inset-top)) 10px 20px}\n  .modal-box{padding:18px 16px 14px}\n  .m-grid{grid-template-columns:1fr}\n  .wk{padding:10px 12px}\n  .inb{grid-template-columns:1fr}\n  .inb-a{justify-content:flex-start}\n}\n@media (max-width:700px){\n  .kpi .v{font-size:19px}\n  .ov-grid{grid-template-columns:1fr 1fr;gap:8px}\n  .ov-card{padding:12px 12px 10px}\n  .ov-v{font-size:22px}\n  .ov-bars{height:18px;margin-top:4px}\n  .ov-s{font-size:11.5px}\n}\n.share{margin-top:12px;padding:12px;border:1px solid var(--line);border-radius:8px;background:var(--sunk);display:flex;flex-direction:column;gap:10px}\n.share-h{font-size:12.5px;font-weight:600;color:var(--text)}\n.share-f{display:flex;justify-content:flex-end;gap:8px}\n.ov{padding:20px 28px 40px;display:flex;flex-direction:column;gap:20px}\n.ov-quick{display:flex;flex-wrap:wrap;gap:8px;align-items:center}\n.ov-qh{font-size:12.5px;color:var(--muted);margin-right:4px}\n.ov-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px}\n.ov-card{all:unset;box-sizing:border-box;cursor:pointer;background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:14px 16px 12px;display:flex;flex-direction:column;gap:2px;min-width:0}\n.ov-card:hover{border-color:var(--line-2);box-shadow:var(--shadow)}\n.ov-card:focus-visible{outline:2px solid var(--blue);outline-offset:2px}\n.ov-card.alert .ov-v{color:var(--red)}\n.ov-l{font-size:12.5px;color:var(--muted);font-weight:500}\n.ov-v{font-size:28px;font-weight:500;letter-spacing:-.02em;line-height:1.15}\n.ov-s{font-size:12px;color:var(--muted);min-height:16px}\n.ov-s .up{color:var(--green)}\n.ov-s .down{color:var(--red)}\n.ov-bars{width:100%;height:28px;margin-top:8px}\n.ov-bars rect{fill:var(--line-2)}\n.ov-bars rect.now{fill:var(--blue)}\n.ov-cols{display:grid;grid-template-columns:1fr 1fr;gap:12px}\n.ov-panel{background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:14px 8px 8px}\n.ov-panel h2{font-size:14px;font-weight:600;margin:0 8px 8px;display:flex;gap:8px;align-items:center}\n.ov-panel h2 span{font-size:12px;color:var(--muted);font-weight:400}\n.ov-item{all:unset;box-sizing:border-box;cursor:pointer;display:grid;grid-template-columns:8px 1fr auto;gap:10px;align-items:center;width:100%;padding:8px;border-radius:6px}\n.ov-item:hover{background:var(--sunk)}\n.ov-item:focus-visible{outline:2px solid var(--blue)}\n.ov-dot{width:8px;height:8px;border-radius:50%;background:var(--blue)}\n.ov-dot[data-tone=\"red\"]{background:var(--red)}\n.ov-dot[data-tone=\"amber\"]{background:var(--amber)}\n.ov-t{font-size:13.5px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.ov-t small{display:block;font-size:12px;color:var(--muted);overflow:hidden;text-overflow:ellipsis}\n.ov-k{font-size:11.5px;color:var(--faint);white-space:nowrap}\n.ov-empty,.ov-more{font-size:13px;color:var(--muted);margin:6px 8px 8px}\n@media (max-width:900px){.ov{padding:16px}.ov-cols{grid-template-columns:1fr}.ov-k{display:none}}\n.grid td a{color:var(--blue);text-decoration:none}\n.grid td a:hover{text-decoration:underline}\n@media (max-width:900px){\n  .mw-g2{grid-template-columns:1fr}\n  .mw-g3{grid-template-columns:1fr 1fr 30px}\n  .mw-g3 > :nth-child(3){grid-column:1 / 3}\n  .mw-head{display:none}\n}\n@media (max-width:900px){\n  .app{grid-template-columns:1fr}"
 ],
 [
  "rows: { merchants: [], investors: [], advisors: [] }, loaded: false,",
  "rows: Object.fromEntries(Object.keys(CFG.kinds).map(k => [k, []])), loaded: false,"
 ],
 [
  "sort: { merchants: { k: \"_touched\", d: -1 }, investors: { k: \"_touched\", d: -1 }, advisors: { k: \"_touched\", d: -1 } },",
  "sort: Object.fromEntries(Object.keys(CFG.kinds).map(k => [k, k === \"issues\" ? { k: \"_urgency\", d: 1 } : k === \"support\" ? { k: \"_prio\", d: 1 } : k === \"calls\" || k === \"availability\" ? { k: \"start_at\", d: 1 } : k === \"devtasks\" ? { k: \"_devprio\", d: 1 } : k === \"updates\" ? { k: \"date\", d: -1 } : { k: \"_touched\", d: -1 }])),"
 ],
 [
  "const I = {\n  advisors:",
  "const I = {\n  integrations: `<svg width=\"16\" height=\"16\" viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><path d=\"M6 1.5v3M10 1.5v3M3.8 4.5h8.4v2.8a4.2 4.2 0 0 1-8.4 0V4.5ZM8 11.5v3\"/></svg>`,\n  advisors:"
 ],
 [
  "const fieldMap = (kind) => Object.fromEntries(CFG.kinds[kind].fields.map(f => [f.k, f]));",
  "const fieldMap = (kind) => Object.fromEntries(CFG.kinds[kind].fields.map(f => [f.k, f]));\n\n/* ---------------- Integrations helpers ---------------- */\n/*__NORM__*/\nconst MULTI = { contacts: 1, team: 1, requests: 1, intlist: 1, tags: 1, links: 1, people: 1, files: 1, checklist: 1, callnotes: 1 };\nconst FT = Object.fromEntries(Object.entries(CFG.kinds).map(([kn, kv]) => [kn, Object.fromEntries(kv.sections.flatMap(s => s[1]).map(f => [f.k, f.t]))]));\nconst parseMulti = (v) => { if (!v) return []; try { const a = JSON.parse(v); return Array.isArray(a) ? a : []; } catch { return []; } };\nconst plainVal = (k, v) => { const t = FT[S.kind] && FT[S.kind][k]; if (t === \"callnotes\" && v) return parseMulti(v).map(c => [c.date, ...(c.theirs || []), ...(c.ours || []), c.notes, ...(c.files || []).map(f => f.name)].join(\" \")).join(\" \"); return MULTI[t] && v ? describeMulti(t, v) : v; };\nconst intKey = (s) => String(s || \"\").toLowerCase().replace(/&/g, \"and\").replace(/[^a-z0-9]+/g, \"\");\nconst teamOf = (r) => parseMulti(r.team).map(String);\nconst isRequested = (r) => yes(r.requested) || parseMulti(r.requested_by).length > 0;\nconst plural = (n, w) => `${n} ${w}${n === 1 ? \"\" : \"s\"}`;\nconst safeUrl = (u) => /^https?:\\/\\//i.test(String(u || \"\").trim()) ? String(u).trim() : \"\";\nconst hostOf = (u) => { try { return new URL(safeUrl(u) || \"x:\").hostname.replace(/^www\\./, \"\") || String(u || \"\"); } catch { return String(u || \"\"); } };\nlet usageCache = null, usageAt = 0;\nfunction usageIndex() {\n  if (usageCache && Date.now() - usageAt < 400) return usageCache;\n  const idx = new Map();\n  for (const m of allClients()) for (const it of parseMulti(m.integrations)) {\n    const key = intKey(it.name); if (!key) continue;\n    if (!idx.has(key)) idx.set(key, []);\n    const list = idx.get(key);\n    if (!list.some(x => x.m === m)) list.push({ m, use: it.use || \"\" });\n  }\n  usageCache = idx; usageAt = Date.now(); return idx;\n}\nconst usersOf = (r) => usageIndex().get(intKey(r.name)) || [];\nconst teamAvs = (t) => `<span class=\"avs\" title=\"Team: ${esc(t.join(\", \"))}\">${t.map(av).join(\"\")}</span>`;\nfunction withTeam(cols) {\n  if (!FT[S.kind] || FT[S.kind].team !== \"team\" || cols.some(c => c.k === \"_team\")) return cols;\n  const at = cols.findIndex(c => c.k === \"rep\" || c.k === \"owner\");\n  const col = { k: \"_team\", l: \"Team\", r: r => { const t = teamOf(r); return t.length ? teamAvs(t) : `<span class=\"faint\">—</span>`; } };\n  const out = cols.slice(); out.splice(at >= 0 ? at + 1 : Math.min(3, out.length), 0, col); return out;\n}\nfunction slackToast(s) {\n  if (!s) return;\n  if (s.channel && s.channel.ok) toast(`Posted to ${s.channel.name} on Slack`);\n  if (s.channel && s.channel.error) toast(`Not posted to Slack: ${s.channel.error}`, true);\n  if (s.conflicts && s.conflicts.length) toast(`Not available: ${s.conflicts.map(c => `${c.person} (${c.why})`).join(\", \")}${s.conflictNotified && s.conflictNotified.length ? ` — ${s.conflictNotified.join(\" and \")} notified on Slack` : \"\"}`, true);\n  if (s.moved && s.moved.length) toast(`New time sent to ${s.moved.join(\", \")} on Slack`);\n  if (s.updates && s.updates.ok) toast(`Posted to ${s.updates.name} on Slack`);\n  if (s.updates && s.updates.error) toast(`Not posted to ${s.updates.name}: ${s.updates.error}`, true);\n  if (s.sent && s.sent.length) toast(`Slack brief sent to ${s.sent.join(\", \")}`);\n  if (s.failed && s.failed.length) toast(`Slack message not sent: ${s.failed.join(\"; \")}`, true);\n  if (s.skipped && s.skipped.length) toast(`Not sent to ${s.skipped.join(\", \")} on Slack: ${s.reason}`, true);\n}\nfunction intFacts(r) {\n  const team = teamOf(r), req = parseMulti(r.requested_by).length, used = usersOf(r).length;\n  return [stagePill(r.status),\n    r.owner ? `<span class=\"owner\">${av(r.owner)}${esc(r.owner)}</span>` : \"\",\n    team.length ? `<span class=\"avs\" title=\"${esc(team.join(\", \"))}\">${team.map(av).join(\"\")}</span>` : \"\",\n    r.industry ? `<span>${esc(r.industry)}</span>` : \"\",\n    req ? `<span>Requested by ${plural(req, \"client\")}</span>` : \"\",\n    used ? `<span>Used by ${plural(used, \"client\")}</span>` : \"\"].filter(Boolean).join(\"\");\n}\nfunction intNames() {\n  const set = new Map();\n  const add = (n) => { const k = intKey(n); if (k && !set.has(k)) set.set(k, String(n).trim()); };\n  allIntegrations().forEach(r => add(r.name));\n  allClients().forEach(m => parseMulti(m.integrations).forEach(x => add(x.name)));\n  CFG.int.known.forEach(add);\n  return [...set.values()].sort((a, b) => a.localeCompare(b));\n}\nconst mwHidden = (f, val) => `<input type=\"hidden\" id=\"f_${f.k}\" data-input=\"${f.k}\" value=\"${esc(val)}\">`;\nconst mwField = (label, sub, val, type) => `<div class=\"mw-f\"><span class=\"mw-l\">${label}</span><input class=\"input\" ${type ? `type=\"${type}\" ` : \"\"}data-sub=\"${sub}\" value=\"${esc(val || \"\")}\" aria-label=\"${label}\" autocomplete=\"off\"></div>`;\nfunction mwContact(c, i) {\n  return `<div class=\"mw-card\" data-mw-item><div class=\"mw-card-h\"><span>Contact <b data-mw-n>${i + 1}</b></span><button type=\"button\" class=\"mw-x\" data-mw-del>Remove</button></div>\n    <div class=\"mw-g2\">${mwField(\"Name\", \"name\", c.name)}${mwField(\"Title\", \"title\", c.title)}${mwField(\"Phone\", \"phone\", c.phone, \"tel\")}${mwField(\"Email\", \"email\", c.email, \"email\")}</div></div>`;\n}\nfunction intRow(c) {\n  const uses = [...CFG.int.uses]; if (c.use && !uses.includes(c.use)) uses.unshift(c.use);\n  return `<div class=\"mw-row mw-g3\" data-mw-item>\n    <input class=\"input\" data-sub=\"name\" list=\"mw-ints\" placeholder=\"e.g. Toast\" value=\"${esc(c.name || \"\")}\" aria-label=\"Integration name\" autocomplete=\"off\">\n    <select class=\"input\" data-sub=\"use\" aria-label=\"What it's for\"><option value=\"\">What it's for…</option>${uses.map(u => `<option${u === c.use ? \" selected\" : \"\"}>${esc(u)}</option>`).join(\"\")}</select>\n    <input class=\"input\" data-sub=\"note\" placeholder=\"Notes (optional)\" value=\"${esc(c.note || \"\")}\" aria-label=\"Notes\" autocomplete=\"off\">\n    <button type=\"button\" class=\"mw-x\" data-mw-del aria-label=\"Remove this integration\" title=\"Remove\">✕</button></div>`;\n}\nconst reqChip = (c) => `<span class=\"chip on\" data-mw-item data-id=\"${c.id == null ? \"\" : esc(c.id)}\" data-name=\"${esc(c.name)}\"><span>${esc(c.name)}</span><button type=\"button\" class=\"mw-x\" data-mw-del aria-label=\"Remove ${esc(c.name)}\">✕</button></span>`;\nconst MW = {\n  contacts: (f, val) => {\n    const list = parseMulti(val); if (!list.length) list.push({});\n    return `<div class=\"mw\" data-mw=\"contacts\">${mwHidden(f, val)}<div class=\"mw-list\">${list.map((c, i) => mwContact(c, i)).join(\"\")}</div><button type=\"button\" class=\"btn mw-add\" data-mw-add>+ Add another contact</button></div>`;\n  },\n  team: (f, val) => {\n    const on = new Set(teamOf({ team: val }));\n    const names = [...new Set([...CFG.team.map(t => t.name).filter(n => n !== \"AI Agent\"), ...on])];\n    return `<div class=\"mw\" data-mw=\"team\">${mwHidden(f, val)}<div class=\"chips\">${names.map(n => `<button type=\"button\" class=\"chip\" data-mw-tog=\"${esc(n)}\" aria-pressed=\"${on.has(n)}\">${av(n)}<span>${esc(n)}</span></button>`).join(\"\")}</div></div>`;\n  },\n  requests: (f, val) => `<div class=\"mw\" data-mw=\"requests\">${mwHidden(f, val)}\n    <div class=\"chips\" data-mw-chips>${parseMulti(val).map(reqChip).join(\"\")}</div>\n    <div class=\"mw-addrow\"><input class=\"input\" data-mw-q list=\"mw-merchants\" placeholder=\"Start typing a client name\" aria-label=\"Client who requested this integration\" autocomplete=\"off\"><button type=\"button\" class=\"btn\" data-mw-addreq>Add client</button></div>\n    <datalist id=\"mw-merchants\">${allClients().map(m => `<option value=\"${esc(m.merchant)}\"></option>`).join(\"\")}</datalist></div>`,\n  intlist: (f, val) => {\n    const list = parseMulti(val); if (!list.length) list.push({});\n    return `<div class=\"mw\" data-mw=\"intlist\">${mwHidden(f, val)}\n      <div class=\"mw-head mw-g3\"><span>Integration name</span><span>What it's for</span><span>Notes</span><span></span></div>\n      <div class=\"mw-list\">${list.map(intRow).join(\"\")}</div>\n      <button type=\"button\" class=\"btn mw-add\" data-mw-add>+ Add integration</button>\n      <datalist id=\"mw-ints\">${intNames().map(n => `<option value=\"${esc(n)}\"></option>`).join(\"\")}</datalist></div>`;\n  },\n  usage: () => {\n    const r = { ...S.base, ...S.draft };\n    if (S.openId === \"new\" || !r.name) return `<div class=\"mw-empty\">After you save, any client that lists this integration on its record shows up here.</div>`;\n    const u = usersOf(r);\n    return u.length ? `<div class=\"chips\">${u.map(x => `<span class=\"chip on ro\"><span>${esc(x.m.merchant)}</span>${x.use ? `<small>${esc(x.use)}</small>` : \"\"}</span>`).join(\"\")}</div>`\n      : `<div class=\"mw-empty\">No merchant record lists “${esc(r.name)}” yet. Add it under “Integrations they use” on a merchant.</div>`;\n  },\n  url: (f, val) => {\n    const href = safeUrl(val);\n    return `<div class=\"mw-addrow\"><input class=\"input\" id=\"f_${f.k}\" data-input=\"${f.k}\" type=\"text\" inputmode=\"url\" placeholder=\"https://\" value=\"${esc(val)}\" autocomplete=\"off\">${href ? `<a class=\"btn\" href=\"${esc(href)}\" target=\"_blank\" rel=\"noopener noreferrer\">Open ↗</a>` : \"\"}</div>`;\n  },\n};\nfunction refreshAttendees() {\n  const w = $('.drawer [data-mw=\"team\"]'); if (!w || S.kind !== \"calls\") return;\n  const f = K().fields.find(x => x.k === \"team\"); if (!f) return;\n  const hid = $(\"input[type=hidden][data-input]\", w);\n  w.outerHTML = MW.attendees(f, hid.value);\n}\nfunction mwSync(w) {\n  const type = w.dataset.mw, hid = $(\"input[type=hidden][data-input]\", w);\n  let arr;\n  if (type === \"team\" || type === \"tags\") arr = $$(\"[data-mw-tog]\", w).filter(b => b.getAttribute(\"aria-pressed\") === \"true\").map(b => b.dataset.mwTog);\n  else if (type === \"callnotes\") arr = cnCollect(w);\n  else if (type === \"checklist\") arr = $$(\"[data-mw-item]\", w).map(it => ({ text: $('[data-sub=\"text\"]', it).value, done: $('[data-sub=\"done\"]', it).checked }));\n  else if (type === \"files\") arr = $$(\"[data-mw-item]\", w).map(c => ({ id: Number(c.dataset.id), name: c.dataset.name, size: Number(c.dataset.size) || 0, type: c.dataset.type }));\n  else if (type === \"links\") arr = $$(\"[data-mw-item]\", w).map(c => ({ k: c.dataset.k, id: c.dataset.id === \"\" ? null : Number(c.dataset.id), name: c.dataset.name }));\n  else if (type === \"requests\") arr = $$(\"[data-mw-item]\", w).map(c => ({ id: c.dataset.id === \"\" ? null : Number(c.dataset.id), name: c.dataset.name }));\n  else arr = $$(\"[data-mw-item]\", w).map(it => Object.fromEntries($$(\"[data-sub]\", it).map(x => [x.dataset.sub, x.value])));\n  const v = normMulti(type, arr);\n  if (hid.value === v) return;\n  hid.value = v;\n  hid.dispatchEvent(new Event(\"input\", { bubbles: true }));\n}\nfunction mwEvent(e) {\n  const t = e.target;\n  if (t.matches && t.matches(\"[data-cn-file]\")) { if (e.type === \"change\" && t.files.length) cnUpload(t.closest(\".cn-card\"), t.files).then(() => { t.value = \"\"; }); return true; }\n  if (t.matches && t.matches(\"[data-mw-file]\")) { if (e.type === \"change\" && t.files.length) uploadFiles(t.closest(\".mw\"), t.files).then(() => { t.value = \"\"; }); return true; }\n  if (t.matches(\"input[type=hidden][data-input]\")) return false;\n  const w = t.closest(\".mw\"); if (!w) return false;\n  if (t.hasAttribute(\"data-sub\")) mwSync(w);\n  return true;\n}\nfunction mwAddReq(w) {\n  const q = $(\"[data-mw-q]\", w), name = q.value.trim();\n  if (!name) return q.focus();\n  const m = allClients().find(x => String(x.merchant || \"\").trim().toLowerCase() === name.toLowerCase());\n  const nm = m ? m.merchant : name;\n  q.value = \"\"; q.focus();\n  if ($$(\"[data-mw-item]\", w).some(c => c.dataset.name.toLowerCase() === nm.toLowerCase())) return toast(`${nm} is already listed`);\n  $(\"[data-mw-chips]\", w).insertAdjacentHTML(\"beforeend\", reqChip({ id: m ? m.id : null, name: nm }));\n  mwSync(w);\n  const sel = $('.drawer [data-input=\"requested\"]');\n  if (sel && sel.value !== \"Yes\") { sel.value = \"Yes\"; sel.dispatchEvent(new Event(\"change\", { bubbles: true })); }\n}\nfunction mwClick(e) {\n  const w = e.target.closest(\".mw\"); if (!w) return;\n  if (cnClick(e, w)) return;\n  const tog = e.target.closest(\"[data-mw-tog]\");\n  if (tog) {\n    const on = tog.getAttribute(\"aria-pressed\") !== \"true\";\n    if (on && tog.dataset.busy && !confirm(`${tog.dataset.mwTog} is not available — ${tog.dataset.busy}.\\n\\nAdd them to this call anyway?`)) return;\n    tog.setAttribute(\"aria-pressed\", String(on));\n    mwSync(w);\n    return S.kind === \"calls\" ? refreshAttendees() : undefined;\n  }\n  if (e.target.closest(\"[data-mw-open]\")) { const it = e.target.closest(\"[data-mw-item]\"); return goTo(it.dataset.k, Number(it.dataset.id)); }\n  if (e.target.closest(\"[data-mw-addlink]\")) return mwAddLink(w);\n  if (e.target.closest(\"[data-mw-lib]\")) return libraryIntoFiles(w);\n  if (e.target.closest(\"[data-mw-del]\")) {\n    e.target.closest(\"[data-mw-item]\").remove();\n    $$(\"[data-mw-n]\", w).forEach((b, i) => { b.textContent = i + 1; });\n    return mwSync(w);\n  }\n  if (e.target.closest(\"[data-mw-add]\")) {\n    const list = $(\".mw-list\", w);\n    list.insertAdjacentHTML(\"beforeend\", w.dataset.mw === \"contacts\" ? mwContact({}, list.children.length) : w.dataset.mw === \"people\" ? mwPerson({}, list.children.length) : w.dataset.mw === \"checklist\" ? checkRow({}) : intRow({}));\n    const first = $(\"input\", list.lastElementChild); first && first.focus();\n    return;\n  }\n  if (e.target.closest(\"[data-mw-addreq]\")) return mwAddReq(w);\n}\nfunction mwKey(e) {\n  if (e.key === \"Enter\" && e.target.matches(\"[data-mw-q]\")) { e.preventDefault(); mwAddReq(e.target.closest(\".mw\")); }\n  if (e.key === \"Enter\" && e.target.matches(\"[data-mw-lq]\")) { e.preventDefault(); mwAddLink(e.target.closest(\".mw\")); }\n}\n\n/* ---------------- V3: Active tabs, Onboarding, Features, Issues, Tasks, Competitors ---------------- */\nconst KX = (k = S.kind) => CFG.kinds[k] || {};\nconst allClients = () => [...(S.rows.merchants || []), ...(S.rows.clients || [])];\nconst allIntegrations = () => [...(S.rows.integrations || []), ...(S.rows.active_integrations || [])];\nconst SIBLING = { merchants: \"clients\", clients: \"merchants\", integrations: \"active_integrations\", active_integrations: \"integrations\" };\nfunction findAnywhere(kind, id) {\n  for (const k of [kind, SIBLING[kind]].filter(Boolean)) {\n    const r = (S.rows[k] || []).find(x => x.id === id);\n    if (r) return [k, r];\n  }\n  return null;\n}\nfunction goTo(kind, id) {\n  const hit = findAnywhere(kind, id);\n  if (!hit) return toast(\"That record is no longer in the CRM.\", true);\n  if (!guardDirty()) return;\n  S.draft = {};\n  if (hit[0] !== S.kind) switchKind(hit[0]);\n  openRecord(id);\n}\nconst dash = `<span class=\"faint\">—</span>`;\nconst person = (n) => n ? `<span class=\"owner\">${av(n)}${esc(n)}</span>` : dash;\nconst teamCell = (r) => { const t = teamOf(r); return t.length ? teamAvs(t) : dash; };\nconst namesCell = (a, w) => a.length ? `<span class=\"cell2\"><span>${plural(a.length, w)}</span><span class=\"subline\">${esc(a.join(\", \"))}</span></span>` : dash;\nconst nowLocal = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };\nconst fmtDT = (s) => { if (!s) return \"\"; const d = new Date(s); return isNaN(d) ? String(s) : d.toLocaleString(\"en-US\", { month: \"short\", day: \"numeric\", hour: \"numeric\", minute: \"2-digit\" }); };\nconst URG = { Critical: 0, High: 1, Medium: 2, Low: 3 };\nconst isResolved = (r) => /^(resolved|done|complete|shipped)$/i.test(r.status || \"\");\nconst urgRank = (r) => (URG[r.urgency] ?? 4) + (isResolved(r) ? 10 : 0);\nconst urgPill = (u) => u ? `<span class=\"urg\" data-u=\"${esc(u)}\">${esc(u)}</span>` : dash;\nconst yesMark = (v) => !v ? dash : yes(v) ? \"Yes ✓\" : `<span class=\"warn\">No</span>`;\nconst snippet = (v) => v ? `<span class=\"muted\">${esc(String(v).replace(/\\s+/g, \" \"))}</span>` : dash;\n\nconst SORTV = {\n  _urgency: urgRank, _reported: (r) => r.reported_at || r.created_at || \"\",\n  _ints: (r) => parseMulti(r.integrations).length || null, _pains: (r) => parseMulti(r.pain_points).length || null,\n  _reqby: (r) => parseMulti(r.requested_by).length || null, _interested: (r) => parseMulti(r.interested).length || null,\n  _using: (r) => parseMulti(r.using_clients).length || null, _contacts: (r) => parseMulti(r.contacts).length || null,\n  _leaders: (r) => parseMulti(r.leadership).length || null,\n};\nconst QUICK = {\n  clients: [[\"all\", \"All\"], [\"mine\", \"Mine\"], [\"atrisk\", \"At risk\"], [\"due\", \"Due\"]],\n  active_integrations: [[\"all\", \"All\"], [\"mine\", \"Mine\"]],\n  onboarding: [[\"all\", \"All\"], [\"mine\", \"Mine\"], [\"inprog\", \"In progress\"], [\"nobank\", \"Bank not connected\"], [\"due\", \"Due\"]],\n  features: [[\"all\", \"All\"], [\"mine\", \"Mine\"], [\"building\", \"In development\"], [\"shipped\", \"Shipped\"]],\n  issues: [[\"all\", \"All\"], [\"open_issues\", \"Open\"], [\"urgent\", \"Critical & high\"], [\"unassigned\", \"Unassigned\"], [\"mine\", \"Mine\"], [\"resolved\", \"Resolved\"]],\n  tasks: [[\"all\", \"All\"], [\"pickup\", \"Open for pickup\"], [\"mine\", \"Mine\"], [\"notdone\", \"Not done\"], [\"due\", \"Due\"], [\"done\", \"Done\"]],\n  competitors: [[\"all\", \"All\"], [\"highthreat\", \"High threat\"]],\n};\nconst QFILTER = {\n  atrisk: (r) => /^at risk$/i.test(r.client_status || \"\"),\n  building: (r) => /^(in development|testing)$/i.test(r.status || \"\"),\n  shipped: (r) => /^shipped$/i.test(r.status || \"\"),\n  open_issues: (r) => !isResolved(r),\n  urgent: (r) => !isResolved(r) && URG[r.urgency] <= 1,\n  unassigned: (r) => !isResolved(r) && !teamOf(r).length,\n  resolved: (r) => isResolved(r),\n  pickup: (r) => !isResolved(r) && !teamOf(r).length,\n  notdone: (r) => !isResolved(r),\n  done: (r) => isResolved(r),\n  inprog: (r) => !isResolved(r),\n  nobank: (r) => !isResolved(r) && !yes(r.bank_connected),\n  highthreat: (r) => /^high$/i.test(r.threat || \"\"),\n};\nconst EXTRA_FILTER = { clients: null, active_integrations: null, onboarding: null, features: null, issues: [\"category\", \"Category\"], tasks: [\"priority\", \"Priority\"], competitors: [\"size\", \"Size\"] };\nconst DEFAULTS = {\n  clients: () => ({ client_status: \"Active\", account_manager: S.me.name, activated_at: today() }),\n  active_integrations: () => ({ owner: S.me.name }),\n  onboarding: () => ({ status: \"Not started\", handler: S.me.name, start_date: today(), bank_connected: \"No\" }),\n  features: () => ({ status: \"Idea\" }),\n  issues: () => ({ status: \"Open\", urgency: \"Medium\", reported_at: nowLocal() }),\n  tasks: () => ({ status: \"Open\", priority: \"Medium\" }),\n};\nconst PAL_SUB = Object.fromEntries([\"clients\", \"active_integrations\", \"onboarding\", \"features\", \"issues\", \"tasks\", \"competitors\"].map(k => [k,\n  (r) => [stageOf(r, k), k === \"issues\" ? r.urgency : \"\", (CFG.kinds[k] || {}).ownerKey ? r[CFG.kinds[k].ownerKey] : \"\"].filter(Boolean).join(\" · \")]));\nconst SUBLINE = {\n  clients: (r) => [r.city, r.state].filter(Boolean).join(\", \") || r.industry || \"\",\n  active_integrations: (r) => r.industry || hostOf(r.website) || \"\",\n  onboarding: (r) => [r.sales_rep && \"Rep: \" + r.sales_rep, r.handler && \"Handler: \" + r.handler].filter(Boolean).join(\" · \"),\n  features: (r) => r.summary || \"\",\n  issues: (r) => [r.category, r.reported_by].filter(Boolean).join(\" · \"),\n  tasks: (r) => r.details || \"\",\n  competitors: (r) => [r.size && r.size + \" employees\", money(r.revenue)].filter(Boolean).join(\" · \"),\n};\nconst CARD_META = {\n  clients: (r) => teamOf(r).length ? teamAvs(teamOf(r)) : \"\",\n  active_integrations: (r) => { const u = usersOf(r).length; return u ? `<span>${plural(u, \"client\")}</span>` : \"\"; },\n  onboarding: (r) => yes(r.bank_connected) ? `<span>Bank ✓</span>` : `<span class=\"warn\">No bank</span>`,\n  features: (r) => teamOf(r).length ? teamAvs(teamOf(r)) : \"\",\n  issues: (r) => urgPill(r.urgency) + (teamOf(r).length ? teamAvs(teamOf(r)) : `<span class=\"pickup\">Unassigned</span>`),\n  tasks: (r) => teamOf(r).length ? teamAvs(teamOf(r)) : `<span class=\"pickup\">Open for pickup</span>`,\n  competitors: (r) => lvl(r.threat),\n};\nconst FACTS = {\n  clients: (r) => [stagePill(r.client_status), r.account_manager ? person(r.account_manager) : \"\",\n    parseMulti(r.pain_points).length ? `<span>${esc(parseMulti(r.pain_points).slice(0, 2).join(\", \"))}</span>` : \"\"].filter(Boolean).join(\"\"),\n  active_integrations: (r) => [r.int_type ? `<span class=\"stage\">${esc(r.int_type)}</span>` : \"\", r.owner ? person(r.owner) : \"\",\n    usersOf(r).length ? `<span>Used by ${plural(usersOf(r).length, \"client\")}</span>` : \"\"].filter(Boolean).join(\"\"),\n  onboarding: (r) => [stagePill(r.status), r.handler ? person(r.handler) : \"\",\n    yes(r.bank_connected) ? `<span>Bank connected ✓</span>` : `<span class=\"warn\">Bank not connected</span>`,\n    r.target_date ? `<span>Go-live ${dueShort(r.target_date)}</span>` : \"\"].filter(Boolean).join(\"\"),\n  features: (r) => [stagePill(r.status), r.target_date ? `<span>Target ${dueShort(r.target_date)}</span>` : \"\",\n    parseMulti(r.interested).length ? `<span>${plural(parseMulti(r.interested).length, \"interested client\")}</span>` : \"\"].filter(Boolean).join(\"\"),\n  issues: (r) => [urgPill(r.urgency), stagePill(r.status || \"Open\"), r.category ? `<span>${esc(r.category)}</span>` : \"\",\n    yes(r.privacy_concern) ? `<span class=\"warn\">⚠ Data privacy concern</span>` : \"\",\n    r.reported_at ? `<span>Reported ${esc(fmtDT(r.reported_at))}${r.reported_by ? \" by \" + esc(r.reported_by) : \"\"}</span>` : \"\",\n    r.resolved_at ? `<span>Resolved ${esc(ago(r.resolved_at))}</span>` : \"\"].filter(Boolean).join(\"\"),\n  tasks: (r) => [stagePill(r.status), teamOf(r).length ? \"\" : `<span class=\"pickup\">Open for pickup</span>`,\n    r.due_date && !isResolved(r) ? `<span>Due ${dueShort(r.due_date)}</span>` : \"\", r.added_by ? `<span>Added by ${esc(r.added_by)}</span>` : \"\"].filter(Boolean).join(\"\"),\n  competitors: (r) => [r.threat ? `<span>Threat ${lvl(r.threat)}</span>` : \"\", r.size ? `<span>${esc(r.size)} employees</span>` : \"\",\n    r.revenue ? `<span>${esc(money(r.revenue))} a year</span>` : \"\"].filter(Boolean).join(\"\"),\n};\n\nfunction columnsV3() {\n  const name = (main, sub) => `<span class=\"cell2\"><span class=\"name\">${esc(main || \"Untitled\")}</span><span class=\"subline\">${esc(sub || \"\")}</span></span>`;\n  switch (S.kind) {\n    case \"clients\": return [\n      { k: \"merchant\", l: \"Client\", r: r => name(r.merchant, [placeStr(r), r.industry].filter(Boolean).join(\" · \")) + (yes(r.investor_lead) ? ` <span title=\"Investor lead\">💰</span>` : \"\") },\n      { k: \"client_status\", l: \"Status\", r: r => stagePill(r.client_status) },\n      { k: \"account_manager\", l: \"Manager\", r: r => person(r.account_manager) },\n      { k: \"_team\", l: \"Team\", r: teamCell },\n      { k: \"_ints\", l: \"Integrations\", r: r => namesCell(parseMulti(r.integrations).map(x => x.name).filter(Boolean), \"integration\") },\n      { k: \"_pains\", l: \"Pain points\", r: r => snippet(parseMulti(r.pain_points).join(\", \")) },\n      { k: \"revenue\", l: \"Yearly revenue\", num: 1, r: r => esc(money(r.revenue)) || dash },\n      { k: \"last_contact\", l: \"Last contact\", r: r => esc(fmtDate(r.last_contact)) || dash },\n      { k: \"next_followup\", l: \"Follow-up\", r: r => dueCell(r.next_followup) },\n    ];\n    case \"active_integrations\": return [\n      { k: \"name\", l: \"Integration\", r: r => name(r.name, r.industry || hostOf(r.website)) },\n      { k: \"int_type\", l: \"Type\", r: r => esc(r.int_type) || dash },\n      { k: \"owner\", l: \"Manager\", r: r => person(r.owner) },\n      { k: \"_team\", l: \"Team\", r: teamCell },\n      { k: \"_used\", l: \"Clients using it\", r: r => namesCell(usersOf(r).map(x => x.m.merchant), \"client\") },\n      { k: \"our_deal\", l: \"Our deal\", r: r => snippet(r.our_deal) },\n      { k: \"_contacts\", l: \"Contacts\", r: r => namesCell(parseMulti(r.contacts).map(c => [c.name, c.title].filter(Boolean).join(\", \")).filter(Boolean), \"contact\") },\n      { k: \"website\", l: \"Website\", r: r => safeUrl(r.website) ? `<a href=\"${esc(safeUrl(r.website))}\" target=\"_blank\" rel=\"noopener noreferrer\">${esc(hostOf(r.website))}</a>` : (esc(r.website) || dash) },\n    ];\n    case \"onboarding\": return [\n      { k: \"client\", l: \"Client\", r: r => name(r.client, describeMulti(\"links\", r.links)) },\n      { k: \"status\", l: \"Status\", r: r => stagePill(r.status) },\n      { k: \"sales_rep\", l: \"Sales rep\", r: r => person(r.sales_rep) },\n      { k: \"handler\", l: \"Handling onboarding\", r: r => person(r.handler) },\n      { k: \"_team\", l: \"Team\", r: teamCell },\n      { k: \"bank_connected\", l: \"Bank connected\", r: r => yesMark(r.bank_connected) },\n      { k: \"target_date\", l: \"Go-live\", r: r => isResolved(r) ? (esc(fmtDate(r.target_date)) || dash) : dueCell(r.target_date) },\n      { k: \"next_steps\", l: \"What needs to be done\", r: r => snippet(r.next_steps) },\n    ];\n    case \"features\": return [\n      { k: \"name\", l: \"Feature\", r: r => name(r.name, r.summary) },\n      { k: \"status\", l: \"Status\", r: r => stagePill(r.status) },\n      { k: \"_team\", l: \"Building it\", r: teamCell },\n      { k: \"_reqby\", l: \"Requested by\", r: r => namesCell(parseMulti(r.requested_by).map(x => x.name), \"requester\") },\n      { k: \"_interested\", l: \"Interested\", r: r => namesCell(parseMulti(r.interested).map(x => x.name), \"client\") },\n      { k: \"_using\", l: \"Using it\", r: r => namesCell(parseMulti(r.using_clients).map(x => x.name), \"client\") },\n      { k: \"target_date\", l: \"Target\", r: r => isResolved(r) ? (esc(fmtDate(r.target_date)) || dash) : dueCell(r.target_date) },\n      { k: \"shipped_date\", l: \"Shipped\", r: r => esc(fmtDate(r.shipped_date)) || dash },\n    ];\n    case \"issues\": return [\n      { k: \"title\", l: \"Issue\", r: r => name(r.title, [r.category, r.reported_by].filter(Boolean).join(\" · \")) },\n      { k: \"_urgency\", l: \"Urgency\", r: r => urgPill(r.urgency) },\n      { k: \"status\", l: \"Status\", r: r => stagePill(r.status || \"Open\") },\n      { k: \"category\", l: \"Category\", r: r => esc(r.category) || dash },\n      { k: \"_team\", l: \"Assigned to\", r: r => teamOf(r).length ? teamAvs(teamOf(r)) : (isResolved(r) ? dash : `<span class=\"pickup\">Unassigned</span>`) },\n      { k: \"_reported\", l: \"Reported\", r: r => r.reported_at ? `<span class=\"cell2\"><span>${esc(fmtDT(r.reported_at))}</span><span class=\"subline\">${esc(r.reported_by || \"\")}</span></span>` : dash },\n      { k: \"_flags\", l: \"Flags\", r: r => { const f = [yes(r.privacy_concern) && `<span class=\"warn\">⚠ Privacy</span>`, yes(r.contact_client) && `<span>Contact client</span>`, yes(r.multiple_reports) && `<span>×${esc(r.report_count || \"2+\")} reports</span>`].filter(Boolean); return f.length ? `<span class=\"flags\">${f.join(\"\")}</span>` : dash; } },\n    ];\n    case \"tasks\": return [\n      { k: \"task\", l: \"Task\", r: r => name(r.task, r.details) },\n      { k: \"status\", l: \"Status\", r: r => stagePill(r.status) },\n      { k: \"_team\", l: \"Assigned to\", r: r => teamOf(r).length ? teamAvs(teamOf(r)) : (isResolved(r) ? dash : `<span class=\"pickup\">Open for pickup</span>`) },\n      { k: \"priority\", l: \"Priority\", r: r => lvl(r.priority) },\n      { k: \"due_date\", l: \"Due\", r: r => isResolved(r) ? (esc(fmtDate(r.due_date)) || dash) : dueCell(r.due_date) },\n      { k: \"added_by\", l: \"Added by\", r: r => person(r.added_by) },\n    ];\n    case \"competitors\": return [\n      { k: \"name\", l: \"Competitor\", r: r => name(r.name, hostOf(r.website) || r.hq) },\n      { k: \"threat\", l: \"Threat\", r: r => lvl(r.threat) },\n      { k: \"size\", l: \"Size\", r: r => r.size ? esc(r.size) + \" employees\" : dash },\n      { k: \"revenue\", l: \"Yearly revenue\", num: 1, r: r => esc(money(r.revenue)) || dash },\n      { k: \"_leaders\", l: \"Leadership\", r: r => namesCell(parseMulti(r.leadership).map(p => [p.name, p.title].filter(Boolean).join(\", \")).filter(Boolean), \"leader\") },\n      { k: \"notes\", l: \"Notes\", r: r => snippet(r.notes) },\n    ];\n  }\n  return null;\n}\n\nfunction kpisV3(rows, sum, due, over) {\n  const cnt = (fn) => rows.filter(fn).length;\n  const dueK = (l) => ({ v: due.length, l: over ? `${l} · ${over} overdue` : l, q: \"due\", alert: over > 0 });\n  switch (S.kind) {\n    case \"clients\": {\n      const live = rows.filter(r => !/^churned$/i.test(r.client_status || \"\"));\n      const tally = {};\n      rows.forEach(r => parseMulti(r.pain_points).forEach(p => { tally[p] = (tally[p] || 0) + 1; }));\n      const top = Object.entries(tally).sort((a, b) => b[1] - a[1])[0];\n      const risk = cnt(QFILTER.atrisk);\n      return [\n        { v: live.length, l: \"Active clients\", q: \"all\" },\n        { v: risk, l: \"At risk\", q: \"atrisk\", alert: risk > 0 },\n        { v: money(sum(\"volume\", live)) || \"—\", l: \"Card volume\" },\n        { v: money(sum(\"revenue\", live)) || \"—\", l: \"Revenue\" },\n        { v: top ? top[0] : \"—\", l: top ? `Top reason they signed (${top[1]})` : \"Top reason they signed\" },\n      ];\n    }\n    case \"active_integrations\": {\n      const idx = usageIndex(), users = new Set();\n      rows.forEach(r => (idx.get(intKey(r.name)) || []).forEach(x => users.add(x.m.id)));\n      const noMgr = cnt(r => !r.owner);\n      return [\n        { v: rows.length, l: \"Active integrations\", q: \"all\" },\n        { v: users.size, l: \"Clients connected\" },\n        { v: new Set(rows.map(r => r.int_type).filter(Boolean)).size, l: \"Integration types\" },\n        { v: noMgr, l: \"Without a manager\", alert: noMgr > 0 },\n      ];\n    }\n    case \"onboarding\": {\n      const nobank = cnt(QFILTER.nobank);\n      return [\n        { v: cnt(QFILTER.inprog), l: \"Onboarding now\", q: \"inprog\" },\n        { v: nobank, l: \"Bank not connected\", q: \"nobank\", alert: nobank > 0 },\n        { v: cnt(r => /^waiting on client$/i.test(r.status || \"\")), l: \"Waiting on client\" },\n        dueK(\"Go-lives due\"),\n        { v: cnt(r => /^complete$/i.test(r.status || \"\")), l: \"Complete\" },\n      ];\n    }\n    case \"features\": {\n      const interested = new Set();\n      rows.forEach(r => parseMulti(r.interested).forEach(x => interested.add(String(x.name).toLowerCase())));\n      return [\n        { v: rows.length, l: \"Features\", q: \"all\" },\n        { v: cnt(QFILTER.building), l: \"In development\", q: \"building\" },\n        { v: cnt(QFILTER.shipped), l: \"Shipped\", q: \"shipped\" },\n        { v: cnt(r => parseMulti(r.requested_by).length > 0), l: \"Requested\" },\n        { v: interested.size, l: \"Interested clients\" },\n      ];\n    }\n    case \"issues\": {\n      const open = rows.filter(r => !isResolved(r));\n      const urgent = open.filter(r => URG[r.urgency] <= 1).length, privacy = open.filter(r => yes(r.privacy_concern)).length;\n      return [\n        { v: open.length, l: \"Open issues\", q: \"open_issues\" },\n        { v: urgent, l: \"Critical & high\", q: \"urgent\", alert: urgent > 0 },\n        { v: privacy, l: \"Privacy concerns\", alert: privacy > 0 },\n        { v: open.filter(r => yes(r.contact_client)).length, l: \"Clients to contact\" },\n        { v: cnt(QFILTER.unassigned), l: \"Unassigned\", q: \"unassigned\" },\n        { v: cnt(isResolved), l: \"Resolved\", q: \"resolved\" },\n      ];\n    }\n    case \"tasks\": return [\n      { v: cnt(QFILTER.pickup), l: \"Open for pickup\", q: \"pickup\" },\n      { v: cnt(r => !isResolved(r) && teamOf(r).includes(S.me.name)), l: \"Assigned to me\", q: \"mine\" },\n      { v: cnt(r => /^in progress$/i.test(r.status || \"\")), l: \"In progress\" },\n      dueK(\"Due\"),\n      { v: cnt(isResolved), l: \"Done\", q: \"done\" },\n    ];\n    case \"competitors\": return [\n      { v: rows.length, l: \"Competitors\", q: \"all\" },\n      { v: cnt(QFILTER.highthreat), l: \"High threat\", q: \"highthreat\" },\n      { v: money(sum(\"revenue\")) || \"—\", l: \"Combined yearly revenue\" },\n    ];\n  }\n  return null;\n}\n\n/* ---- Drawer actions: move, resolve, pick up, start onboarding ---- */\nconst ACT_SHOW = {\n  resolve: (r) => !isResolved(r), reopen: (r) => isResolved(r),\n  pickup: (r) => !isResolved(r) && !teamOf(r).includes(S.me.name), done: (r) => !isResolved(r),\n};\nfunction actionButtons(r) {\n  return (KX().actions || []).filter(a => !ACT_SHOW[a.id] || ACT_SHOW[a.id](r))\n    .map(a => `<button type=\"button\" class=\"btn sm${a.primary ? \" primary\" : \"\"}\" data-action=\"${esc(a.id)}\">${esc(a.label)}</button>`).join(\"\")\n    + `<button type=\"button\" class=\"btn sm\" data-share title=\"Send this record to a teammate or channel on Slack\">Send to Slack</button>`;\n}\nasync function runAction(id) {\n  if (isDirty()) return toast(\"Save or cancel your changes first.\", true);\n  const a = (KX().actions || []).find(x => x.id === id); if (!a) return;\n  if (a.client) return CLIENT_ACTIONS[id] && CLIENT_ACTIONS[id]();\n  if (a.confirm && !confirm(a.confirm.replace(\"{name}\", S.base[K().title] || \"this record\"))) return;\n  try {\n    const res = await api(\"POST\", `/api/v2/${S.kind}/${S.openId}/action/${id}`);\n    if (res.created) {\n      const list = S.rows[res.created.kind] = S.rows[res.created.kind] || [];\n      const i = list.findIndex(x => x.id === res.created.row.id); if (i >= 0) list[i] = res.created.row; else list.unshift(res.created.row);\n      toast(res.existing ? `Linked to ${res.created.row[CFG.kinds[res.created.kind].title]}, already in ${CFG.kinds[res.created.kind].label}` : (a.done || \"Done\")); slackToast(res.slack);\n      refresh(true);\n      switchKind(res.created.kind); openRecord(res.created.row.id); return;\n    }\n    const from = S.kind, row = res.row;\n    if (res.moved && res.moved !== from) {\n      S.rows[from] = S.rows[from].filter(x => x.id !== row.id);\n      S.rows[res.moved].unshift(row);\n      toast(a.done || `Moved to ${CFG.kinds[res.moved].label}`); slackToast(res.slack);\n      switchKind(res.moved); openRecord(row.id); return;\n    }\n    Object.assign(S.base, row); toast(a.done || \"Updated\"); slackToast(res.slack);\n    renderMain(); renderDrawer(); loadActivity();\n  } catch (e) { fail(e); if (e.status === 409) refresh(); }\n}\n\n/* ---- Linked clients & integrations ---- */\nconst LINK_KINDS = [[\"merchants\", \"Client lead\"], [\"clients\", \"Active client\"], [\"integrations\", \"Integration (pipeline)\"], [\"active_integrations\", \"Active integration\"]];\nfunction linkOptions() {\n  const out = [];\n  for (const [k, lab] of LINK_KINDS) for (const r of S.rows[k] || []) {\n    const n = r[CFG.kinds[k].title] || \"Untitled\";\n    out.push({ k, id: r.id, name: n, label: `${n} · ${lab}` });\n  }\n  return out;\n}\nfunction linkLabel(c) {\n  const hit = c.id != null ? findAnywhere(c.k, c.id) : null;\n  const k = hit ? hit[0] : c.k;\n  const lab = (LINK_KINDS.find(x => x[0] === k) || [])[1];\n  return `${hit ? hit[1][CFG.kinds[k].title] : c.name}${lab ? \" · \" + lab : \"\"}`;\n}\nconst linkChip = (c) => `<span class=\"chip on link\" data-mw-item data-k=\"${esc(c.k)}\" data-id=\"${c.id == null ? \"\" : esc(c.id)}\" data-name=\"${esc(c.name)}\"><button type=\"button\" class=\"chip-open\" data-mw-open title=\"Open this record\">${esc(linkLabel(c))} ↗</button><button type=\"button\" class=\"mw-x\" data-mw-del aria-label=\"Remove link\">✕</button></span>`;\nfunction mwAddLink(w) {\n  const q = $(\"[data-mw-lq]\", w), v = q.value.trim();\n  if (!v) return q.focus();\n  const opts = linkOptions();\n  let hit = opts.find(o => o.label.toLowerCase() === v.toLowerCase());\n  if (!hit) { const m = opts.filter(o => o.name.toLowerCase() === v.toLowerCase()); if (m.length === 1) hit = m[0]; }\n  if (!hit) return toast(\"Pick a client or integration from the list.\", true);\n  q.value = \"\"; q.focus();\n  if ($$(\"[data-mw-item]\", w).some(c => (c.dataset.k === hit.k || SIBLING[c.dataset.k] === hit.k) && Number(c.dataset.id) === hit.id)) return toast(`${hit.name} is already linked`);\n  $(\"[data-mw-chips]\", w).insertAdjacentHTML(\"beforeend\", linkChip(hit));\n  mwSync(w);\n}\nfunction mwPerson(c, i) {\n  return `<div class=\"mw-card\" data-mw-item><div class=\"mw-card-h\"><span>Leader <b data-mw-n>${i + 1}</b></span><button type=\"button\" class=\"mw-x\" data-mw-del>Remove</button></div>\n    <div class=\"mw-g2\">${mwField(\"Name\", \"name\", c.name)}${mwField(\"Title\", \"title\", c.title)}</div>\n    <div class=\"mw-f\" style=\"margin-top:10px\"><span class=\"mw-l\">Background</span><textarea class=\"input\" data-sub=\"background\" rows=\"2\" aria-label=\"Background\">${esc(c.background || \"\")}</textarea></div></div>`;\n}\nObject.assign(MW, {\n  tags: (f, val) => {\n    const on = new Set(parseMulti(val).map(String));\n    const opts = [...new Set([...(f.o || []), ...on])];\n    return `<div class=\"mw\" data-mw=\"tags\">${mwHidden(f, val)}<div class=\"chips\">${opts.map(n => `<button type=\"button\" class=\"chip tag\" data-mw-tog=\"${esc(n)}\" aria-pressed=\"${on.has(n)}\"><span>${esc(n)}</span></button>`).join(\"\")}</div></div>`;\n  },\n  links: (f, val) => `<div class=\"mw\" data-mw=\"links\">${mwHidden(f, val)}\n    <div class=\"chips\" data-mw-chips>${parseMulti(val).map(linkChip).join(\"\")}</div>\n    <div class=\"mw-addrow\"><input class=\"input\" data-mw-lq list=\"mw-links\" placeholder=\"Start typing a client or integration\" aria-label=\"Link a client or integration\" autocomplete=\"off\"><button type=\"button\" class=\"btn\" data-mw-addlink>Add link</button></div>\n    <datalist id=\"mw-links\">${linkOptions().filter(o => !(o.id === S.openId && (o.k === S.kind || SIBLING[o.k] === S.kind))).map(o => `<option value=\"${esc(o.label)}\"></option>`).join(\"\")}</datalist></div>`,\n  people: (f, val) => {\n    const list = parseMulti(val); if (!list.length) list.push({});\n    return `<div class=\"mw\" data-mw=\"people\">${mwHidden(f, val)}<div class=\"mw-list\">${list.map((c, i) => mwPerson(c, i)).join(\"\")}</div><button type=\"button\" class=\"btn mw-add\" data-mw-add>+ Add another leader</button></div>`;\n  },\n  datetime: (f, val) => (!val || /^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}$/.test(val))\n    ? `<input class=\"input\" id=\"f_${f.k}\" data-input=\"${f.k}\" type=\"datetime-local\" value=\"${esc(val)}\">`\n    : `<input class=\"input\" id=\"f_${f.k}\" data-input=\"${f.k}\" type=\"text\" value=\"${esc(val)}\">`,\n  suggest: (f, val) => {\n    const names = f.src === \"clients\" ? allClients().map(r => r.merchant)\n      : [...CFG.team.map(t => t.name).filter(n => n !== \"AI Agent\"), ...allClients().map(r => r.merchant), ...allIntegrations().map(r => r.name)];\n    const id = \"mw-sg-\" + f.k;\n    return `<input class=\"input\" id=\"f_${f.k}\" data-input=\"${f.k}\" type=\"text\" list=\"${id}\" value=\"${esc(val)}\" autocomplete=\"off\" ${f.req ? \"required\" : \"\"}><datalist id=\"${id}\">${[...new Set(names.filter(Boolean))].map(n => `<option value=\"${esc(n)}\"></option>`).join(\"\")}</datalist>`;\n  },\n});\n\n/* ---- Navigation groups ---- */\nconst NAV_GROUPS = [\n  [\"Home\", [\"overview\", \"calls\", \"tasks\", \"questions\"]],\n  [\"Pipelines\", [\"integrations\", \"merchants\", \"investors\"]],\n  [\"Accounts\", [\"clients\", \"onboarding\", \"active_integrations\"]],\n  [\"Documents & email\", [\"library\", \"documents\", \"templates\"]],\n  [\"Legal & compliance\", [\"agreements\", \"compliance\"]],\n  [\"Support\", [\"support\"]],\n  [\"Product\", [\"products\", \"devtasks\", \"issues\", \"features\", \"updates\", \"competitors\"]],\n  [\"Stakeholders\", [\"backers\", \"advisors\"]],\n  [\"Team\", [\"directory\", \"availability\"]],\n];\nconst navBtn = (k) => k === \"overview\"\n  ? `<button class=\"nav\" data-kind=\"overview\">${I.overview}<span>Overview</span></button>`\n  : `<button class=\"nav\" data-kind=\"${k}\">${I[k] || \"\"}<span>${esc(CFG.kinds[k].label)}</span><span class=\"count\" data-count=\"${k}\"></span></button>`;\nfunction navGroups() {\n  const used = new Set(); let html = \"\";\n  for (const [g, ks] of NAV_GROUPS) {\n    const list = ks.filter(k => k === \"overview\" || (CFG.kinds[k] && !(k === \"agreements\" && !(S.me && (S.me.owner || S.me.approver))))); list.forEach(k => used.add(k));\n    if (list.length) html += `<h3>${esc(g)}</h3>` + list.map(navBtn).join(\"\");\n  }\n  const rest = Object.keys(CFG.kinds).filter(k => !used.has(k) && !(k === \"agreements\" && !(S.me && (S.me.owner || S.me.approver))));\n  if (rest.length) html += `<h3>More</h3>` + rest.map(navBtn).join(\"\");\n  return html;\n}\nconst navCount = (k) => k === \"devtasks\" ? (S.rows.devtasks || []).filter(r => !/^done$/i.test(r.status || \"\")).length\n  : k === \"questions\" ? (S.rows.questions || []).filter(r => /^open$/i.test(r.status || \"Open\")).length\n  : k === \"documents\" ? (S.rows.documents || []).filter(r => /^to send$/i.test(r.status || \"To send\")).length\n  : k === \"calls\" ? (S.rows.calls || []).filter(r => liveCall(r) && (callSpan(r) || [0])[0] >= MINS(today())).length\n  : k === \"issues\" || k === \"tasks\" || k === \"support\" ? (S.rows[k] || []).filter(r => !isResolved(r)).length : (S.rows[k] || []).length;\n\n/* ---------------- V4: Support, Investors, Send to Slack, Overview ---------------- */\nconst PRIO = { Urgent: 0, High: 1, Normal: 2, Low: 3 };\nconst PRIO_U = { Urgent: \"Critical\", High: \"High\", Normal: \"Medium\", Low: \"Low\" };\nconst prioPill = (p) => p ? `<span class=\"urg\" data-u=\"${esc(PRIO_U[p] || \"\")}\">${esc(p)}</span>` : dash;\nSORTV._prio = (r) => (PRIO[r.priority] ?? 4) + (isResolved(r) ? 10 : 0);\nSORTV._received = (r) => r.received_at || r.created_at || \"\";\nObject.assign(QUICK, {\n  support: [[\"all\", \"All\"], [\"open_req\", \"Open\"], [\"unassigned\", \"Unassigned\"], [\"mine\", \"Mine\"], [\"waiting\", \"Waiting on client\"], [\"resolved\", \"Resolved\"]],\n  backers: [[\"all\", \"All\"], [\"mine\", \"Mine\"], [\"committed\", \"Committed\"], [\"funded\", \"Funded\"], [\"due\", \"Due\"]],\n});\nObject.assign(QFILTER, {\n  open_req: (r) => !isResolved(r),\n  waiting: (r) => /^waiting on client$/i.test(r.status || \"\"),\n  committed: (r) => /^(committed|docs signed)$/i.test(r.inv_status || \"\"),\n  funded: (r) => /^funded$/i.test(r.inv_status || \"\"),\n});\nObject.assign(EXTRA_FILTER, { support: [\"category\", \"Category\"], backers: null });\nObject.assign(DEFAULTS, {\n  support: () => ({ status: \"New\", priority: \"Normal\", received_at: nowLocal() }),\n  backers: () => ({ inv_status: \"Committed\", account_manager: S.me.name, activated_at: today() }),\n});\nfor (const k of [\"support\", \"backers\"]) PAL_SUB[k] = (r) => [stageOf(r, k), k === \"support\" ? (r.client || r.priority) : money(r.intended)].filter(Boolean).join(\" · \");\nObject.assign(SUBLINE, {\n  support: (r) => [r.client, r.requester].filter(Boolean).join(\" · \"),\n  backers: (r) => [money(r.intended), r.source || r.industry].filter(Boolean).join(\" · \"),\n});\nObject.assign(CARD_META, {\n  support: (r) => prioPill(r.priority) + (teamOf(r).length ? teamAvs(teamOf(r)) : `<span class=\"pickup\">Unassigned</span>`),\n  backers: (r) => r.intended ? `<span>${esc(money(r.intended))}</span>` : \"\",\n});\nObject.assign(FACTS, {\n  support: (r) => [prioPill(r.priority), stagePill(r.status || \"New\"), r.client ? `<span>${esc(r.client)}</span>` : \"\",\n    r.received_at ? `<span>Received ${esc(fmtDT(r.received_at))}${r.channel ? \" by \" + esc(r.channel.toLowerCase()) : \"\"}</span>` : \"\",\n    r.resolved_at ? `<span>Resolved ${esc(ago(r.resolved_at))}</span>` : \"\"].filter(Boolean).join(\"\"),\n  backers: (r) => [stagePill(r.inv_status), r.intended ? `<span>${esc(money(r.intended))}</span>` : \"\", r.account_manager ? person(r.account_manager) : \"\",\n    r.next_contact ? `<span>Next contact ${dueShort(r.next_contact)}</span>` : \"\"].filter(Boolean).join(\"\"),\n});\nfunction columnsV4() {\n  const name = (main, sub) => `<span class=\"cell2\"><span class=\"name\">${esc(main || \"Untitled\")}</span><span class=\"subline\">${esc(sub || \"\")}</span></span>`;\n  if (S.kind === \"support\") return [\n    { k: \"title\", l: \"Request\", r: r => name(r.title, [r.client, r.requester].filter(Boolean).join(\" · \")) },\n    { k: \"_prio\", l: \"Priority\", r: r => prioPill(r.priority) },\n    { k: \"status\", l: \"Status\", r: r => stagePill(r.status || \"New\") },\n    { k: \"category\", l: \"Category\", r: r => esc(r.category) || dash },\n    { k: \"_team\", l: \"Assigned to\", r: r => teamOf(r).length ? teamAvs(teamOf(r)) : (isResolved(r) ? dash : `<span class=\"pickup\">Unassigned</span>`) },\n    { k: \"_received\", l: \"Received\", r: r => r.received_at ? `<span class=\"cell2\"><span>${esc(fmtDT(r.received_at))}</span><span class=\"subline\">${esc(r.channel || \"\")}</span></span>` : dash },\n  ];\n  if (S.kind === \"backers\") return [\n    { k: \"name\", l: \"Investor\", r: r => name(r.name, r.source || r.industry || r.email) },\n    { k: \"inv_status\", l: \"Status\", r: r => stagePill(r.inv_status) },\n    { k: \"intended\", l: \"Amount\", num: 1, r: r => esc(money(r.intended)) || dash },\n    { k: \"agreement\", l: \"Instrument\", r: r => esc(r.agreement) || dash },\n    { k: \"account_manager\", l: \"Manager\", r: r => person(r.account_manager) },\n    { k: \"_team\", l: \"Team\", r: teamCell },\n    { k: \"activated_at\", l: \"Committed\", r: r => esc(fmtDate(r.activated_at)) || dash },\n    { k: \"next_contact\", l: \"Next contact\", r: r => dueCell(r.next_contact) },\n  ];\n  return null;\n}\nfunction kpisV4(rows, sum, due, over) {\n  const cnt = (fn) => rows.filter(fn).length;\n  if (S.kind === \"support\") {\n    const open = rows.filter(r => !isResolved(r)), urgent = open.filter(r => PRIO[r.priority] <= 1).length;\n    const { a, b } = periodInfo(\"week\", 0);\n    return [\n      { v: open.length, l: \"Open requests\", q: \"open_req\" },\n      { v: cnt(QFILTER.unassigned), l: \"Unassigned\", q: \"unassigned\", alert: cnt(QFILTER.unassigned) > 0 },\n      { v: urgent, l: \"Urgent & high\", alert: urgent > 0 },\n      { v: cnt(QFILTER.waiting), l: \"Waiting on client\", q: \"waiting\" },\n      { v: rows.filter(r => { const k = dayKey(r.resolved_at); return k && k >= a && k <= b; }).length, l: \"Resolved this week\", q: \"resolved\" },\n    ];\n  }\n  if (S.kind === \"backers\") {\n    const funded = rows.filter(QFILTER.funded), committed = rows.filter(QFILTER.committed);\n    return [\n      { v: rows.length, l: \"Investors\", q: \"all\" },\n      { v: money(sum(\"intended\", funded)) || \"$0\", l: `Funded (${funded.length})`, q: \"funded\" },\n      { v: money(sum(\"intended\", committed)) || \"$0\", l: `Committed, not funded (${committed.length})`, q: \"committed\" },\n      { v: money(sum(\"intended\")) || \"$0\", l: \"Total\" },\n      { v: due.length, l: over ? `Contacts due · ${over} overdue` : \"Contacts due\", q: \"due\", alert: over > 0 },\n    ];\n  }\n  return null;\n}\n\n/* ---- Send to Slack (any saved record) ---- */\nfunction toggleShare() {\n  const head = $(\".drawer .d-head\"); if (!head) return;\n  const open = $(\".share\", head); if (open) return open.remove();\n  const names = CFG.team.map(t => t.name).filter(n => n !== \"AI Agent\");\n  head.insertAdjacentHTML(\"beforeend\", `<div class=\"share\">\n    <div class=\"share-h\">Send this ${esc(K().singular)} to Slack</div>\n    <div class=\"chips\">${names.map(n => `<button type=\"button\" class=\"chip\" data-sh=\"${esc(n)}\" aria-pressed=\"false\">${av(n)}<span>${esc(n)}</span></button>`).join(\"\")}</div>\n    <div class=\"mw-addrow\"><input class=\"input\" data-sh-ch placeholder=\"#channel (optional)\" aria-label=\"Slack channel\"><input class=\"input\" data-sh-note placeholder=\"Add a note (optional)\" aria-label=\"Note\"></div>\n    <div class=\"share-f\"><button type=\"button\" class=\"btn ghost\" data-sh-cancel>Cancel</button><button type=\"button\" class=\"btn primary\" data-sh-send>Send</button></div></div>`);\n  const box = $(\".share\", head);\n  box.onclick = async (e) => {\n    const chip = e.target.closest(\"[data-sh]\");\n    if (chip) return chip.setAttribute(\"aria-pressed\", String(chip.getAttribute(\"aria-pressed\") !== \"true\"));\n    if (e.target.closest(\"[data-sh-cancel]\")) return box.remove();\n    if (!e.target.closest(\"[data-sh-send]\")) return;\n    const people = $$(\"[data-sh][aria-pressed=true]\", box).map(b => b.dataset.sh);\n    const channel = $(\"[data-sh-ch]\", box).value.trim(), note = $(\"[data-sh-note]\", box).value.trim();\n    if (!people.length && !channel) return toast(\"Pick a teammate or type a channel.\", true);\n    const btn = $(\"[data-sh-send]\", box); btn.disabled = true; btn.textContent = \"Sending…\";\n    try { const res = await api(\"POST\", `/api/v2/${S.kind}/${S.openId}/share`, { people, channel, note }); slackToast(res.slack); box.remove(); loadActivity(); }\n    catch (err) { fail(err); btn.disabled = false; btn.textContent = \"Send\"; }\n  };\n  $(\"[data-sh-ch]\", box).onkeydown = $(\"[data-sh-note]\", box).onkeydown = (e) => { if (e.key === \"Enter\") { e.preventDefault(); $(\"[data-sh-send]\", box).click(); } };\n}\n\n/* ---- Overview ---- */\nlet OV_PERIOD = localStorage.getItem(\"cs.period\") || \"week\";\nconst ymdL = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, \"0\")}-${String(d.getDate()).padStart(2, \"0\")}`;\nfunction dayKey(v) {\n  if (!v) return null;\n  const s = String(v);\n  if (/^\\d{4}-\\d{2}-\\d{2}$/.test(s)) return s;\n  if (/^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}(:\\d{2})?$/.test(s)) return s.slice(0, 10);\n  const d = new Date(s); return isNaN(d) ? null : ymdL(d);\n}\nfunction periodInfo(p, back) {\n  const now = new Date(); let a, b;\n  if (p === \"day\") { a = new Date(now.getFullYear(), now.getMonth(), now.getDate() - back); b = a; }\n  else if (p === \"month\") { a = new Date(now.getFullYear(), now.getMonth() - back, 1); b = new Date(now.getFullYear(), now.getMonth() - back + 1, 0); }\n  else { const dow = (now.getDay() + 6) % 7; a = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dow - 7 * back); b = new Date(a.getFullYear(), a.getMonth(), a.getDate() + 6); }\n  const f = (d, o) => d.toLocaleDateString(\"en-US\", o);\n  const range = p === \"day\" ? f(a, { weekday: \"long\", month: \"short\", day: \"numeric\" })\n    : p === \"month\" ? f(a, { month: \"long\", year: \"numeric\" })\n    : `${f(a, { month: \"short\", day: \"numeric\" })} – ${f(b, { month: \"short\", day: \"numeric\" })}`;\n  const short = p === \"month\" ? f(a, { month: \"short\" }) : f(a, { month: \"numeric\", day: \"numeric\" });\n  return { a: ymdL(a), b: ymdL(b), range, short };\n}\nconst PWORD = { day: [\"today\", \"yesterday\"], week: [\"this week\", \"last week\"], month: [\"this month\", \"last month\"] };\nfunction ovCards() {\n  const R = S.rows, rows = (k) => R[k] || [];\n  const flow = (list, key) => (back) => {\n    const { a, b } = periodInfo(OV_PERIOD, back);\n    return list.filter(r => { const k = dayKey(typeof key === \"function\" ? key(r) : r[key]); return k && k >= a && k <= b; }).length;\n  };\n  const leads = rows(\"merchants\").filter(r => !/^(won|lost)$/i.test(r.status || \"\"));\n  const clients = rows(\"clients\").filter(r => !/^churned$/i.test(r.client_status || \"\"));\n  const intLeads = rows(\"integrations\").filter(r => !/^declined$/i.test(r.status || \"\"));\n  const bugsOpen = rows(\"issues\").filter(r => !isResolved(r));\n  const onbOpen = rows(\"onboarding\").filter(r => !isResolved(r));\n  const supOpen = rows(\"support\").filter(r => !isResolved(r));\n  const hot = bugsOpen.filter(r => URG[r.urgency] <= 1).length;\n  const intAdded = flow(rows(\"active_integrations\"), r => r.activated_at || r.created_at);\n  return [\n    { l: \"Leads in pipeline\", v: leads.length, flow: flow(rows(\"merchants\"), \"created_at\"), fl: \"added\", go: [\"merchants\"] },\n    { l: \"Client leads closed\", flow: flow(rows(\"clients\"), \"activated_at\"), go: [\"clients\"], good: 1 },\n    { l: \"Active clients\", v: clients.length, flow: flow(rows(\"clients\"), \"activated_at\"), fl: \"new\", go: [\"clients\"] },\n    { l: \"Addressable fees in pipeline\", v: money(leads.reduce((a, r) => a + feeOf(r).v, 0)) || \"$0\", sub: `${money(clients.reduce((a, r) => a + feeOf(r).v, 0)) || \"$0\"} a year from active clients`, go: [\"merchants\"] },\n    { l: \"Active integrations\", v: rows(\"active_integrations\").length, flow: intAdded, fl: \"added\", go: [\"active_integrations\"] },\n    { l: \"Active integration leads\", v: intLeads.length, flow: flow(rows(\"integrations\"), \"created_at\"), fl: \"added\", go: [\"integrations\"] },\n    { l: \"Integrations added\", flow: intAdded, go: [\"active_integrations\"], good: 1 },\n    { l: \"Bugs unfixed\", v: bugsOpen.length, sub: `${hot} critical or high`, alert: hot > 0, go: [\"issues\", \"open_issues\"] },\n    { l: \"Bugs reported\", flow: flow(rows(\"issues\"), r => r.reported_at || r.created_at), go: [\"issues\"] },\n    { l: \"Bugs fixed\", flow: flow(rows(\"issues\"), \"resolved_at\"), go: [\"issues\", \"resolved\"], good: 1 },\n    { l: \"Onboarding in progress\", v: onbOpen.length, sub: `${onbOpen.filter(r => !yes(r.bank_connected)).length} without a bank connected`, go: [\"onboarding\", \"inprog\"] },\n    { l: \"Onboardings completed\", flow: flow(rows(\"onboarding\"), \"completed_at\"), go: [\"onboarding\"], good: 1 },\n    { l: \"Calls today\", v: (R.calls || []).filter(r => liveCall(r) && QFILTER.today(r)).length, sub: `${(R.calls || []).filter(QFILTER.materials).length} with materials to send`, go: [\"calls\", \"today\"] },\n    { l: \"Support requests open\", v: supOpen.length, flow: flow(rows(\"support\"), r => r.received_at || r.created_at), fl: \"received\", go: [\"support\", \"open_req\"] },\n  ];\n}\nfunction bars(fn) {\n  const vals = [], labels = [];\n  for (let i = 7; i >= 0; i--) { vals.push(fn(i)); labels.push(periodInfo(OV_PERIOD, i).short); }\n  const max = Math.max(1, ...vals), w = 100 / vals.length;\n  return `<svg class=\"ov-bars\" viewBox=\"0 0 100 28\" preserveAspectRatio=\"none\" aria-hidden=\"true\">${vals.map((v, i) => {\n    const h = v ? Math.max(3, (v / max) * 26) : 1.5;\n    return `<rect x=\"${i * w + w * 0.18}\" y=\"${28 - h}\" width=\"${w * 0.64}\" height=\"${h}\" rx=\"1\" class=\"${i === vals.length - 1 ? \"now\" : \"\"}\"><title>${esc(labels[i])}: ${v}</title></rect>`;\n  }).join(\"\")}</svg>`;\n}\nfunction cardHtml(c) {\n  const [now, prev] = PWORD[OV_PERIOD];\n  let value, sub, chart = \"\";\n  if (c.v === undefined) {\n    const cur = c.flow(0), last = c.flow(1);\n    value = cur;\n    const diff = cur - last;\n    sub = `<span class=\"${diff > 0 ? (c.good ? \"up\" : \"\") : diff < 0 ? (c.good ? \"down\" : \"\") : \"\"}\">${diff === 0 ? \"Same as\" : diff > 0 ? `▲ ${diff} vs` : `▼ ${-diff} vs`} ${prev} (${last})</span>`;\n    chart = bars(c.flow);\n  } else {\n    value = c.v;\n    sub = c.sub ? esc(c.sub) : c.flow ? `+${c.flow(0)} ${esc(c.fl)} ${now}` : \"\";\n    if (c.flow) chart = bars(c.flow);\n  }\n  const label = c.v === undefined ? `${c.l} ${now}` : c.l;\n  return `<button type=\"button\" class=\"ov-card${c.alert ? \" alert\" : \"\"}\" data-go=\"${esc(c.go.join(\",\"))}\" title=\"Open ${esc(CFG.kinds[c.go[0]] ? CFG.kinds[c.go[0]].label : \"\")}\">\n    <span class=\"ov-l\">${esc(label)}</span><span class=\"ov-v\">${esc(value)}</span><span class=\"ov-s\">${sub}</span>${chart}</button>`;\n}\nfunction attention() {\n  const out = [], t = today(), R = S.rows, rows = (k) => R[k] || [];\n  const ov = (d) => `${days(t, d)}d overdue`;\n  rows(\"issues\").filter(r => !isResolved(r) && (URG[r.urgency] <= 1 || yes(r.privacy_concern))).forEach(r => out.push({ k: \"issues\", r, t: r.title, s: [r.urgency && `${r.urgency} bug`, yes(r.privacy_concern) && \"data privacy concern\", !teamOf(r).length && \"unassigned\"].filter(Boolean).join(\" · \"), w: URG[r.urgency] ?? 2 }));\n  rows(\"support\").filter(r => !isResolved(r) && (PRIO[r.priority] <= 1 || !teamOf(r).length)).forEach(r => out.push({ k: \"support\", r, t: r.title, s: [r.client, r.priority, !teamOf(r).length && \"unassigned\"].filter(Boolean).join(\" · \"), w: PRIO[r.priority] <= 1 ? 1 : 3 }));\n  for (const k of [\"merchants\", \"clients\"]) rows(k).filter(r => r.next_followup && r.next_followup < t).forEach(r => out.push({ k, r, t: `Follow up with ${r.merchant}`, s: `${ov(r.next_followup)} · ${ownerOfKind(k, r) || \"no owner\"}`, w: 4 }));\n  for (const k of [\"investors\", \"backers\"]) rows(k).filter(r => r.next_contact && r.next_contact < t).forEach(r => out.push({ k, r, t: `Contact ${r.name}`, s: `${ov(r.next_contact)}`, w: 4 }));\n  rows(\"calls\").filter(r => liveCall(r) && QFILTER.materials(r) && (!r.materials_due || r.materials_due <= t)).forEach(r => out.push({ k: \"calls\", r, t: `Send materials: ${r.title}`, s: [r.materials_due && `due ${fmtDate(r.materials_due)}`, [...new Set([...teamOf(r), r.organizer].filter(Boolean))].join(\", \")].filter(Boolean).join(\" · \"), w: 2 }));\n  rows(\"calls\").filter(r => liveCall(r) && (callSpan(r) || [0])[0] >= MINS(t)).forEach(r => { const s = callSpan(r); const bad = [...new Set([...teamOf(r), r.organizer].filter(Boolean))].filter(n => busyReason(n, s, r.id)); if (bad.length) out.push({ k: \"calls\", r, t: r.title, s: `${bad.join(\", \")} not available · ${fmtDate(String(r.start_at).slice(0, 10))} ${hhmm(r.start_at)}`, w: 2 }); });\n  for (const [k, kd] of Object.entries(CFG.kinds)) {\n    if (!kd.fields.some(f => f.k === \"deadline\")) continue;\n    rows(k).filter(r => r.deadline && r.deadline < t && !isResolved(r) && !/^(signed|answered|sent to client|emailed|declined|voided|canceled|won|lost)$/i.test(r.status || \"\"))\n      .forEach(r => out.push({ k, r, t: titleOf(k, r), s: `deadline ${ov(r.deadline)} · ${ownerOfKind(k, r) || teamOf(r).join(\", \") || \"no owner\"}`, w: 3 }));\n  }\n  rows(\"questions\").filter(r => /^open$/i.test(r.status || \"Open\") && !r.routed_to).forEach(r => out.push({ k: \"questions\", r, t: r.question, s: \"question nobody's been asked to answer\", w: 2 }));\n  rows(\"tasks\").filter(r => !isResolved(r) && r.due_date && r.due_date < t).forEach(r => out.push({ k: \"tasks\", r, t: r.task, s: `${ov(r.due_date)} · ${teamOf(r).join(\", \") || \"open for pickup\"}`, w: 4 }));\n  rows(\"onboarding\").filter(r => !isResolved(r) && r.target_date && r.target_date < t).forEach(r => out.push({ k: \"onboarding\", r, t: `${r.client} go-live`, s: `${ov(r.target_date)}${yes(r.bank_connected) ? \"\" : \" · bank not connected\"}`, w: 3 }));\n  return out.sort((a, b) => a.w - b.w);\n}\nfunction ownerOfKind(k, r) { const ok = (CFG.kinds[k] || {}).ownerKey; return ok ? r[ok] : k === \"merchants\" ? r.rep : r.added_by; }\nfunction myWork() {\n  const me = S.me.name, t = today(), soon = ymdL(new Date(Date.now() + 7 * 864e5)), out = [], R = S.rows, rows = (k) => R[k] || [];\n  const mine = (k, r) => teamOf(r).includes(me) || ownerOfKind(k, r) === me;\n  const dueTxt = (d) => !d ? \"\" : d < t ? `${days(t, d)}d overdue` : d === t ? \"due today\" : `due ${fmtDate(d)}`;\n  rows(\"tasks\").filter(r => !isResolved(r) && teamOf(r).includes(me)).forEach(r => out.push({ k: \"tasks\", r, t: r.task, s: dueTxt(r.due_date) || r.status, d: r.due_date }));\n  rows(\"issues\").filter(r => !isResolved(r) && teamOf(r).includes(me)).forEach(r => out.push({ k: \"issues\", r, t: r.title, s: `${r.urgency || \"\"} bug`.trim(), d: \"0\" + (URG[r.urgency] ?? 4) }));\n  rows(\"support\").filter(r => !isResolved(r) && teamOf(r).includes(me)).forEach(r => out.push({ k: \"support\", r, t: r.title, s: [r.client, r.priority].filter(Boolean).join(\" · \"), d: \"1\" }));\n  rows(\"onboarding\").filter(r => !isResolved(r) && mine(\"onboarding\", r)).forEach(r => out.push({ k: \"onboarding\", r, t: `Onboard ${r.client}`, s: [dueTxt(r.target_date), !yes(r.bank_connected) && \"bank not connected\"].filter(Boolean).join(\" · \") || r.status, d: r.target_date }));\n  for (const k of [\"merchants\", \"clients\"]) rows(k).filter(r => r.next_followup && r.next_followup <= soon && mine(k, r)).forEach(r => out.push({ k, r, t: `Follow up with ${r.merchant}`, s: dueTxt(r.next_followup), d: r.next_followup }));\n  for (const k of [\"investors\", \"backers\"]) rows(k).filter(r => r.next_contact && r.next_contact <= soon && mine(k, r)).forEach(r => out.push({ k, r, t: `Contact ${r.name}`, s: dueTxt(r.next_contact), d: r.next_contact }));\n  rows(\"calls\").filter(r => liveCall(r) && (teamOf(r).includes(me) || r.organizer === me)).forEach(r => { const s = callSpan(r); if (!s || s[0] < MINS(t) || s[0] > MINS(soon)) return; out.push({ k: \"calls\", r, t: r.title, s: `${fmtDate(String(r.start_at).slice(0, 10))}, ${hhmm(r.start_at)}${QFILTER.materials(r) ? \" · materials not sent\" : \"\"}`, d: String(r.start_at).slice(0, 10) }); });\n  const seenD = new Set(out.map(x => x.k + x.r.id));\n  for (const [k, kd] of Object.entries(CFG.kinds)) {\n    if (!kd.fields.some(f => f.k === \"deadline\")) continue;\n    rows(k).filter(r => r.deadline && r.deadline <= soon && !isResolved(r) && !/^(signed|answered|sent to client|emailed|declined|voided|canceled)$/i.test(r.status || \"\") && mine(k, r) && !seenD.has(k + r.id))\n      .forEach(r => { seenD.add(k + r.id); out.push({ k, r, t: titleOf(k, r), s: `deadline ${dueTxt(r.deadline)}`, d: r.deadline }); });\n  }\n  rows(\"questions\").filter(r => /^open$/i.test(r.status || \"Open\") && r.routed_to === me && !seenD.has(\"questions\" + r.id)).forEach(r => out.push({ k: \"questions\", r, t: r.question, s: `question from ${r.raised_by || \"the team\"}`, d: r.deadline || \"1\" }));\n  if (isApproverC()) for (const k of [\"library\", \"compliance\"]) rows(k).filter(r => needsAppr(k, r) && (!r.approval || /pending/i.test(r.approval))).forEach(r => out.push({ k, r, t: `Approve: ${titleOf(k, r)}`, s: `${kindLabel(k)} · waiting for your sign-off`, d: \"0\" }));\n  rows(\"features\").filter(r => !isResolved(r) && teamOf(r).includes(me)).forEach(r => out.push({ k: \"features\", r, t: r.name, s: [r.status, r.target_date && `target ${fmtDate(r.target_date)}`].filter(Boolean).join(\" · \"), d: r.target_date }));\n  return out.sort((a, b) => String(a.d || \"9999\").localeCompare(String(b.d || \"9999\")));\n}\nconst itemHtml = (x, tone) => `<button type=\"button\" class=\"ov-item\" data-go-k=\"${esc(x.k)}\" data-go-id=\"${x.r.id}\"><span class=\"ov-dot\" data-tone=\"${tone}\"></span><span class=\"ov-t\">${esc(x.t || \"Untitled\")}<small>${esc(x.s || \"\")}</small></span><span class=\"ov-k\">${esc(CFG.kinds[x.k].label)}</span></button>`;\nconst QUICK_ADD = [[\"_book\", \"Request a meeting\"], [\"_busy\", \"I'm not free…\"], [\"calls\", \"Schedule a call\"], [\"questions\", \"Flag a question\"], [\"documents\", \"Document to send\"], [\"merchants\", \"New merchant lead\"], [\"support\", \"Log a support request\"], [\"issues\", \"Report a bug\"], [\"features\", \"Request a feature\"], [\"tasks\", \"Add a task\"]];\nconst greeting = () => { const h = new Date().getHours(); return h < 12 ? \"Good morning\" : h < 17 ? \"Good afternoon\" : \"Good evening\"; };\nfunction renderOverview() {\n  $$(\".nav[data-kind], .tab[data-kind]\").forEach(b => b.setAttribute(\"aria-current\", String(b.dataset.kind === \"overview\")));\n  for (const kk of Object.keys(CFG.kinds)) { const c = $(`[data-count=\"${kk}\"]`); if (c) c.textContent = S.loaded ? navCount(kk) : \"\"; }\n  document.title = \"Overview | ChargeSecured\";\n  $(\".toolbar\").hidden = true;\n  const P = periodInfo(OV_PERIOD, 0);\n  $(\".head\").innerHTML = `\n    <div class=\"title-row\">\n      <button class=\"icon-btn menu-btn\" aria-label=\"Open menu\">${I.menu}</button>\n      <div><h1>Overview</h1><div class=\"sub\">${esc(greeting())}, ${esc(S.me.name)}. Showing ${esc(PWORD[OV_PERIOD][0])}: ${esc(P.range)}</div></div>\n      <div class=\"actions\">\n        <div class=\"seg\" role=\"group\" aria-label=\"Period\">${[[\"day\", \"Daily\"], [\"week\", \"Weekly\"], [\"month\", \"Monthly\"]].map(([v, l]) => `<button data-period=\"${v}\" aria-pressed=\"${OV_PERIOD === v}\">${l}</button>`).join(\"\")}</div>\n        <button class=\"btn\" data-meet title=\"Request a meeting with a teammate\">Request a meeting</button>\n        <button class=\"btn hide-sm\" data-slack=\"mylist\" title=\"DM yourself everything assigned to you and due soon\">Send me my list</button>\n        <button class=\"btn primary\" data-slack=\"overview\" title=\"Post these numbers to the team's Slack channel\">Post to Slack</button>\n      </div>\n    </div>\n    <div style=\"height:18px\"></div>`;\n  $(\".head .menu-btn\").onclick = () => $(\".rail\").classList.toggle(\"open\");\n  $(\".head [data-meet]\").onclick = () => openBooking();\n  $$(\".head [data-period]\").forEach(b => b.onclick = () => { OV_PERIOD = b.dataset.period; localStorage.setItem(\"cs.period\", OV_PERIOD); renderOverview(); });\n  $$(\".head [data-slack]\").forEach(b => b.onclick = async () => {\n    b.disabled = true;\n    try { const res = await api(\"POST\", `/api/v2/slack/${b.dataset.slack}`, { period: OV_PERIOD }); toast(`Sent to ${res.sentTo}`); }\n    catch (e) { fail(e); } finally { b.disabled = false; }\n  });\n  const el = $(\".content\");\n  if (!S.loaded) { el.innerHTML = `<div class=\"loading\">Loading…</div>`; return; }\n  const att = attention(), work = myWork();\n  el.innerHTML = `<div class=\"ov\">${installHint()}\n    <div class=\"ov-quick\"><span class=\"ov-qh\">Quick add</span>${QUICK_ADD.filter(([k]) => k[0] === \"_\" || CFG.kinds[k]).map(([k, l]) => `<button type=\"button\" class=\"btn sm\" data-new=\"${k}\">+ ${esc(l)}</button>`).join(\"\")}</div>\n    ${exportsHtml()}\n    ${inboxHtml()}\n    <div class=\"ov-grid\">${locCards().map(c => c.html).join(\"\")}${ovCards().filter(c => c.go.every((g, i) => i > 0 || CFG.kinds[g])).map(cardHtml).join(\"\")}</div>\n    <div class=\"ov-cols\">\n      <section class=\"ov-panel\"><h2>Needs attention <span>${att.length || \"\"}</span></h2>${att.length ? att.slice(0, 12).map(x => itemHtml(x, x.w <= 1 ? \"red\" : x.w <= 3 ? \"amber\" : \"blue\")).join(\"\") + (att.length > 12 ? `<p class=\"ov-more\">+${att.length - 12} more</p>` : \"\") : `<p class=\"ov-empty\">Nothing urgent. 🎉</p>`}</section>\n      <section class=\"ov-panel\"><h2>My work <span>${work.length || \"\"}</span></h2>${work.length ? work.slice(0, 12).map(x => itemHtml(x, \"blue\")).join(\"\") + (work.length > 12 ? `<p class=\"ov-more\">+${work.length - 12} more</p>` : \"\") : `<p class=\"ov-empty\">Nothing assigned to you or due this week.</p>`}</section>\n    </div>${reportHtml()}</div>`;\n  if (S.me && S.me.admin && (!S.report[S.reportWeek] || Date.now() - S.report[S.reportWeek].at > 10000)) loadReport(S.reportWeek).then(() => { if (S.kind === \"overview\") renderOverview(); });\n  bindInbox(el); bindReport(el); bindExports(el);\n  if (S.scrollReport) { S.scrollReport = false; setTimeout(() => { const r = $(\"#report\"); r && r.scrollIntoView({ block: \"start\" }); }, 60); }\n  el.onclick = (e) => {\n    if (e.target.closest(\"[data-hint-x]\")) { localStorage.setItem(\"cs.installHint\", \"1\"); return renderOverview(); }\n    const lc = e.target.closest(\"[data-loc]\"); if (lc) return openLocations(lc.dataset.loc);\n    const n = e.target.closest(\"[data-new]\");\n    if (n && n.dataset.new === \"_book\") return openBooking();\n    if (n && n.dataset.new === \"_busy\") return openBusy();\n    if (n) { switchKind(n.dataset.new); return openRecord(\"new\"); }\n    const it = e.target.closest(\"[data-go-k]\"); if (it) return goTo(it.dataset.goK, Number(it.dataset.goId));\n    const c = e.target.closest(\"[data-go]\");\n    if (c) { const [k, q] = c.dataset.go.split(\",\"); if (!CFG.kinds[k]) return; switchKind(k); if (q) { S.quick = q; renderMain(); } }\n  };\n}\n\n/* ---------------- V5: Schedule + Availability ---------------- */\nconst DAYM = 1440;\nconst MINS = (s) => {\n  const m = /^(\\d{4})-(\\d{2})-(\\d{2})(?:[T ](\\d{2}):(\\d{2}))?/.exec(String(s || \"\"));\n  return m ? Math.floor(Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)) / 60000) : null;\n};\nconst fromMins = (n) => new Date(n * 60000);\nconst hhmm = (s) => { const t = String(s || \"\").slice(11, 16); if (!/^\\d{2}:\\d{2}$/.test(t)) return \"\"; const h = +t.slice(0, 2); return `${((h + 11) % 12) + 1}:${t.slice(3)} ${h < 12 ? \"AM\" : \"PM\"}`; };\nconst callSpan = (c) => { const s = MINS(c.start_at); return s === null ? null : [s, s + (Number(c.duration) || 30)]; };\nconst overlaps = (a, b) => a && b && a[0] < b[1] && b[0] < a[1];\nconst liveCall = (c) => !/^(canceled|rescheduled)$/i.test(c.status || \"\");\nfunction blockSpans(b, winA, winB) {\n  const allDay = yes(b.all_day);\n  let s = MINS(b.start_at), e = MINS(b.end_at);\n  if (s === null && e === null) return [];\n  if (s === null) s = e; if (e === null) e = s;\n  if (allDay) { s = Math.floor(s / DAYM) * DAYM; e = Math.floor(e / DAYM) * DAYM + DAYM; }\n  if (e <= s) e = s + (allDay ? DAYM : 30);\n  if (!/week/i.test(String(b.repeat || \"\"))) return [[s, e]];\n  const week = 7 * DAYM, len = Math.min(e - s, week), out = [];\n  let first = s + Math.floor((winA - s) / week) * week;\n  if (first > winA) first -= week;\n  for (let t = first; t <= winB + week; t += week) { if (t + len > winA && t < winB) out.push([t, t + len]); if (out.length > 8) break; }\n  return out;\n}\n// Why someone can't make a call: their own time block first, then another call they're on.\nfunction busyReason(name, span, selfId) {\n  if (!span) return null;\n  const b = (S.rows.availability || []).find(x => String(x.person) === name && blockSpans(x, span[0] - DAYM, span[1] + DAYM).some(s => overlaps(s, span)));\n  if (b) return { why: b.kind || \"Busy\", detail: b.note || \"\", k: \"availability\", id: b.id };\n  const c = (S.rows.calls || []).find(x => x.id !== selfId && liveCall(x) && (String(x.organizer) === name || teamOf(x).includes(name)) && overlaps(callSpan(x), span));\n  if (c) return { why: \"On another call\", detail: c.title || \"\", k: \"calls\", id: c.id };\n  return null;\n}\nconst draftSpan = () => {\n  const r = { ...S.base, ...S.draft };\n  const s = MINS(r.start_at);\n  return s === null ? null : [s, s + (Number(r.duration) || 30)];\n};\nconst zoomOf = (r) => safeUrl(r.zoom_url);\nconst joinBtn = (r, cls) => zoomOf(r) ? `<a class=\"btn ${cls || \"sm\"}\" href=\"${esc(zoomOf(r))}\" target=\"_blank\" rel=\"noopener noreferrer\" data-join>Join Zoom ↗</a>` : \"\";\nconst whenCell = (r) => r.start_at ? `<span class=\"cell2\"><span>${esc(fmtDate(String(r.start_at).slice(0, 10)))}</span><span class=\"subline\">${esc(hhmm(r.start_at))}${r.duration ? ` · ${esc(r.duration)} min` : \"\"}</span></span>` : dash;\n\nObject.assign(QUICK, {\n  calls: [[\"upcoming\", \"Upcoming\"], [\"today\", \"Today\"], [\"week\", \"This week\"], [\"mine\", \"Mine\"], [\"materials\", \"Materials to send\"], [\"all\", \"All\"]],\n  availability: [[\"upcoming\", \"Current & upcoming\"], [\"mine\", \"Mine\"], [\"all\", \"All\"]],\n});\nObject.assign(QFILTER, {\n  upcoming: (r) => {\n    const end = S.kind === \"availability\" ? (blockSpans(r, MINS(today()), MINS(today()) + 400 * DAYM).slice(-1)[0] || [0, 0])[1] : (callSpan(r) || [0, 0])[1];\n    return end >= MINS(today());\n  },\n  today: (r) => String(r.start_at || \"\").slice(0, 10) === today(),\n  week: (r) => { const s = MINS(r.start_at); const a = MINS(today()); return s !== null && s >= a && s < a + 7 * DAYM; },\n  materials: (r) => String(r.materials_needed || \"\").trim() && !yes(r.materials_sent) && !/^(canceled|completed)$/i.test(r.status || \"\"),\n});\nObject.assign(EXTRA_FILTER, { calls: [\"call_type\", \"Type\"], availability: null });\nObject.assign(DEFAULTS, {\n  calls: () => {\n    const d = new Date(Date.now() + 864e5); d.setMinutes(0, 0, 0); d.setHours(10);\n    return { status: \"Scheduled\", organizer: S.me.name, duration: \"30\", start_at: ymdL(d) + \"T10:00\", materials_sent: \"No\" };\n  },\n  availability: () => {\n    const d = new Date(); d.setMinutes(0, 0, 0); d.setHours(9);\n    return { person: S.me.name, kind: \"Busy\", all_day: \"No\", repeat: \"Does not repeat\", start_at: ymdL(d) + \"T09:00\", end_at: ymdL(d) + \"T10:00\" };\n  },\n});\nPAL_SUB.calls = (r) => [fmtDate(String(r.start_at || \"\").slice(0, 10)), hhmm(r.start_at), r.organizer].filter(Boolean).join(\" · \");\nPAL_SUB.availability = (r) => [r.person, r.kind, fmtDate(String(r.start_at || \"\").slice(0, 10))].filter(Boolean).join(\" · \");\nObject.assign(SUBLINE, {\n  calls: (r) => [fmtDate(String(r.start_at || \"\").slice(0, 10)), hhmm(r.start_at), r.call_type].filter(Boolean).join(\" · \"),\n  availability: (r) => [r.person, r.kind].filter(Boolean).join(\" · \"),\n});\nObject.assign(CARD_META, {\n  calls: (r) => `<span>${esc(hhmm(r.start_at) || \"No time\")}</span>` + (teamOf(r).length ? teamAvs(teamOf(r)) : \"\"),\n  availability: (r) => `<span>${esc(fmtDate(String(r.start_at || \"\").slice(0, 10)))}</span>`,\n});\nObject.assign(FACTS, {\n  calls: (r) => {\n    const span = callSpan(r), clash = span ? [...new Set([...teamOf(r), r.organizer].filter(Boolean))].filter(n => busyReason(n, span, r.id)) : [];\n    return [stagePill(r.status), r.start_at ? `<span>${esc(fmtDate(String(r.start_at).slice(0, 10)))}, ${esc(hhmm(r.start_at))}${r.duration ? ` · ${esc(r.duration)} min` : \"\"}</span>` : `<span class=\"warn\">No time set</span>`,\n      r.organizer ? `<span title=\"Running the call\">${person(r.organizer)}</span>` : \"\", r.call_type ? `<span>${esc(r.call_type)}</span>` : \"\", teamOf(r).length ? rsvpAvs(r) : \"\", rsvpLine(r),\n      clash.length ? `<span class=\"warn\">⚠ ${esc(clash.join(\", \"))} not available</span>` : \"\",\n      String(r.materials_needed || \"\").trim() && !yes(r.materials_sent) ? `<span class=\"warn\">Materials not sent</span>` : \"\",\n      joinBtn(r)].filter(Boolean).join(\"\");\n  },\n  availability: (r) => [r.person ? person(r.person) : \"\", `<span class=\"stage\">${esc(r.kind || \"Busy\")}</span>`,\n    r.start_at ? `<span>${esc(fmtDate(String(r.start_at).slice(0, 10)))}${yes(r.all_day) ? \" · all day\" : \", \" + esc(hhmm(r.start_at))}</span>` : \"\",\n    /week/i.test(r.repeat || \"\") ? `<span>Every week</span>` : \"\"].filter(Boolean).join(\"\"),\n});\nfunction columnsV5() {\n  const name = (main, sub) => `<span class=\"cell2\"><span class=\"name\">${esc(main || \"Untitled\")}</span><span class=\"subline\">${esc(sub || \"\")}</span></span>`;\n  if (S.kind === \"calls\") return [\n    { k: \"start_at\", l: \"When\", r: whenCell },\n    { k: \"title\", l: \"Call\", r: r => name(r.title, [r.call_type, describeMulti(\"links\", r.links)].filter(Boolean).join(\" · \")) },\n    { k: \"status\", l: \"Status\", r: r => stagePill(r.status) },\n    { k: \"organizer\", l: \"Runs it\", r: r => person(r.organizer) },\n    { k: \"_team\", l: \"On the call\", r: r => { const t = teamOf(r); if (!t.length) return dash; const span = callSpan(r); const bad = t.filter(n => busyReason(n, span, r.id)); return rsvpAvs(r) + (bad.length ? ` <span class=\"warn\" title=\"${esc(bad.join(\", \"))} not available\">⚠</span>` : \"\"); } },\n    { k: \"_rsvp\", l: \"Confirmed\", r: r => rsvpLine(r) || dash },\n    { k: \"_materials\", l: \"Materials\", r: r => !String(r.materials_needed || \"\").trim() ? dash : yes(r.materials_sent) ? \"Sent ✓\" : `<span class=\"warn\">${esc(r.materials_due ? \"By \" + fmtDate(r.materials_due) : \"Not sent\")}</span>` },\n    { k: \"zoom_url\", l: \"Zoom\", r: r => zoomOf(r) ? `<a href=\"${esc(zoomOf(r))}\" target=\"_blank\" rel=\"noopener noreferrer\">Join ↗</a>` : dash },\n  ];\n  if (S.kind === \"availability\") return [\n    { k: \"person\", l: \"Who\", r: r => person(r.person) },\n    { k: \"kind\", l: \"Type\", r: r => stagePill(r.kind) },\n    { k: \"start_at\", l: \"From\", r: r => r.start_at ? `<span class=\"cell2\"><span>${esc(fmtDate(String(r.start_at).slice(0, 10)))}</span><span class=\"subline\">${esc(yes(r.all_day) ? \"All day\" : hhmm(r.start_at))}</span></span>` : dash },\n    { k: \"end_at\", l: \"Until\", r: r => r.end_at ? `<span class=\"cell2\"><span>${esc(fmtDate(String(r.end_at).slice(0, 10)))}</span><span class=\"subline\">${esc(yes(r.all_day) ? \"All day\" : hhmm(r.end_at))}</span></span>` : dash },\n    { k: \"repeat\", l: \"Repeats\", r: r => /week/i.test(r.repeat || \"\") ? \"Every week\" : dash },\n    { k: \"note\", l: \"Note\", r: r => snippet(r.note) },\n  ];\n  return null;\n}\nfunction kpisV5(rows) {\n  const a = MINS(today());\n  if (S.kind === \"calls\") {\n    const live = rows.filter(liveCall), up = live.filter(r => (callSpan(r) || [0])[0] >= a);\n    const todays = live.filter(QFILTER.today), owed = rows.filter(QFILTER.materials);\n    const clash = up.filter(r => { const s = callSpan(r); return [...new Set([...teamOf(r), r.organizer].filter(Boolean))].some(n => busyReason(n, s, r.id)); }).length;\n    return [\n      { v: todays.length, l: \"Calls today\", q: \"today\" },\n      { v: up.filter(r => (callSpan(r) || [0])[0] < a + 7 * DAYM).length, l: \"Next 7 days\", q: \"week\" },\n      { v: up.filter(r => teamOf(r).includes(S.me.name) || r.organizer === S.me.name).length, l: \"Mine coming up\", q: \"mine\" },\n      { v: owed.length, l: \"Materials to send\", q: \"materials\", alert: owed.length > 0 },\n      { v: clash, l: \"With a clash\", alert: clash > 0 },\n    ];\n  }\n  if (S.kind === \"availability\") {\n    const cur = rows.filter(QFILTER.upcoming);\n    const free = CFG.team.map(t => t.name).filter(n => n !== \"AI Agent\" && !busyReason(n, [MINS(today() + \"T09:00\"), MINS(today() + \"T18:00\")], 0)).length;\n    return [\n      { v: cur.length, l: \"Current & upcoming blocks\", q: \"upcoming\" },\n      { v: rows.filter(r => r.person === S.me.name && QFILTER.upcoming(r)).length, l: \"Mine\", q: \"mine\" },\n      { v: free, l: \"Free all day today\" },\n    ];\n  }\n  return null;\n}\n\n/* ---- Attendee picker with live free/busy ---- */\nMW.attendees = (f, val) => {\n  const on = new Set(teamOf({ team: val })), span = draftSpan();\n  const names = [...new Set([...CFG.team.map(t => t.name).filter(n => n !== \"AI Agent\"), ...on])];\n  const rows = names.map(n => ({ n, b: span ? busyReason(n, span, S.openId === \"new\" ? 0 : S.openId) : null }));\n  rows.sort((x, y) => (x.b ? 1 : 0) - (y.b ? 1 : 0) || x.n.localeCompare(y.n));\n  const rs = S.openId !== \"new\" && S.base && S.base.id ? new Map(rsvpOf(S.base).map(x => [x.n, x.st])) : new Map();\n  const chip = (x) => `<button type=\"button\" class=\"chip${x.b ? \" busy\" : \" free\"}${rs.get(x.n) === \"Accepted\" && on.has(x.n) ? \" going\" : \"\"}\" data-mw-tog=\"${esc(x.n)}\" aria-pressed=\"${on.has(x.n)}\"${x.b ? ` data-busy=\"${esc(x.b.why)}${x.b.detail ? \": \" + esc(x.b.detail) : \"\"}\" title=\"${esc(x.n)} is not available — ${esc(x.b.why)}${x.b.detail ? \": \" + esc(x.b.detail) : \"\"}\"` : ` title=\"${esc(x.n)} is free\"`}>${av(x.n)}<span>${esc(x.n)}</span><small>${on.has(x.n) && rs.get(x.n) === \"Accepted\" ? \"Going ✓\" : on.has(x.n) && /^(unavailable|suggested)$/i.test(rs.get(x.n) || \"\") ? \"Can't make it\" : on.has(x.n) && rs.has(x.n) && S.base.organizer !== x.n ? \"No answer yet\" : x.b ? esc(x.b.why) : \"Free\"}</small></button>`;\n  const picked = rows.filter(x => on.has(x.n) && x.b);\n  return `<div class=\"mw\" data-mw=\"team\">${mwHidden(f, val)}\n    <div class=\"avail-h\">${span ? `Who's free at <b>${esc(fmtDate(String(({ ...S.base, ...S.draft }).start_at || \"\").slice(0, 10)))}, ${esc(hhmm(({ ...S.base, ...S.draft }).start_at))}</b>` : `<span class=\"warn\">Set the date and time to see who's free</span>`}</div>\n    <div class=\"chips avail\">${rows.map(chip).join(\"\")}</div>\n    ${picked.length ? `<div class=\"avail-warn\">⚠ ${esc(picked.map(x => `${x.n} (${x.b.why})`).join(\", \"))} ${picked.length === 1 ? \"is\" : \"are\"} not available. They'll still be added, and ${esc(({ ...S.base, ...S.draft }).organizer || \"the organizer\")} gets a Slack heads-up when you save.</div>` : \"\"}</div>`;\n};\n\n/* ---- Schedule view: the week laid out day by day ---- */\nconst VIEWS = { calls: [[\"schedule\", \"Schedule\"], [\"table\", \"Table\"], [\"board\", \"Board\"]], availability: [[\"schedule\", \"Schedule\"], [\"table\", \"Table\"]] };\nconst viewKey = () => \"cs.view.\" + S.kind;\nfunction getView() {\n  const allowed = (VIEWS[S.kind] || [[\"table\", \"Table\"], [\"board\", \"Board\"]]).map(v => v[0]);\n  const want = localStorage.getItem(viewKey()) || (VIEWS[S.kind] ? allowed[0] : S.view);\n  return allowed.includes(want) ? want : allowed[0];\n}\nconst dayLabel = (key) => {\n  const t = today(), d = days(key, t);\n  const txt = new Date(key + \"T12:00:00\").toLocaleDateString(\"en-US\", { weekday: \"long\", month: \"short\", day: \"numeric\" });\n  return d === 0 ? `Today · ${txt}` : d === 1 ? `Tomorrow · ${txt}` : d === -1 ? `Yesterday · ${txt}` : txt;\n};\nfunction renderSchedule(el, rows) {\n  const cal = S.kind === \"calls\";\n  const groups = new Map();\n  const undated = [];\n  for (const r of rows) {\n    if (!r.start_at) { undated.push(r); continue; }\n    const k = String(r.start_at).slice(0, 10);\n    if (!groups.has(k)) groups.set(k, []);\n    groups.get(k).push(r);\n  }\n  const keys = [...groups.keys()].sort();\n  for (const k of keys) groups.get(k).sort((a, b) => String(a.start_at).localeCompare(String(b.start_at)));\n  const item = (r) => {\n    if (!cal) return `<button type=\"button\" class=\"sch-row\" data-id=\"${r.id}\">\n      <span class=\"sch-time\">${esc(yes(r.all_day) ? \"All day\" : hhmm(r.start_at))}${/week/i.test(r.repeat || \"\") ? `<small>every week</small>` : r.end_at ? `<small>to ${esc(yes(r.all_day) ? fmtDate(String(r.end_at).slice(0, 10)) : hhmm(r.end_at))}</small>` : \"\"}</span>\n      <span class=\"sch-main\"><span class=\"name\">${esc(r.note || r.kind || \"Busy\")}</span><span class=\"subline\">${esc(r.person || \"\")}${r.note && r.kind ? \" · \" + esc(r.kind) : \"\"}</span></span>\n      <span class=\"sch-side\">${av(r.person)}</span></button>`;\n    const span = callSpan(r), team = [...new Set([...teamOf(r), r.organizer].filter(Boolean))];\n    const bad = team.filter(n => busyReason(n, span, r.id));\n    const end = span ? hhmm(ymdL(fromMins(span[1])) + \"T\" + String(fromMins(span[1]).getUTCHours()).padStart(2, \"0\") + \":\" + String(fromMins(span[1]).getUTCMinutes()).padStart(2, \"0\")) : \"\";\n    return `<button type=\"button\" class=\"sch-row${/^canceled$/i.test(r.status || \"\") ? \" off\" : \"\"}\" data-id=\"${r.id}\">\n      <span class=\"sch-time\">${esc(hhmm(r.start_at))}<small>${esc(end ? \"to \" + end : (r.duration ? r.duration + \" min\" : \"\"))}</small></span>\n      <span class=\"sch-main\"><span class=\"name\">${esc(r.title || \"Call\")}</span><span class=\"subline\">${esc([r.call_type, describeMulti(\"links\", r.links), describeMulti(\"contacts\", r.guests)].filter(Boolean).join(\" · \"))}</span>\n        ${bad.length ? `<span class=\"warn sch-flag\">⚠ ${esc(bad.join(\", \"))} not available</span>` : \"\"}\n        ${QFILTER.materials(r) ? `<span class=\"warn sch-flag\">Materials not sent${r.materials_due ? ` · due ${esc(fmtDate(r.materials_due))}` : \"\"}</span>` : \"\"}</span>\n      <span class=\"sch-side\">${stagePill(r.status)}${team.length ? rsvpAvs(r) : \"\"}${joinBtn(r)}</span>${rsvpLine(r) ? `<span class=\"sch-rsvp\">${rsvpLine(r)}</span>` : \"\"}</button>`;\n  };\n  el.innerHTML = `<div class=\"sch\">\n    ${undated.length ? `<section class=\"sch-day\"><h3>No date yet</h3>${undated.map(item).join(\"\")}</section>` : \"\"}\n    ${keys.map(k => `<section class=\"sch-day${k === today() ? \" now\" : \"\"}\"><h3>${esc(dayLabel(k))}<span>${groups.get(k).length}</span></h3>${groups.get(k).map(item).join(\"\")}</section>`).join(\"\")}\n  </div>`;\n  el.onclick = (e) => {\n    if (e.target.closest(\"[data-join]\")) return;\n    const b = e.target.closest(\".sch-row\"); if (b) openRecord(Number(b.dataset.id));\n  };\n}\n\n/* ---------------- V6 ---------------- */\nS.assign = []; S.conn = {}; S.weekOff = 0;\nconst isPhone = () => matchMedia(\"(max-width: 700px)\").matches;\nconst liveDir = () => (S.rows.directory || []).filter(r => r.name && !/^no$/i.test(r.active || \"\"));\nconst teamNames = () => [...new Set([...CFG.team.map(t => t.name).filter(n => n !== \"AI Agent\"), ...liveDir().map(r => String(r.name).trim())])];\nconst memberOf = (n) => { const t = CFG.team.find(x => x.name === n), d = liveDir().find(x => x.name === n); return d ? { ...(t || {}), name: d.name, full_name: d.full_name || \"\", title: d.title || \"\", email: d.email || \"\", phone: d.phone || \"\", color: (t && t.color) || d.color } : (t || {}); };\nconst fullName = (n) => memberOf(n).full_name || n;\nconst kindLabel = (k) => (CFG.kinds[k] || {}).label || k;\nconst recOf = (k, id) => { const hit = findAnywhere(k, id); return hit ? hit[1] : (S.rows[k] || []).find(x => x.id === id); };\nconst titleOf = (k, r) => r ? (r[(CFG.kinds[k] || {}).title] || \"Untitled\") : \"Deleted record\";\nconst whenOf = (k, r) => !r ? \"\" : k === \"calls\" ? (r.start_at ? `${fmtDate(String(r.start_at).slice(0, 10))}, ${hhmm(r.start_at)}` : \"\") : (r.due_date || r.deadline) ? `due ${fmtDate(r.due_date || r.deadline)}` : \"\";\nconst fmtWhenC = (k, v) => !v ? \"\" : /T\\d{2}:\\d{2}/.test(v) ? `${fmtDate(String(v).slice(0, 10))}, ${hhmm(v)}` : fmtDate(v);\nfor (const [k, l] of [[\"calls\", \"Call\"], [\"investors\", \"Investor prospect\"], [\"backers\", \"Investor\"]]) if (!LINK_KINDS.some(x => x[0] === k)) LINK_KINDS.push([k, l]);\nObject.assign(SIBLING, { investors: \"backers\", backers: \"investors\" });\n\n/* ---- Modal ---- */\nfunction modal(html, mount, opts = {}) {\n  if (!opts.stack) $$(\".modal\").forEach(x => x.remove());\n  document.body.insertAdjacentHTML(\"beforeend\", `<div class=\"modal${opts.stack ? \" stacked\" : \"\"}\" role=\"dialog\" aria-modal=\"true\"><div class=\"modal-box\">${html}</div></div>`);\n  const all = $$(\".modal\"), m = all[all.length - 1];\n  m.addEventListener(\"mousedown\", (e) => { if (e.target === m) closeModal(); });\n  mount && mount($(\".modal-box\", m));\n  const f = $(\".modal-box [autofocus]\", m) || $(\".modal-box input, .modal-box select\", m); f && setTimeout(() => f.focus(), 30);\n}\nfunction closeModal() { const all = $$(\".modal\"); all.length && all[all.length - 1].remove(); }\ndocument.addEventListener(\"keydown\", (e) => { if (e.key === \"Escape\" && $(\".modal\")) { e.stopPropagation(); e.preventDefault(); closeModal(); } }, true);\n\n/* ---- Assignments: answer, and see answers ---- */\nasync function loadAssign() { try { S.assign = (await api(\"GET\", \"/api/v2/x/assign\")).items || []; } catch { S.assign = S.assign || []; } }\nconst recDone = (r) => !r || isResolved(r) || /^(canceled|completed|answered|sent to client|signed|emailed|declined|voided)$/i.test(r.status || \"\");\nconst myPending = () => S.assign.filter(a => a.person === S.me.name && a.status === \"Pending\" && a.assigned_by && a.assigned_by !== S.me.name)\n  .filter(a => !recDone(recOf(a.kind, a.record_id)));\nconst myAnswers = () => S.assign.filter(a => a.assigned_by === S.me.name && a.person !== S.me.name && (\n    (/^(unavailable|suggested)$/i.test(a.status || \"\") && (!a.responded_at || Date.now() - new Date(a.responded_at) < 14 * 864e5))\n    || (a.status === \"Accepted\" && a.responded_at && Date.now() - new Date(a.responded_at) < 3 * 864e5)))\n  .filter(a => recOf(a.kind, a.record_id))\n  .sort((x, y) => (x.status === \"Accepted\") - (y.status === \"Accepted\") || String(y.responded_at || \"\").localeCompare(String(x.responded_at || \"\")));\nconst waitingOn = () => S.assign.filter(a => a.assigned_by === S.me.name && a.person !== S.me.name && a.status === \"Pending\").filter(a => !recDone(recOf(a.kind, a.record_id)));\nfunction assignedBy(k, r) {\n  const a = S.assign.find(x => x.kind === k && x.record_id === r.id && x.person !== x.assigned_by && teamOf(r).includes(x.person));\n  return a ? a.assigned_by : null;\n}\nasync function answer(id, status, when, note) {\n  try {\n    const res = await api(\"POST\", \"/api/v2/x/assign\", { id, status, when, note });\n    toast(status === \"accept\" ? \"Accepted\" + (res.calendar && res.calendar.ok ? \" · added to your Google Calendar\" : \"\") : `Sent${res.told ? ` — ${res.told} has been told` : \"\"}`);\n    await loadAssign(); await refresh(true); renderMain();\n  } catch (e) { fail(e); }\n}\nasync function useTime(id) {\n  try { await api(\"POST\", \"/api/v2/x/assign\", { id, action: \"use_time\" }); toast(\"Changed to the suggested time — everyone's been told\"); await loadAssign(); await refresh(true); renderMain(); }\n  catch (e) { fail(e); }\n}\nfunction inboxHtml() {\n  const mine = myPending(), back = myAnswers(), wait = waitingOn();\n  const row = (a) => {\n    const r = recOf(a.kind, a.record_id), timed = a.kind === \"calls\";\n    return `<div class=\"inb\" data-asg=\"${a.id}\">\n      <button type=\"button\" class=\"inb-t\" data-go-k=\"${esc(a.kind)}\" data-go-id=\"${a.record_id}\"><b>${esc(titleOf(a.kind, r))}</b><small>${esc(kindLabel(a.kind))} · from ${esc(a.assigned_by)}${whenOf(a.kind, r) ? \" · \" + esc(whenOf(a.kind, r)) : \"\"}</small></button>\n      <div class=\"inb-a\"><button type=\"button\" class=\"btn sm primary\" data-ans=\"accept\">${timed ? \"I'll be there\" : \"Accept\"}</button><button type=\"button\" class=\"btn sm\" data-ans=\"unavailable\">Can't make it</button><button type=\"button\" class=\"btn sm\" data-ans=\"suggest\">${timed ? \"New time\" : \"New deadline\"}</button></div>\n      <div class=\"inb-f\" hidden><input class=\"input\" type=\"${timed ? \"datetime-local\" : \"date\"}\" data-when aria-label=\"Suggested ${timed ? \"time\" : \"deadline\"}\"><input class=\"input\" data-note placeholder=\"Note (optional)\" aria-label=\"Note\"><button type=\"button\" class=\"btn sm primary\" data-send>Send</button></div></div>`;\n  };\n  const backRow = (a) => {\n    const r = recOf(a.kind, a.record_id);\n    if (a.status === \"Accepted\") return `<div class=\"inb\"><button type=\"button\" class=\"inb-t\" data-go-k=\"${esc(a.kind)}\" data-go-id=\"${a.record_id}\"><b><span class=\"okc\">✓</span> ${esc(a.person)} accepted</b><small>${esc(titleOf(a.kind, r))} · ${esc(ago(a.responded_at))}</small></button></div>`;\n    return `<div class=\"inb\"><button type=\"button\" class=\"inb-t\" data-go-k=\"${esc(a.kind)}\" data-go-id=\"${a.record_id}\"><b>${esc(a.person)} ${a.status === \"Unavailable\" ? \"can't make it\" : \"suggested a new \" + (a.kind === \"calls\" ? \"time\" : \"deadline\")}</b>\n      <small>${esc(titleOf(a.kind, r))}${a.suggested_at ? ` · suggests ${esc(fmtWhenC(a.kind, a.suggested_at))}` : \"\"}${a.note ? ` · “${esc(a.note)}”` : \"\"}</small></button>\n      ${a.suggested_at ? `<div class=\"inb-a\"><button type=\"button\" class=\"btn sm primary\" data-use=\"${a.id}\">Use ${esc(fmtWhenC(a.kind, a.suggested_at))}</button></div>` : \"\"}</div>`;\n  };\n  return `<div class=\"ov-cols\">\n    <section class=\"ov-panel\"><h2>Waiting for your answer <span>${mine.length || \"\"}</span></h2>${mine.length ? mine.slice(0, 15).map(row).join(\"\") : `<p class=\"ov-empty\">You're all caught up.</p>`}</section>\n    <section class=\"ov-panel\"><h2>Answers to your requests <span>${back.length || \"\"}</span></h2>${back.length ? back.slice(0, 12).map(backRow).join(\"\") : `<p class=\"ov-empty\">No answers yet.</p>`}\n      ${wait.length ? `<p class=\"ov-more\">${wait.length} still waiting on a reply: ${esc([...new Set(wait.map(a => a.person))].join(\", \"))}</p>` : \"\"}</section></div>`;\n}\nfunction bindInbox(el) {\n  if (el._inboxBound) return; el._inboxBound = true;\n  el.addEventListener(\"click\", (e) => {\n    if (S.kind !== \"overview\") return;\n    const box = e.target.closest(\"[data-asg]\");\n    const use = e.target.closest(\"[data-use]\"); if (use) { e.stopPropagation(); return useTime(Number(use.dataset.use)); }\n    if (!box) return;\n    const id = Number(box.dataset.asg), ans = e.target.closest(\"[data-ans]\");\n    if (ans) {\n      e.stopPropagation();\n      if (ans.dataset.ans === \"accept\") return answer(id, \"accept\");\n      const f = $(\".inb-f\", box); f.hidden = false; f.dataset.mode = ans.dataset.ans;\n      $(\"[data-when]\", f).required = ans.dataset.ans === \"suggest\"; $(\"[data-when]\", f).focus(); return;\n    }\n    if (e.target.closest(\"[data-send]\")) {\n      e.stopPropagation();\n      const f = $(\".inb-f\", box), when = $(\"[data-when]\", f).value, note = $(\"[data-note]\", f).value.trim();\n      if (f.dataset.mode === \"suggest\" && !when) return toast(\"Pick the new time first.\", true);\n      return answer(id, f.dataset.mode === \"suggest\" ? \"suggest\" : \"unavailable\", when || null, note);\n    }\n  }, true);\n}\n\n/* ---- \"I'm not free\" ---- */\nfunction openBusy() {\n  const d = new Date(), h = d.getHours() + 1;\n  const hh = (n) => String(Math.min(23, n)).padStart(2, \"0\") + \":00\";\n  modal(`<h2>When aren't you free?</h2><p class=\"m-sub\">Your name shows as unavailable when someone picks people for a call or books you.</p>\n    <div class=\"m-grid\">\n      <label>Day<input class=\"input\" type=\"date\" data-k=\"day\" value=\"${today()}\"></label>\n      <label>Type<select class=\"input\" data-k=\"kind\">${[\"Busy\", \"Time off\", \"Out of office\", \"Focus time\"].map(o => `<option>${o}</option>`).join(\"\")}</select></label>\n      <label>From<input class=\"input\" type=\"time\" data-k=\"from\" value=\"${hh(h)}\"></label>\n      <label>Until<input class=\"input\" type=\"time\" data-k=\"to\" value=\"${hh(h + 1)}\"></label>\n      <label class=\"m-check\"><input type=\"checkbox\" data-k=\"allday\"> All day</label>\n      <label class=\"m-check\"><input type=\"checkbox\" data-k=\"weekly\"> Every week</label>\n      <label class=\"m-w2\">What is it? (optional)<input class=\"input\" data-k=\"note\" placeholder=\"e.g. Dentist\"></label>\n    </div>\n    <div class=\"m-foot\"><button class=\"btn ghost\" data-close>Cancel</button><button class=\"btn primary\" data-save>Mark me unavailable</button></div>`, (box) => {\n    $(\"[data-close]\", box).onclick = closeModal;\n    $(\"[data-save]\", box).onclick = async () => {\n      const v = (k) => $(`[data-k=\"${k}\"]`, box), day = v(\"day\").value, all = v(\"allday\").checked;\n      if (!day) return toast(\"Pick a day.\", true);\n      if (!all && v(\"to\").value <= v(\"from\").value) return toast(\"“Until” needs to be after “From”.\", true);\n      try {\n        const { row } = await api(\"POST\", \"/api/v2/availability\", { person: S.me.name, kind: v(\"kind\").value, note: v(\"note\").value.trim() || v(\"kind\").value,\n          all_day: all ? \"Yes\" : \"No\", repeat: v(\"weekly\").checked ? \"Every week\" : \"Does not repeat\",\n          start_at: `${day}T${all ? \"00:00\" : v(\"from\").value}`, end_at: `${day}T${all ? \"23:59\" : v(\"to\").value}` });\n        (S.rows.availability = S.rows.availability || []).unshift(row);\n        closeModal(); toast(`You're marked unavailable ${all ? \"all day\" : `${hhmm(row.start_at)}–${hhmm(row.end_at)}`} on ${fmtDate(day)}`); renderMain();\n      } catch (e) { fail(e); }\n    };\n  });\n}\n\n/* ---- Book a meeting with a teammate ---- */\nfunction openBooking(who) {\n  const people = teamNames().filter(n => n !== S.me.name);\n  if (!people.length) return toast(\"Add teammates to the directory first.\", true);\n  if (!people.includes(who)) who = people[0];\n  const d = new Date(); if (d.getHours() >= 17) d.setDate(d.getDate() + 1);\n  let day = ymdL(d), len = 30, pick = null;\n  modal(`<h2>Request a meeting</h2><p class=\"m-sub\">They get a Slack message to accept, decline or suggest another time. Once they accept, a Zoom link is created and it lands on both your Google Calendars.</p>\n    <div class=\"m-grid\">\n      <label>With<select class=\"input\" data-k=\"who\">${people.map(n => `<option${n === who ? \" selected\" : \"\"}>${esc(n)}</option>`).join(\"\")}</select></label>\n      <label>Length<select class=\"input\" data-k=\"len\">${[15, 30, 45, 60].map(n => `<option value=\"${n}\"${n === len ? \" selected\" : \"\"}>${n} min</option>`).join(\"\")}</select></label>\n      <label>Day<input class=\"input\" type=\"date\" data-k=\"day\" value=\"${day}\"></label>\n      <label>What's it about?<input class=\"input\" data-k=\"topic\" placeholder=\"e.g. Pricing for Luxe Transport\" autofocus></label>\n    </div>\n    <div class=\"slots-h\"><span>Pick a time</span><span class=\"slots-key\"><i class=\"k-free\"></i>both free <i class=\"k-busy\"></i>busy</span></div>\n    <div class=\"slots\"></div>\n    <label class=\"m-w2\">Note (optional)<textarea class=\"input\" data-k=\"note\" rows=\"2\"></textarea></label>\n    <div class=\"m-foot\"><button class=\"btn ghost\" data-close>Cancel</button><button class=\"btn primary\" data-save disabled>Send meeting request</button></div>`, (box) => {\n    const v = (k) => $(`[data-k=\"${k}\"]`, box);\n    const draw = () => {\n      who = v(\"who\").value; day = v(\"day\").value; len = Number(v(\"len\").value);\n      const now = new Date(), slots = [];\n      for (let m = 9 * 60; m <= 17 * 60 + 30; m += 30) {\n        const t = `${day}T${String(Math.floor(m / 60)).padStart(2, \"0\")}:${String(m % 60).padStart(2, \"0\")}`;\n        const span = [MINS(t), MINS(t) + len];\n        if (new Date(t) < now) continue;\n        slots.push({ t, them: busyReason(who, span, 0), me: busyReason(S.me.name, span, 0) });\n      }\n      $(\".slots\", box).innerHTML = slots.length ? slots.map(s => `<button type=\"button\" class=\"slot${s.them || s.me ? \" busy\" : \"\"}${pick === s.t ? \" on\" : \"\"}\" data-t=\"${s.t}\" title=\"${esc(s.them ? `${who}: ${s.them.why}` : s.me ? `You: ${s.me.why}` : \"Both free\")}\">${esc(hhmm(s.t))}${s.them ? `<small>${esc(who)} busy</small>` : s.me ? `<small>you're busy</small>` : \"\"}</button>`).join(\"\") : `<p class=\"ov-empty\">No times left that day. Pick another day.</p>`;\n      $(\"[data-save]\", box).disabled = !pick;\n    };\n    [\"who\", \"day\", \"len\"].forEach(k => v(k).onchange = () => { pick = null; draw(); });\n    $(\".slots\", box).onclick = (e) => {\n      const b = e.target.closest(\".slot\"); if (!b) return;\n      if (b.classList.contains(\"busy\") && !confirm(`${b.title}.\\n\\nRequest this time anyway?`)) return;\n      pick = b.dataset.t; draw();\n    };\n    $(\"[data-close]\", box).onclick = closeModal;\n    $(\"[data-save]\", box).onclick = async () => {\n      const topic = v(\"topic\").value.trim();\n      if (!topic) { v(\"topic\").focus(); return toast(\"Add what the meeting is about.\", true); }\n      try {\n        const res = await api(\"POST\", \"/api/v2/calls\", { title: topic, call_type: \"Internal\", status: \"Requested\", start_at: pick, duration: String(len),\n          organizer: S.me.name, team: normMulti(\"team\", [who]), agenda: v(\"note\").value.trim() });\n        (S.rows.calls = S.rows.calls || []).unshift(res.row); closeModal();\n        toast(`Meeting request sent to ${who}`); slackToast(res.slack); await loadAssign(); renderMain();\n      } catch (e) { fail(e); }\n    };\n    draw();\n  });\n}\n\n/* ---- Email composer: from the case lead's Gmail, greeting by first name ---- */\nfunction leadOf(k, r) {\n  const kd = CFG.kinds[k] || {};\n  return (kd.ownerKey && r[kd.ownerKey]) || r.organizer || r.account_manager || r.handler || r.owner || (r.rep !== \"AI Agent\" && r.rep) || r.added_by || S.me.name;\n}\nfunction contactsFor(k, r) {\n  const out = [];\n  const push = (name, email, title) => { email = String(email || \"\").trim(); if (/@/.test(email) && !out.some(o => o.email.toLowerCase() === email.toLowerCase())) out.push({ name: name || \"\", email, title: title || \"\" }); };\n  if (r.contact_email) push(r.contact_name, r.contact_email, r.contact_title);\n  if (r.email && k !== \"directory\") push(r.name, r.email);\n  for (const key of [\"guests\", \"contacts\", \"recipients\"]) parseMulti(r[key]).forEach(c => push(c.name, c.email, c.title));\n  parseMulti(r.links).forEach(l => { const x = recOf(l.k, l.id); if (!x) return; if (x.contact_email) push(x.contact_name, x.contact_email, x.contact_title); if (x.email) push(x.name, x.email); parseMulti(x.contacts).forEach(c => push(c.name, c.email, c.title)); });\n  return out;\n}\nconst firstName = (n) => String(n || \"\").trim().split(/\\s+/)[0] || \"\";\nfunction emailGreeting(names) {\n  const f = names.map(firstName).filter(Boolean);\n  if (!f.length) return \"Hi there,\";\n  return f.length === 1 ? `Hi ${f[0]},` : `Hi ${f.slice(0, -1).join(\", \")} and ${f[f.length - 1]},`;\n}\nconst fillIn = (text, ctx) => String(text || \"\").replace(/\\{\\{\\s*(\\w+)\\s*\\}\\}/g, (m, key) => ctx[key] != null ? ctx[key] : m);\nconst signature = (from) => { const p = memberOf(from); return [p.full_name || from, p.title, \"ChargeSecured\", p.phone].filter(Boolean).join(\"\\n\"); };\nfunction openComposer(k, r) {\n  const people = teamNames(), lead = people.includes(leadOf(k, r)) ? leadOf(k, r) : S.me.name;\n  const contacts = contactsFor(k, r), templates = S.rows.templates || [];\n  const company = k === \"calls\" ? (describeMulti(\"links\", r.links) || r.title) : titleOf(k, r);\n  const extraFiles = parseMulti(r.files), libFiles = [];\n  let from = lead, edited = false;\n  const usable = () => templates.filter(t => t.owner === from || yes(t.shared) || !t.owner);\n  modal(`<h2>Send email</h2><p class=\"m-sub\">${S.conn.google ? `Sends from the lead's own Gmail, and is logged on this ${esc(K().singular)}.` : `Google isn't connected yet, so this opens in your mail app instead (attachments need Google).`}</p>\n    <div class=\"m-grid\">\n      <label>From<select class=\"input\" data-k=\"from\">${people.map(n => `<option value=\"${esc(n)}\"${n === from ? \" selected\" : \"\"}>${esc(fullName(n))}${memberOf(n).email ? ` · ${esc(memberOf(n).email)}` : \"\"}</option>`).join(\"\")}</select></label>\n      <label>Template<select class=\"input\" data-k=\"tpl\"></select></label>\n    </div>\n    <div class=\"m-to\"><span class=\"m-l\">To</span><div class=\"m-recips\">${contacts.map((c, i) => `<label class=\"m-check\"><input type=\"checkbox\" data-rc=\"${i}\" checked> ${esc(c.name || c.email)} <small>${esc(c.email)}</small></label>`).join(\"\") || `<span class=\"faint\">No contact emails on this record yet — add one below.</span>`}</div>\n      <div class=\"mw-addrow\"><input class=\"input\" data-k=\"addname\" placeholder=\"Name\"><input class=\"input\" data-k=\"addemail\" type=\"email\" placeholder=\"email@company.com\"><button type=\"button\" class=\"btn\" data-addrc>Add</button></div></div>\n    <label class=\"m-w2\">Subject<input class=\"input\" data-k=\"subject\"></label>\n    <label class=\"m-w2\">Message<textarea class=\"input\" data-k=\"body\" rows=\"11\"></textarea></label>\n    <div class=\"m-files\"></div>\n    ${k === \"calls\" && String(r.materials_needed || \"\").trim() && !yes(r.materials_sent) ? `<label class=\"m-check\"><input type=\"checkbox\" data-k=\"markmat\" checked> Mark this call's materials as sent</label>` : \"\"}\n    <div class=\"m-foot\"><button class=\"btn ghost\" data-close>Cancel</button><button class=\"btn primary\" data-send>${S.conn.google ? \"Send email\" : \"Open in mail app\"}</button></div>`, (box) => {\n    const v = (key) => $(`[data-k=\"${key}\"]`, box);\n    const picked = () => $$(\"[data-rc]\", box).filter(x => x.checked).map(x => contacts[Number(x.dataset.rc)]);\n    const tpl = () => templates.find(t => String(t.id) === v(\"tpl\").value);\n    const files = () => { const seen = new Set(); return [...(tpl() ? parseMulti(tpl().files) : []), ...extraFiles, ...libFiles].filter(f => !seen.has(f.id) && seen.add(f.id)); };\n    const drawFiles = () => {\n      const fl = files(), keep = new Set($$(\"[data-file]\", box).filter(x => !x.checked).map(x => Number(x.dataset.file)));\n      $(\".m-files\", box).innerHTML = `<span class=\"m-l\">Attachments</span>${fl.map(f => `<label class=\"m-check\"><input type=\"checkbox\" data-file=\"${f.id}\" ${keep.has(f.id) ? \"\" : \"checked\"}> ${esc(f.name)}</label>`).join(\"\") || `<span class=\"faint\">None</span>`}<button type=\"button\" class=\"btn sm m-lib\" data-addlib>📚 Add from library</button>`;\n      $(\"[data-addlib]\", box).onclick = () => openLibrary((chosen) => { chosen.forEach(x => parseMulti(x.files).forEach(f => libFiles.push(f))); drawFiles(); }, { stack: true });\n    };\n    const fillTemplates = () => {\n      const list = usable(), pre = list.find(t => /post-sale/i.test(t.purpose || \"\") && k === \"calls\") || null;\n      v(\"tpl\").innerHTML = `<option value=\"\">No template</option>` + list.map(t => `<option value=\"${t.id}\"${pre && pre.id === t.id ? \" selected\" : \"\"}>${esc(t.name)}${t.owner && t.owner !== from ? ` (${esc(t.owner)})` : \"\"}</option>`).join(\"\");\n    };\n    const compose = (force) => {\n      if (edited && !force) return;\n      const names = picked().map(c => c.name || \"\"), p = memberOf(from), t = tpl();\n      const ctx = { first_name: names.map(firstName).filter(Boolean).join(\" and \") || \"there\", greeting: emailGreeting(names), company, my_name: p.full_name || from,\n        my_first_name: firstName(p.full_name || from), my_title: p.title || \"\", my_phone: p.phone || \"\", my_email: p.email || \"\" };\n      const raw = t ? String(t.body || \"\") : \"\";\n      const main = fillIn(raw, ctx).trim();\n      const body = (/\\{\\{\\s*greeting\\s*\\}\\}/.test(raw) ? main : `${ctx.greeting}\\n\\n${main}`) + `\\n\\n${/\\{\\{\\s*my_name\\s*\\}\\}/.test(raw) ? \"\" : signature(from)}`;\n      v(\"body\").value = body.replace(/\\n{3,}/g, \"\\n\\n\").trimEnd() + \"\\n\";\n      v(\"subject\").value = t ? fillIn(t.subject, ctx) : (v(\"subject\").value || (k === \"calls\" ? `Following up: ${r.title || \"our call\"}` : `ChargeSecured — ${company}`));\n      drawFiles();\n      edited = false;\n    };\n    fillTemplates(); compose(true);\n    v(\"body\").oninput = () => { edited = true; };\n    v(\"from\").onchange = () => { from = v(\"from\").value; fillTemplates(); compose(true); };\n    v(\"tpl\").onchange = () => compose(true);\n    $(\".m-recips\", box).onchange = () => compose();\n    $(\"[data-addrc]\", box).onclick = () => {\n      const email = v(\"addemail\").value.trim(), name = v(\"addname\").value.trim();\n      if (!/^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/.test(email)) return toast(\"Enter a valid email.\", true);\n      contacts.push({ name, email });\n      $(\".m-recips\", box).insertAdjacentHTML(\"beforeend\", `<label class=\"m-check\"><input type=\"checkbox\" data-rc=\"${contacts.length - 1}\" checked> ${esc(name || email)} <small>${esc(email)}</small></label>`);\n      $(\".m-recips .faint\", box) && $(\".m-recips .faint\", box).remove();\n      v(\"addname\").value = \"\"; v(\"addemail\").value = \"\"; compose();\n    };\n    $(\"[data-close]\", box).onclick = closeModal;\n    const mailto = () => { location.href = `mailto:${picked().map(c => c.email).join(\",\")}?subject=${encodeURIComponent(v(\"subject\").value)}&body=${encodeURIComponent(v(\"body\").value)}`; };\n    $(\"[data-send]\", box).onclick = async () => {\n      const to = picked();\n      if (!to.length) return toast(\"Pick at least one person to send to.\", true);\n      if (!S.conn.google) { mailto(); return closeModal(); }\n      const btn = $(\"[data-send]\", box); btn.disabled = true; btn.textContent = \"Sending…\";\n      try {\n        const res = await api(\"POST\", \"/api/v2/x/email\", { kind: k, id: r.id, from, to, subject: v(\"subject\").value, body: v(\"body\").value,\n          files: $$(\"[data-file]\", box).filter(x => x.checked).map(x => Number(x.dataset.file)), mark_materials: v(\"markmat\") && v(\"markmat\").checked ? \"Yes\" : \"\" });\n        closeModal(); toast(`Email sent to ${to.map(c => firstName(c.name) || c.email).join(\", \")} from ${res.from}`);\n        await refresh(true); if (S.openId === r.id) loadActivity();\n      } catch (e) {\n        btn.disabled = false; btn.textContent = \"Send email\";\n        if (e.data && e.data.fallback) { if (confirm(`${e.message}\\n\\nOpen it in your mail app instead?`)) { mailto(); closeModal(); } }\n        else fail(e);\n      }\n    };\n  });\n}\n\n/* ---- Files (documents, packages) ---- */\nconst fileChip = (x) => `<span class=\"chip on file\" data-mw-item data-id=\"${esc(x.id)}\" data-name=\"${esc(x.name)}\" data-size=\"${esc(x.size || 0)}\" data-type=\"${esc(x.type || \"\")}\">${fileLinkHtml(x)}<button type=\"button\" class=\"mw-x\" data-mw-del aria-label=\"Remove ${esc(x.name)}\">✕</button></span>`;\nMW.files = (f, val) => `<div class=\"mw\" data-mw=\"files\">${mwHidden(f, val)}<div class=\"chips\" data-mw-chips>${parseMulti(val).map(fileChip).join(\"\")}</div>\n  <div class=\"mw-uprow\"><label class=\"btn sm mw-up\">⬆ Upload a file<input type=\"file\" data-mw-file multiple hidden></label>${S.kind !== \"library\" ? `<button type=\"button\" class=\"btn sm\" data-mw-lib>📚 From library</button>` : \"\"}<span class=\"faint mw-hint\">PDFs, decks or images, up to 15 MB each</span></div></div>`;\nasync function uploadFiles(w, list) {\n  for (const file of [...list]) {\n    if (file.size > 15 * 1024 * 1024) { toast(`${file.name} is over 15 MB`, true); continue; }\n    toast(`Uploading ${file.name}…`);\n    try {\n      const res = await fetch(\"/api/v2/x/files\", { method: \"POST\", credentials: \"same-origin\", body: file,\n        headers: { \"content-type\": file.type || \"application/octet-stream\", \"x-file-name\": encodeURIComponent(file.name), \"x-cs\": \"1\" } });\n      const d = await res.json().catch(() => ({}));\n      if (!res.ok) throw new Error(d.error || `Upload failed (${res.status})`);\n      $(\"[data-mw-chips]\", w).insertAdjacentHTML(\"beforeend\", fileChip(d)); mwSync(w);\n    } catch (e) { toast(e.message, true); }\n  }\n}\n\n/* ---- Week calendar: everyone's calls ---- */\nVIEWS.calls = [[\"schedule\", \"Agenda\"], [\"week\", \"Week\"], [\"table\", \"Table\"], [\"board\", \"Board\"]];\nfunction renderWeek(el) {\n  if (isPhone()) return renderSchedule(el, filtered());\n  const keep = S.quick; S.quick = \"all\"; const rows = filtered().filter(r => r.start_at); S.quick = keep;\n  const now = new Date(), dow = (now.getDay() + 6) % 7;\n  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dow + 7 * S.weekOff);\n  const daysK = [...Array(7)].map((_, i) => ymdL(new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)));\n  const H0 = 7, H1 = 20, PX = 0.9;\n  const col = (key) => {\n    const items = rows.filter(r => String(r.start_at).slice(0, 10) === key).map(r => ({ r, s: MINS(r.start_at) - MINS(key), e: MINS(r.start_at) - MINS(key) + (Number(r.duration) || 30) })).sort((a, b) => a.s - b.s);\n    const lanes = []; items.forEach(it => { let l = lanes.findIndex(end => end <= it.s); if (l < 0) { l = lanes.length; lanes.push(0); } lanes[l] = it.e; it.l = l; });\n    const n = Math.max(1, lanes.length);\n    return items.map(it => {\n      const top = Math.max(0, (it.s - H0 * 60) * PX), h = Math.max(20, (it.e - it.s) * PX), c = colorOf(it.r.organizer);\n      const team = [...new Set([it.r.organizer, ...teamOf(it.r)].filter(Boolean))], bad = team.filter(p => busyReason(p, callSpan(it.r), it.r.id));\n      return `<button type=\"button\" class=\"wk-ev${/^canceled$/i.test(it.r.status || \"\") ? \" off\" : \"\"}${/^requested$/i.test(it.r.status || \"\") ? \" req\" : \"\"}\" data-id=\"${it.r.id}\" style=\"top:${top}px;height:${h}px;left:calc(${(100 / n) * it.l}% + 2px);width:calc(${100 / n}% - 4px);--c:${c}\" title=\"${esc(it.r.title)} · ${esc(team.join(\", \"))}\">\n        <b>${esc(hhmm(it.r.start_at))}${bad.length ? \" ⚠\" : \"\"}</b> ${esc(it.r.title || \"Call\")}<small>${(() => { const c = rsvpCount(it.r); return c.total > 1 ? `${c.ok === c.total ? \"✓ all confirmed\" : `✓ ${c.ok}/${c.total}`} · ` : \"\"; })()}${esc(team.join(\", \"))}</small></button>`;\n    }).join(\"\");\n  };\n  const hours = [...Array(H1 - H0)].map((_, i) => H0 + i);\n  const label = `${start.toLocaleDateString(\"en-US\", { month: \"short\", day: \"numeric\" })} – ${new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6).toLocaleDateString(\"en-US\", { month: \"short\", day: \"numeric\", year: \"numeric\" })}`;\n  const people = [...new Set(rows.flatMap(r => [r.organizer, ...teamOf(r)]).filter(Boolean))];\n  el.innerHTML = `<div class=\"wk\">\n    <div class=\"wk-bar\"><button class=\"btn sm\" data-wk=\"-1\">‹</button><button class=\"btn sm\" data-wk=\"0\">This week</button><button class=\"btn sm\" data-wk=\"1\">›</button><b>${esc(label)}</b>\n      <span class=\"wk-key\">${people.map(p => `<span><i style=\"background:${colorOf(p)}\"></i>${esc(p)}</span>`).join(\"\")}</span></div>\n    <div class=\"wk-grid\" style=\"--h:${(H1 - H0) * 60 * PX}px\">\n      <div class=\"wk-gut\"><div class=\"wk-dh\"></div>${hours.map(h => `<div class=\"wk-hr\" style=\"height:${60 * PX}px\">${((h + 11) % 12) + 1} ${h < 12 ? \"AM\" : \"PM\"}</div>`).join(\"\")}</div>\n      ${daysK.map(k => `<div class=\"wk-day${k === today() ? \" now\" : \"\"}\"><div class=\"wk-dh\">${esc(new Date(k + \"T12:00:00\").toLocaleDateString(\"en-US\", { weekday: \"short\", day: \"numeric\" }))}</div><div class=\"wk-col\">${hours.map(() => `<div class=\"wk-cell\" style=\"height:${60 * PX}px\"></div>`).join(\"\")}${col(k)}</div></div>`).join(\"\")}\n    </div></div>`;\n  el.onclick = (e) => {\n    const w = e.target.closest(\"[data-wk]\"); if (w) { S.weekOff = Number(w.dataset.wk) === 0 ? 0 : S.weekOff + Number(w.dataset.wk); return renderWeek(el); }\n    const b = e.target.closest(\".wk-ev\"); if (b) openRecord(Number(b.dataset.id));\n  };\n}\n\n/* ---- Phone: cards instead of wide tables ---- */\nfunction renderCards(el, rows, cols) {\n  el.innerHTML = `<div class=\"mlist\">${rows.map(r => `<div class=\"mcard${r.id === S.openId ? \" sel\" : \"\"}\" role=\"button\" tabindex=\"0\" data-id=\"${r.id}\">\n    <div class=\"mc-main\">${cols[0].r(r)}</div>\n    <div class=\"mc-meta\">${cols.slice(1, 5).map(c => `<span class=\"mc-f\"><small>${esc(c.l)}</small>${c.r(r)}</span>`).join(\"\")}</div></div>`).join(\"\")}</div>`;\n  el.onclick = (e) => { if (e.target.closest(\"a\")) return; const c = e.target.closest(\".mcard\"); if (c) openRecord(Number(c.dataset.id)); };\n}\nlet lastPhone = isPhone();\naddEventListener(\"resize\", () => { if (isPhone() !== lastPhone) { lastPhone = isPhone(); if (S.me && S.loaded) renderMain(); } });\n\n/* ---- Directory, Questions, Documents, Templates ---- */\nconst nowStatus = (n) => { const t = new Date(), s = MINS(ymdL(t) + \"T\" + String(t.getHours()).padStart(2, \"0\") + \":\" + String(t.getMinutes()).padStart(2, \"0\")); const b = busyReason(n, [s, s + 1], 0); return b ? `<span class=\"warn\">${esc(b.why)}</span>` : `<span class=\"okc\">Free now</span>`; };\nObject.assign(QUICK, {\n  directory: [[\"all\", \"Everyone\"], [\"freenow\", \"Free now\"], [\"admins\", \"Admins\"]],\n  questions: [[\"open_q\", \"Open\"], [\"mine\", \"For me\"], [\"raised\", \"I flagged\"], [\"answered\", \"Answered\"], [\"all\", \"All\"]],\n  documents: [[\"to_send\", \"To send\"], [\"out\", \"Out for signature\"], [\"signed\", \"Signed\"], [\"mine\", \"Mine\"], [\"all\", \"All\"]],\n  templates: [[\"all\", \"All\"], [\"mine\", \"Mine\"], [\"shared\", \"Shared\"]],\n});\nObject.assign(QFILTER, {\n  freenow: (r) => !/Unavailable|busy|Time off|Out of|Focus|another call/i.test(nowStatus(r.name)),\n  admins: (r) => /^admin$/i.test(r.role || \"\"),\n  open_q: (r) => /^open$/i.test(r.status || \"Open\"),\n  raised: (r) => r.raised_by === S.me.name,\n  answered: (r) => /^(answered|sent to client)$/i.test(r.status || \"\"),\n  to_send: (r) => /^to send$/i.test(r.status || \"To send\"),\n  out: (r) => /^(sent for signature|viewed)$/i.test(r.status || \"\"),\n  signed: (r) => /^signed$/i.test(r.status || \"\"),\n  shared: (r) => yes(r.shared),\n});\nObject.assign(EXTRA_FILTER, { directory: null, questions: [\"category\", \"Topic\"], documents: [\"doc_type\", \"Type\"], templates: null });\nObject.assign(DEFAULTS, {\n  directory: () => ({ role: \"Member\", active: \"Yes\" }),\n  questions: () => ({ status: \"Open\", raised_by: S.me.name }),\n  documents: () => ({ status: \"To send\", owner: S.me.name, needs_signature: \"Yes\" }),\n  templates: () => ({ owner: S.me.name, shared: \"No\", purpose: \"Post-sale follow-up\", body: \"Thanks again for taking the time to speak with us today.\\n\\n\" }),\n});\nfor (const k of [\"directory\", \"questions\", \"documents\", \"templates\"]) PAL_SUB[k] = (r) => k === \"directory\" ? [r.title, r.email].filter(Boolean).join(\" · \") : [stageOf(r, k), (CFG.kinds[k].ownerKey && r[CFG.kinds[k].ownerKey]) || \"\"].filter(Boolean).join(\" · \");\nObject.assign(SUBLINE, {\n  directory: (r) => r.title || \"\", questions: (r) => [r.category, r.routed_to && \"→ \" + r.routed_to].filter(Boolean).join(\" \"),\n  documents: (r) => [r.doc_type, contactsFor(\"documents\", r).map(c => c.name || c.email).join(\", \")].filter(Boolean).join(\" · \"),\n  templates: (r) => r.owner || \"\",\n});\nObject.assign(CARD_META, {\n  directory: (r) => nowStatus(r.name), questions: (r) => r.routed_to ? person(r.routed_to) : `<span class=\"pickup\">Unrouted</span>`,\n  documents: (r) => r.owner ? av(r.owner) : \"\", templates: (r) => parseMulti(r.files).length ? `<span>📎 ${parseMulti(r.files).length}</span>` : \"\",\n});\nObject.assign(FACTS, {\n  directory: (r) => [r.title ? `<span>${esc(r.title)}</span>` : \"\", r.email ? `<a href=\"mailto:${esc(r.email)}\">${esc(r.email)}</a>` : \"\", r.phone ? `<a href=\"tel:${esc(r.phone)}\">${esc(r.phone)}</a>` : \"\", nowStatus(r.name), /^admin$/i.test(r.role || \"\") ? `<span class=\"stage\">Admin</span>` : \"\"].filter(Boolean).join(\"\"),\n  questions: (r) => [stagePill(r.status || \"Open\"), r.category ? `<span>${esc(r.category)}</span>` : \"\", r.routed_to ? `<span>For ${person(r.routed_to)}</span>` : `<span class=\"warn\">Not routed yet</span>`, r.deadline ? `<span>Needed ${dueShort(r.deadline)}</span>` : \"\"].filter(Boolean).join(\"\"),\n  documents: (r) => [stagePill(r.status || \"To send\"), r.doc_type ? `<span>${esc(r.doc_type)}</span>` : \"\", r.owner ? person(r.owner) : \"\", r.deadline && !/^(signed|emailed)$/i.test(r.status || \"\") ? `<span>Due ${dueShort(r.deadline)}</span>` : \"\", r.signed_at ? `<span>Signed ${esc(ago(r.signed_at))}</span>` : \"\"].filter(Boolean).join(\"\"),\n  templates: (r) => [r.purpose ? `<span class=\"stage\">${esc(r.purpose)}</span>` : \"\", r.owner ? person(r.owner) : \"\", yes(r.shared) ? `<span>Shared with the team</span>` : \"\", parseMulti(r.files).length ? `<span>📎 ${plural(parseMulti(r.files).length, \"attachment\")}</span>` : \"\"].filter(Boolean).join(\"\"),\n});\n{\n  const baseTasks = FACTS.tasks;\n  FACTS.tasks = (r) => baseTasks(r) + (assignedBy(\"tasks\", r) ? `<span>Assigned by ${esc(assignedBy(\"tasks\", r))}</span>` : \"\");\n}\nfunction columnsV6() {\n  const name = (main, sub) => `<span class=\"cell2\"><span class=\"name\">${esc(main || \"Untitled\")}</span><span class=\"subline\">${esc(sub || \"\")}</span></span>`;\n  switch (S.kind) {\n    case \"directory\": return [\n      { k: \"name\", l: \"Name\", r: r => `<span class=\"owner\">${av(r.name)}${name(r.full_name || r.name, r.title)}</span>` },\n      { k: \"email\", l: \"Email\", r: r => r.email ? `<a href=\"mailto:${esc(r.email)}\">${esc(r.email)}</a>` : dash },\n      { k: \"phone\", l: \"Phone\", r: r => r.phone ? `<a href=\"tel:${esc(r.phone)}\">${esc(r.phone)}</a>` : dash },\n      { k: \"_now\", l: \"Right now\", r: r => nowStatus(r.name) },\n      { k: \"_exp\", l: \"Answers about\", r: r => snippet(parseMulti(r.expertise).join(\", \")) },\n      { k: \"role\", l: \"Access\", r: r => esc(r.role || \"Member\") },\n      { k: \"_meet\", l: \"\", r: r => r.name !== S.me.name ? `<button type=\"button\" class=\"btn sm\" data-meet=\"${esc(r.name)}\">Request a meeting</button>` : `<span class=\"faint\">You</span>` },\n    ];\n    case \"questions\": return [\n      { k: \"question\", l: \"Question\", r: r => name(r.question, [r.category, r.asked_by && \"asked by \" + r.asked_by].filter(Boolean).join(\" · \")) },\n      { k: \"status\", l: \"Status\", r: r => stagePill(r.status || \"Open\") },\n      { k: \"routed_to\", l: \"Answering\", r: r => r.routed_to ? person(r.routed_to) : `<span class=\"pickup\">Unrouted</span>` },\n      { k: \"raised_by\", l: \"Flagged by\", r: r => person(r.raised_by) },\n      { k: \"deadline\", l: \"Needed by\", r: r => /^open$/i.test(r.status || \"Open\") ? dueCell(r.deadline) : (esc(fmtDate(r.deadline)) || dash) },\n      { k: \"answer\", l: \"Answer\", r: r => snippet(r.answer) },\n    ];\n    case \"documents\": return [\n      { k: \"title\", l: \"Document\", r: r => name(r.title, [r.doc_type, describeMulti(\"links\", r.links)].filter(Boolean).join(\" · \")) },\n      { k: \"status\", l: \"Status\", r: r => stagePill(r.status || \"To send\") },\n      { k: \"_to\", l: \"Sent to\", r: r => namesCell(contactsFor(\"documents\", { recipients: r.recipients }).map(c => c.name || c.email), \"person\") },\n      { k: \"owner\", l: \"Sending it\", r: r => person(r.owner) },\n      { k: \"deadline\", l: \"Due\", r: r => /^(signed|emailed)$/i.test(r.status || \"\") ? (esc(fmtDate(r.deadline)) || dash) : dueCell(r.deadline) },\n      { k: \"signed_at\", l: \"Signed\", r: r => r.signed_at ? esc(fmtDate(r.signed_at)) : dash },\n    ];\n    case \"templates\": return [\n      { k: \"name\", l: \"Template\", r: r => name(r.name, r.subject) },\n      { k: \"purpose\", l: \"Used for\", r: r => esc(r.purpose) || dash },\n      { k: \"owner\", l: \"Whose\", r: r => person(r.owner) },\n      { k: \"shared\", l: \"Shared\", r: r => yes(r.shared) ? \"Yes\" : \"No\" },\n      { k: \"_files\", l: \"Attachments\", r: r => parseMulti(r.files).length ? esc(parseMulti(r.files).map(f => f.name).join(\", \")) : dash },\n    ];\n  }\n  return null;\n}\nfunction kpisV6(rows) {\n  const cnt = (fn) => rows.filter(fn).length;\n  if (S.kind === \"directory\") return [{ v: rows.length, l: \"Team members\", q: \"all\" }, { v: cnt(QFILTER.freenow), l: \"Free right now\", q: \"freenow\" }, { v: cnt(QFILTER.admins), l: \"Admins\", q: \"admins\" }];\n  if (S.kind === \"questions\") return [{ v: cnt(QFILTER.open_q), l: \"Open questions\", q: \"open_q\" }, { v: cnt(r => QFILTER.open_q(r) && r.routed_to === S.me.name), l: \"Waiting on you\", q: \"mine\", alert: cnt(r => QFILTER.open_q(r) && r.routed_to === S.me.name) > 0 }, { v: cnt(r => QFILTER.open_q(r) && !r.routed_to), l: \"Not routed\" }, { v: cnt(QFILTER.answered), l: \"Answered\", q: \"answered\" }];\n  if (S.kind === \"documents\") {\n    const late = cnt(r => QFILTER.to_send(r) && r.deadline && r.deadline < today());\n    return [{ v: cnt(QFILTER.to_send), l: \"To send\", q: \"to_send\" }, { v: cnt(QFILTER.out), l: \"Out for signature\", q: \"out\" }, { v: cnt(QFILTER.signed), l: \"Signed\", q: \"signed\" }, { v: late, l: \"Overdue\", alert: late > 0 }];\n  }\n  if (S.kind === \"templates\") return [{ v: rows.length, l: \"Templates\", q: \"all\" }, { v: cnt(r => r.owner === S.me.name), l: \"Mine\", q: \"mine\" }, { v: cnt(r => parseMulti(r.files).length), l: \"With a document package\" }];\n  return null;\n}\nfunction withDeadline(cols) {\n  const f = (CFG.kinds[S.kind] || {}).fields || [];\n  if (!f.some(x => x.k === \"deadline\") || cols.some(c => c.k === \"deadline\")) return cols;\n  return [...cols, { k: \"deadline\", l: \"Deadline\", r: r => isResolved(r) ? (esc(fmtDate(r.deadline)) || dash) : dueCell(r.deadline) }];\n}\n\n/* ---- Client-side actions ---- */\nconst CLIENT_ACTIONS = {\n  email: () => openComposer(S.kind, S.base),\n  book: () => openBooking(S.base.name),\n  copy_link: async () => { const link = `${location.origin}/#book/${encodeURIComponent(S.base.name)}`; try { await navigator.clipboard.writeText(link); toast(\"Booking link copied\"); } catch { prompt(\"Copy this booking link:\", link); } },\n  question: () => {\n    const call = S.base, guest = parseMulti(call.guests)[0];\n    switchKind(\"questions\"); openRecord(\"new\");\n    Object.assign(S.draft, { links: normMulti(\"links\", [{ k: \"calls\", id: call.id, name: call.title }, ...parseMulti(call.links)]), asked_by: guest ? guest.name : \"\", details: `From the call: ${call.title}` });\n    renderDrawerBody();\n  },\n  doc: () => {\n    const k = S.kind, r = S.base, who = contactsFor(k, r);\n    switchKind(\"documents\"); openRecord(\"new\");\n    Object.assign(S.draft, { title: `LOI — ${titleOf(k, r)}`, doc_type: \"LOI\", owner: leadOf(k, r) === \"AI Agent\" ? S.me.name : leadOf(k, r),\n      recipients: normMulti(\"contacts\", who.slice(0, 2)), links: normMulti(\"links\", [{ k, id: r.id, name: titleOf(k, r) }]) });\n    renderDrawerBody();\n  },\n};\nObject.assign(ACT_SHOW, {\n  zoom: (r) => !r.zoom_url, ds_refresh: (r) => !!r.envelope_id, docusign: (r) => !/^(signed|sent for signature|viewed)$/i.test(r.status || \"\"),\n  book: (r) => r.name !== S.me.name,\n});\nconst autoRoute = (category) => {\n  if (S.kind !== \"questions\" || (S.draft.routed_to ?? S.base.routed_to)) return;\n  const hit = CFG.team.find(t => (t.expertise || []).includes(category)) || (/^(legal|compliance)$/i.test(category) && CFG.team.find(t => t.name === \"Jared\"));\n  const sel = $('.drawer [data-input=\"routed_to\"]');\n  if (hit && sel) { sel.value = hit.name; sel.dispatchEvent(new Event(\"change\", { bubbles: true })); toast(`Routed to ${hit.name}`); }\n};\n\n/* ---- Add to Home Screen hint on iPhone ---- */\nconst installHint = () => {\n  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent), standalone = navigator.standalone || matchMedia(\"(display-mode: standalone)\").matches;\n  if (!ios || standalone || localStorage.getItem(\"cs.installHint\")) return \"\";\n  return `<div class=\"ov-install\"><b>Get the app:</b> tap <span class=\"ios-share\">Share</span> then <b>Add to Home Screen</b>. It opens full screen with its own icon.<button type=\"button\" class=\"mw-x\" data-hint-x aria-label=\"Dismiss\">✕</button></div>`;\n};\n\n/* ---- Who has answered, shown on the record ---- */\nfunction respFacts(k, r) {\n  const ks = [k, SIBLING[k]].filter(Boolean);\n  const latest = new Map();\n  for (const a of S.assign) {\n    if (!ks.includes(a.kind) || a.record_id !== r.id || !a.assigned_by || a.person === a.assigned_by) continue;\n    if (!latest.has(a.person) || a.id > latest.get(a.person).id) latest.set(a.person, a);\n  }\n  const onIt = new Set([...teamOf(r), ...[\"owner\", \"routed_to\", \"handler\", \"account_manager\", \"organizer\", \"sales_rep\"].map(x => r[x]).filter(Boolean)]);\n  const list = [...latest.values()].filter(a => onIt.has(a.person));\n  if (!list.length) return \"\";\n  const icon = { Accepted: [\"✓\", \"accepted\", \"ok\"], Pending: [\"…\", \"hasn't answered\", \"wait\"], Unavailable: [\"✕\", \"can't make it\", \"no\"], Suggested: [\"↻\", \"suggested another time\", \"no\"] };\n  return `<span class=\"resp\">${list.map(a => { const [i, t, cls] = icon[a.status] || icon.Pending;\n    return `<span class=\"resp-i ${cls}\" title=\"${esc(`${a.person} ${t}${a.responded_at ? \" · \" + ago(a.responded_at) : \"\"}${a.note ? ` — “${a.note}”` : \"\"}${a.assigned_by ? ` · assigned by ${a.assigned_by}` : \"\"}`)}\">${av(a.person)}<b>${i}</b></span>`; }).join(\"\")}</span>`;\n}\n\n/* ---- Time on the CRM: counted only while someone is actually using it ---- */\nlet lastActive = Date.now();\nfor (const ev of [\"mousemove\", \"keydown\", \"click\", \"touchstart\", \"scroll\"]) addEventListener(ev, () => { lastActive = Date.now(); }, { passive: true, capture: true });\nconst pingCRM = () => { if (S.me && document.visibilityState === \"visible\" && Date.now() - lastActive < 180000) fetch(\"/api/v2/x/ping\", { method: \"POST\", credentials: \"same-origin\", headers: { \"x-cs\": \"1\" } }).catch(() => {}); };\nsetInterval(pingCRM, 60000);\n\n/* ---- Team activity (admins) ---- */\nS.reportWeek = 0; S.report = {};\nasync function loadReport(week) {\n  try { S.report[week] = { ...(await api(\"GET\", `/api/v2/x/report?week=${week}`)), at: Date.now() }; } catch (e) { S.report[week] = { error: e.message, at: Date.now() }; }\n}\nconst durC = (s) => { const m = Math.round((s || 0) / 60); return m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, \"0\")}m`; };\nfunction reportHtml() {\n  if (!S.me || !S.me.admin) return \"\";\n  const w = S.reportWeek, rep = S.report[w];\n  const body = !rep ? `<p class=\"ov-empty\">Loading…</p>` : rep.error ? `<p class=\"ov-empty\">${esc(rep.error)}</p>` : (() => {\n    const max = Math.max(1, ...rep.rows.map(r => r.seconds));\n    return `<div class=\"rep-wrap\"><table class=\"rep\"><thead><tr><th>Person</th><th>Time on CRM</th><th class=\"num\">Leads added</th><th class=\"num\">Closed</th><th>Calls</th></tr></thead><tbody>\n      ${rep.rows.map(r => `<tr><td><span class=\"owner\">${av(r.name)}${esc(fullName(r.name))}</span></td>\n        <td><span class=\"rep-bar\"><i style=\"width:${Math.round(100 * r.seconds / max)}%\"></i></span>${esc(durC(r.seconds))}${r.days ? `<small> · ${r.days}d</small>` : \"\"}</td>\n        <td class=\"num\">${r.added || `<span class=\"faint\">0</span>`}</td>\n        <td class=\"num\" title=\"${esc(r.closedNames.join(\", \"))}\">${r.closed || `<span class=\"faint\">0</span>`}</td>\n        <td>${r.calls.length ? `<span class=\"rep-calls\">${r.calls.slice(0, 4).map(c => `<button type=\"button\" class=\"rep-call\" data-go-k=\"calls\" data-go-id=\"${c.id}\">${esc(new Date(String(c.start_at).slice(0, 10) + \"T12:00:00\").toLocaleDateString(\"en-US\", { weekday: \"short\" }))} ${esc(c.title || \"Call\")}</button>`).join(\"\")}${r.calls.length > 4 ? `<small>+${r.calls.length - 4}</small>` : \"\"}</span>` : `<span class=\"faint\">—</span>`}</td></tr>`).join(\"\")}\n      </tbody></table></div>${rep.aiAdded ? `<p class=\"ov-more\">The AI Agent also added ${rep.aiAdded} lead${rep.aiAdded === 1 ? \"\" : \"s\"}.</p>` : \"\"}`;\n  })();\n  return `<section class=\"ov-panel rep-panel\" id=\"report\"><h2>Team activity <span>${rep && rep.range ? esc(rep.range.label) : \"\"}</span>\n    <span class=\"rep-tools\"><span class=\"seg\"><button data-repw=\"-1\" aria-pressed=\"${w === -1}\">Last week</button><button data-repw=\"0\" aria-pressed=\"${w === 0}\">This week</button></span><button class=\"btn sm\" data-repsend>Send to Slack</button></span></h2>${body}</section>`;\n}\nfunction bindReport(el) {\n  if (el._reportBound) return; el._reportBound = true;\n  el.addEventListener(\"click\", async (e) => {\n    if (S.kind !== \"overview\") return;\n    const wb = e.target.closest(\"[data-repw]\");\n    if (wb) { e.stopPropagation(); S.reportWeek = Number(wb.dataset.repw); if (!S.report[S.reportWeek]) await loadReport(S.reportWeek); return renderOverview(); }\n    const sb = e.target.closest(\"[data-repsend]\");\n    if (sb) { e.stopPropagation(); sb.disabled = true; try { const r = await api(\"POST\", \"/api/v2/x/report\", { week: S.reportWeek }); toast(`Team report sent to ${(r.sentTo || []).join(\" and \") || \"no one\"} on Slack`); } catch (err) { fail(err); } finally { sb.disabled = false; } }\n  }, true);\n}\n\n/* ---------------- V7: Products, Dev Board, Updates, addressable fees ---------------- */\nfor (const [k, l] of [[\"products\", \"Product\"], [\"features\", \"Feature request\"], [\"issues\", \"Bug\"], [\"devtasks\", \"Dev task\"]]) if (!LINK_KINDS.some(x => x[0] === k)) LINK_KINDS.push([k, l]);\n\n/* ---- Addressable fees: entered, or estimated from monthly card volume × 12 × our fee ---- */\nconst feeOf = (r) => {\n  const set = Number(r.addressable_fees);\n  if (set) return { v: set, est: false };\n  const vol = Number(r.volume), rate = Number(r.fee_rate);\n  return vol && rate ? { v: vol * 12 * rate / 100, est: true } : { v: 0, est: false };\n};\nconst feeCell = (r) => { const f = feeOf(r); return f.v ? `${esc(money(f.v))}${f.est ? ` <span class=\"faint\" title=\"Estimated from card volume × 12 × our fee\">est.</span>` : \"\"}` : dash; };\nSORTV._fees = (r) => feeOf(r).v || null;\nfunction withFees(cols) {\n  if (![\"merchants\", \"clients\"].includes(S.kind) || cols.some(c => c.k === \"_fees\")) return cols;\n  const at = cols.findIndex(c => c.k === \"revenue\");\n  const out = cols.slice(); out.splice(at >= 0 ? at + 1 : out.length, 0, { k: \"_fees\", l: \"Addressable fees\", num: 1, r: feeCell });\n  return out;\n}\n\n/* ---- Checklist (dev tasks) ---- */\nconst checkRow = (c) => `<div class=\"ck-row\" data-mw-item><input type=\"checkbox\" data-sub=\"done\" ${c.done ? \"checked\" : \"\"} aria-label=\"Done\"><input class=\"input\" data-sub=\"text\" value=\"${esc(c.text || \"\")}\" placeholder=\"Step\" aria-label=\"Checklist step\"><button type=\"button\" class=\"mw-x\" data-mw-del aria-label=\"Remove\">✕</button></div>`;\nMW.checklist = (f, val) => {\n  const list = parseMulti(val), done = list.filter(c => c.done).length;\n  return `<div class=\"mw\" data-mw=\"checklist\">${mwHidden(f, val)}${list.length ? `<div class=\"ck-prog\"><span style=\"width:${Math.round(100 * done / list.length)}%\"></span></div>` : \"\"}\n    <div class=\"mw-list\">${list.map(checkRow).join(\"\")}</div><button type=\"button\" class=\"btn sm mw-add\" data-mw-add>+ Add a step</button></div>`;\n};\nconst checkProgress = (r) => { const l = parseMulti(r.checklist); return l.length ? `${l.filter(c => c.done).length}/${l.length}` : \"\"; };\n\n/* ---- Suggest lists for sprints and products ---- */\n{\n  const baseSuggest = MW.suggest;\n  MW.suggest = (f, val) => {\n    if (f.src !== \"sprints\" && f.src !== \"products\") return baseSuggest(f, val);\n    const names = f.src === \"sprints\" ? [...new Set((S.rows.devtasks || []).map(r => r.sprint).filter(Boolean))].sort().reverse() : (S.rows.products || []).map(r => r.name);\n    const id = \"mw-sg-\" + f.k;\n    return `<input class=\"input\" id=\"f_${f.k}\" data-input=\"${f.k}\" type=\"text\" list=\"${id}\" value=\"${esc(val)}\" autocomplete=\"off\" placeholder=\"${f.src === \"sprints\" ? \"e.g. Sprint 12\" : \"\"}\"><datalist id=\"${id}\">${names.filter(Boolean).map(n => `<option value=\"${esc(n)}\"></option>`).join(\"\")}</datalist>`;\n  };\n}\n\n/* ---- Tab settings ---- */\nconst DEV_PRIO = { Urgent: 0, High: 1, Medium: 2, Low: 3 };\nSORTV._devprio = (r) => (DEV_PRIO[r.priority] ?? 4) + (/^done$/i.test(r.status || \"\") ? 10 : 0);\nconst curSprint = () => { const s = [...new Set((S.rows.devtasks || []).filter(r => r.sprint && !/^done$/i.test(r.status || \"\")).map(r => r.sprint))].sort(); return s[s.length - 1] || \"\"; };\nObject.assign(VIEWS, { devtasks: [[\"board\", \"Board\"], [\"table\", \"Table\"]], updates: [[\"changelog\", \"Changelog\"], [\"table\", \"Table\"]] });\nObject.assign(QUICK, {\n  products: [[\"all\", \"All\"], [\"offer\", \"Can offer now\"], [\"coming\", \"Coming soon\"], [\"mine\", \"Mine\"]],\n  devtasks: [[\"open_dev\", \"Open\"], [\"mine\", \"Mine\"], [\"sprint\", \"Current sprint\"], [\"review\", \"In review\"], [\"blocked\", \"Blocked\"], [\"done_dev\", \"Done\"], [\"all\", \"All\"]],\n  updates: [[\"all\", \"All\"], [\"t_New\", \"New\"], [\"t_Improved\", \"Improved\"], [\"t_Fixed\", \"Fixed\"], [\"t_Launched\", \"Launched\"]],\n});\nObject.assign(QFILTER, {\n  offer: (r) => /^live$/i.test(r.stage || \"\") && !/^no$/i.test(r.can_offer || \"\"),\n  coming: (r) => /^(planned|in development|beta)$/i.test(r.stage || \"\"),\n  open_dev: (r) => !/^done$/i.test(r.status || \"\"),\n  sprint: (r) => !!curSprint() && r.sprint === curSprint(),\n  review: (r) => /^(in review|qa)$/i.test(r.status || \"\"),\n  blocked: (r) => /^blocked$/i.test(r.status || \"\"),\n  done_dev: (r) => /^done$/i.test(r.status || \"\"),\n  t_New: (r) => r.type === \"New\", t_Improved: (r) => r.type === \"Improved\", t_Fixed: (r) => r.type === \"Fixed\", t_Launched: (r) => r.type === \"Launched\",\n});\nObject.assign(EXTRA_FILTER, { products: [\"category\", \"Category\"], devtasks: [\"type\", \"Type\"], updates: null });\nObject.assign(DEFAULTS, {\n  products: () => ({ stage: \"Planned\", owner: S.me.name }),\n  devtasks: () => ({ status: \"To do\", priority: \"Medium\", type: \"Feature\", reviewer: CFG.team.some(t => t.name === \"Venkata\") && S.me.name !== \"Venkata\" ? \"Venkata\" : \"\", sprint: curSprint(), environment: \"Not deployed\" }),\n  updates: () => ({ type: \"Improved\", date: today(), audience: \"Team only\" }),\n});\nfor (const k of [\"products\", \"devtasks\", \"updates\"]) PAL_SUB[k] = (r) => [stageOf(r, k), k === \"devtasks\" ? r.sprint : k === \"updates\" ? fmtDate(r.date) : r.can_offer && `offer: ${r.can_offer}`].filter(Boolean).join(\" · \");\nObject.assign(SUBLINE, {\n  products: (r) => [r.category, r.can_offer && `Can offer: ${r.can_offer}`].filter(Boolean).join(\" · \"),\n  devtasks: (r) => [r.type, r.sprint, checkProgress(r) && `☑ ${checkProgress(r)}`].filter(Boolean).join(\" · \"),\n  updates: (r) => [r.product, fmtDate(r.date)].filter(Boolean).join(\" · \"),\n});\nconst devPrio = (p) => p ? `<span class=\"urg\" data-u=\"${esc({ Urgent: \"Critical\", High: \"High\", Medium: \"Medium\", Low: \"Low\" }[p] || \"\")}\">${esc(p)}</span>` : \"\";\nObject.assign(CARD_META, {\n  products: (r) => /^yes$/i.test(r.can_offer || \"\") ? `<span class=\"okc\">Can offer</span>` : r.can_offer ? `<span>${esc(r.can_offer)}</span>` : \"\",\n  devtasks: (r) => devPrio(r.priority) + (r.points ? `<span class=\"pts\">${esc(r.points)}</span>` : \"\") + (teamOf(r).length ? teamAvs(teamOf(r)) : `<span class=\"pickup\">Unassigned</span>`),\n  updates: (r) => `<span>${esc(fmtDate(r.date))}</span>`,\n});\nObject.assign(FACTS, {\n  products: (r) => [stagePill(r.stage), r.can_offer ? `<span class=\"${/^yes$/i.test(r.can_offer) ? \"okc\" : /^no$/i.test(r.can_offer) ? \"warn\" : \"\"}\">Sales can offer: ${esc(r.can_offer)}</span>` : \"\", r.owner ? person(r.owner) : \"\",\n    r.launch_date ? `<span>Live since ${esc(fmtDate(r.launch_date))}</span>` : r.target_date ? `<span>Target ${dueShort(r.target_date)}</span>` : \"\",\n    parseMulti(r.clients_using).length ? `<span>${plural(parseMulti(r.clients_using).length, \"client\")} using it</span>` : \"\"].filter(Boolean).join(\"\"),\n  devtasks: (r) => [stagePill(r.status), devPrio(r.priority), r.type ? `<span>${esc(r.type)}</span>` : \"\", r.points ? `<span class=\"pts\" title=\"Points\">${esc(r.points)} pts</span>` : \"\",\n    r.sprint ? `<span>${esc(r.sprint)}</span>` : \"\", checkProgress(r) ? `<span>☑ ${esc(checkProgress(r))}</span>` : \"\",\n    r.reviewer ? `<span>Review: ${person(r.reviewer)}</span>` : \"\", /^blocked$/i.test(r.status || \"\") && r.blocked_reason ? `<span class=\"warn\">Blocked: ${esc(r.blocked_reason)}</span>` : \"\",\n    r.due_date && !/^done$/i.test(r.status || \"\") ? `<span>Due ${dueShort(r.due_date)}</span>` : \"\",\n    safeUrl(r.pr_url) ? `<a class=\"btn sm\" href=\"${esc(safeUrl(r.pr_url))}\" target=\"_blank\" rel=\"noopener noreferrer\">Pull request ↗</a>` : \"\"].filter(Boolean).join(\"\"),\n  updates: (r) => [stagePill(r.type), r.product ? `<span>${esc(r.product)}</span>` : \"\", r.date ? `<span>${esc(fmtDate(r.date))}</span>` : \"\", r.audience ? `<span>${esc(r.audience)}</span>` : \"\", r.posted_at ? `<span class=\"okc\">Posted to Slack</span>` : \"\"].filter(Boolean).join(\"\"),\n});\nObject.assign(ACT_SHOW, {\n  dev_start: (r) => /^(backlog|to do|blocked)$/i.test(r.status || \"Backlog\"),\n  dev_review: (r) => /^(in progress|qa)$/i.test(r.status || \"\"),\n  dev_done: (r) => !/^done$/i.test(r.status || \"\"),\n  post_update: (r) => !r.posted_at,\n});\n{\n  const basePickup = ACT_SHOW.pickup;\n  ACT_SHOW.pickup = (r) => S.kind === \"devtasks\" ? !/^done$/i.test(r.status || \"\") && !teamOf(r).includes(S.me.name) : basePickup(r);\n}\nCLIENT_ACTIONS.devtask = () => {\n  const k = S.kind, r = S.base;\n  const type = k === \"issues\" ? \"Bug\" : k === \"features\" ? \"Feature\" : \"Improvement\";\n  const pr = k === \"issues\" ? ({ Critical: \"Urgent\", High: \"High\", Medium: \"Medium\", Low: \"Low\" }[r.urgency] || \"Medium\") : \"Medium\";\n  const desc = [r.summary, r.details].filter(Boolean).join(\"\\n\\n\");\n  switchKind(\"devtasks\"); openRecord(\"new\");\n  Object.assign(S.draft, { title: titleOf(k, r), type, priority: pr, description: desc, links: normMulti(\"links\", [{ k, id: r.id, name: titleOf(k, r) }, ...parseMulti(r.links)]) });\n  renderDrawerBody();\n};\n\nfunction columnsV7() {\n  const name = (main, sub) => `<span class=\"cell2\"><span class=\"name\">${esc(main || \"Untitled\")}</span><span class=\"subline\">${esc(sub || \"\")}</span></span>`;\n  switch (S.kind) {\n    case \"products\": return [\n      { k: \"name\", l: \"Product\", r: r => name(r.name, r.summary) },\n      { k: \"stage\", l: \"Stage\", r: r => stagePill(r.stage) },\n      { k: \"can_offer\", l: \"Can offer now\", r: r => !r.can_offer ? dash : /^yes$/i.test(r.can_offer) ? `<span class=\"okc\">Yes</span>` : /^no$/i.test(r.can_offer) ? `<span class=\"faint\">No</span>` : esc(r.can_offer) },\n      { k: \"category\", l: \"Category\", r: r => esc(r.category) || dash },\n      { k: \"owner\", l: \"Owner\", r: r => person(r.owner) },\n      { k: \"_using\", l: \"Clients using\", r: r => namesCell(parseMulti(r.clients_using).map(x => x.name), \"client\") },\n      { k: \"pricing\", l: \"Pricing\", r: r => snippet(r.pricing) },\n      { k: \"launch_date\", l: \"Launched / target\", r: r => r.launch_date ? esc(fmtDate(r.launch_date)) : r.target_date ? `<span class=\"faint\">target</span> ${dueCell(r.target_date)}` : dash },\n    ];\n    case \"devtasks\": return [\n      { k: \"title\", l: \"Task\", r: r => name(r.title, [r.type, checkProgress(r) && \"☑ \" + checkProgress(r), describeMulti(\"links\", r.links)].filter(Boolean).join(\" · \")) },\n      { k: \"status\", l: \"Status\", r: r => stagePill(r.status) },\n      { k: \"_devprio\", l: \"Priority\", r: r => devPrio(r.priority) || dash },\n      { k: \"points\", l: \"Pts\", num: 1, r: r => esc(r.points) || dash },\n      { k: \"_team\", l: \"Developers\", r: r => teamOf(r).length ? teamAvs(teamOf(r)) : (/^done$/i.test(r.status || \"\") ? dash : `<span class=\"pickup\">Unassigned</span>`) },\n      { k: \"reviewer\", l: \"Reviewer\", r: r => r.reviewer ? av(r.reviewer) : dash },\n      { k: \"sprint\", l: \"Sprint\", r: r => esc(r.sprint) || dash },\n      { k: \"due_date\", l: \"Deadline\", r: r => /^done$/i.test(r.status || \"\") ? (esc(fmtDate(r.due_date)) || dash) : dueCell(r.due_date) },\n      { k: \"pr_url\", l: \"PR\", r: r => safeUrl(r.pr_url) ? `<a href=\"${esc(safeUrl(r.pr_url))}\" target=\"_blank\" rel=\"noopener noreferrer\">Open ↗</a>` : dash },\n    ];\n    case \"updates\": return [\n      { k: \"date\", l: \"Date\", r: r => esc(fmtDate(r.date)) || dash },\n      { k: \"title\", l: \"Update\", r: r => name(r.title, r.summary) },\n      { k: \"type\", l: \"Type\", r: r => stagePill(r.type) },\n      { k: \"product\", l: \"Product\", r: r => esc(r.product) || dash },\n      { k: \"audience\", l: \"Audience\", r: r => esc(r.audience) || dash },\n      { k: \"posted_at\", l: \"Slack\", r: r => r.posted_at ? `<span class=\"okc\">Posted</span>` : dash },\n    ];\n  }\n  return null;\n}\nfunction kpisV7(rows, sum, due, over) {\n  const cnt = (fn) => rows.filter(fn).length;\n  const feeSum = (list) => list.reduce((a, r) => a + feeOf(r).v, 0);\n  if (S.kind === \"merchants\") {\n    const active = rows.filter(r => !/^(won|lost)$/i.test(r.status || \"\"));\n    return [\n      { v: active.length, l: \"Open leads\", q: \"all\" },\n      { v: rows.filter(r => /^(high|hot)$/i.test(r.interest || \"\")).length, l: \"High interest\", q: \"high\" },\n      { v: money(sum(\"revenue\", active)) || \"—\", l: \"Pipeline yearly revenue\" },\n      { v: money(sum(\"volume\", active)) || \"—\", l: \"Monthly card volume\" },\n      { v: money(feeSum(active)) || \"—\", l: \"Addressable fees / yr\" },\n      { v: due.length, l: over ? `Follow-ups due · ${over} overdue` : \"Follow-ups due\", q: \"due\", alert: over > 0 },\n    ];\n  }\n  if (S.kind === \"clients\") {\n    const live = rows.filter(r => !/^churned$/i.test(r.client_status || \"\"));\n    const risk = cnt(QFILTER.atrisk);\n    return [\n      { v: live.length, l: \"Active clients\", q: \"all\" },\n      { v: risk, l: \"At risk\", q: \"atrisk\", alert: risk > 0 },\n      { v: money(sum(\"revenue\", live)) || \"—\", l: \"Clients' yearly revenue\" },\n      { v: money(feeSum(live)) || \"—\", l: \"Addressable fees / yr\" },\n      { v: money(sum(\"fees_collected\", live)) || \"$0\", l: \"Fees collected\" },\n    ];\n  }\n  if (S.kind === \"products\") return [\n    { v: cnt(QFILTER.offer), l: \"Can offer now\", q: \"offer\" },\n    { v: cnt(r => /^beta$/i.test(r.stage || \"\")), l: \"In beta\" },\n    { v: cnt(r => /^(planned|in development)$/i.test(r.stage || \"\")), l: \"Being built\", q: \"coming\" },\n    { v: new Set(rows.flatMap(r => parseMulti(r.clients_using).map(x => String(x.name).toLowerCase()))).size, l: \"Clients using our products\" },\n  ];\n  if (S.kind === \"devtasks\") {\n    const wk = periodInfo(\"week\", 0), open = rows.filter(QFILTER.open_dev);\n    const doneWk = rows.filter(r => { const k = dayKey(r.done_at); return k && k >= wk.a && k <= wk.b; });\n    return [\n      { v: cnt(r => /^in progress$/i.test(r.status || \"\")), l: \"In progress\" },\n      { v: cnt(QFILTER.review), l: \"In review / QA\", q: \"review\" },\n      { v: cnt(QFILTER.blocked), l: \"Blocked\", q: \"blocked\", alert: cnt(QFILTER.blocked) > 0 },\n      { v: curSprint() ? `${open.filter(r => r.sprint === curSprint()).length} open` : \"—\", l: curSprint() || \"No sprint set\", q: curSprint() ? \"sprint\" : undefined },\n      { v: `${doneWk.length} · ${doneWk.reduce((a, r) => a + (Number(r.points) || 0), 0)} pts`, l: \"Done this week\", q: \"done_dev\" },\n    ];\n  }\n  if (S.kind === \"updates\") {\n    const items = changelogItems(), wk = periodInfo(\"week\", 0), inWk = items.filter(x => x.day >= wk.a && x.day <= wk.b);\n    return [\n      { v: inWk.filter(x => x.type === \"Fixed\").length, l: \"Fixed this week\" },\n      { v: inWk.filter(x => x.type !== \"Fixed\").length, l: \"Built & launched this week\" },\n      { v: items.length, l: \"All updates\" },\n    ];\n  }\n  return null;\n}\n\n/* ---- Updates changelog: written updates plus everything fixed, shipped and launched ---- */\nfunction changelogItems() {\n  const out = [];\n  for (const r of S.rows.updates || []) out.push({ k: \"updates\", id: r.id, type: r.type || \"Improved\", title: r.title, sub: [r.product, r.summary].filter(Boolean).join(\" — \"), day: r.date || dayKey(r.created_at), by: r.added_by, posted: !!r.posted_at });\n  for (const r of S.rows.issues || []) if (r.resolved_at) out.push({ k: \"issues\", id: r.id, type: \"Fixed\", title: r.title, sub: [r.category, r.resolution].filter(Boolean).join(\" — \"), day: dayKey(r.resolved_at), by: teamOf(r).join(\", \"), auto: true });\n  for (const r of S.rows.features || []) if (/^shipped$/i.test(r.status || \"\") && (r.shipped_date || r.updated_at)) out.push({ k: \"features\", id: r.id, type: \"New\", title: r.name, sub: r.summary || \"\", day: r.shipped_date || dayKey(r.updated_at), by: teamOf(r).join(\", \"), auto: true });\n  for (const r of S.rows.devtasks || []) if (r.done_at && !parseMulti(r.links).some(l => l.k === \"issues\" || l.k === \"features\")) out.push({ k: \"devtasks\", id: r.id, type: r.type === \"Bug\" ? \"Fixed\" : r.type === \"Feature\" ? \"New\" : \"Improved\", title: r.title, sub: [r.sprint, r.environment && r.environment !== \"Not deployed\" && `on ${r.environment}`].filter(Boolean).join(\" · \"), day: dayKey(r.done_at), by: teamOf(r).join(\", \"), auto: true });\n  for (const r of S.rows.products || []) if (r.launch_date) out.push({ k: \"products\", id: r.id, type: \"Launched\", title: r.name, sub: r.summary || \"\", day: r.launch_date, by: r.owner, auto: true });\n  return out.filter(x => x.day).sort((a, b) => b.day.localeCompare(a.day));\n}\nfunction renderChangelog(el) {\n  const q = S.q.trim().toLowerCase(), want = (QFILTER[S.quick] && S.quick.startsWith(\"t_\")) ? S.quick.slice(2) : null;\n  const items = changelogItems().filter(x => (!want || x.type === want) && (!q || `${x.title} ${x.sub}`.toLowerCase().includes(q)));\n  const weekOf = (day) => { const d = new Date(day + \"T12:00:00\"); const dow = (d.getDay() + 6) % 7; return ymdL(new Date(d.getFullYear(), d.getMonth(), d.getDate() - dow)); };\n  const groups = new Map();\n  for (const x of items) { const w = weekOf(x.day); if (!groups.has(w)) groups.set(w, []); groups.get(w).push(x); }\n  const thisWk = weekOf(today());\n  const icon = { New: \"✨\", Improved: \"⚡\", Fixed: \"🛠️\", Launched: \"🚀\" };\n  el.innerHTML = `<div class=\"cl\">${items.length ? [...groups.entries()].map(([w, list]) => `<section class=\"cl-wk\"><h3>${w === thisWk ? \"This week\" : \"Week of \" + esc(fmtDate(w))}<span>${esc([[\"Fixed\", \"fixed\"], [\"New\", \"new\"], [\"Improved\", \"improved\"], [\"Launched\", \"launched\"]].map(([t, l]) => { const n = list.filter(x => x.type === t).length; return n ? `${n} ${l}` : \"\"; }).filter(Boolean).join(\" · \"))}</span></h3>\n    ${list.map(x => `<button type=\"button\" class=\"cl-item\" data-go-k=\"${x.k}\" data-go-id=\"${x.id}\"><span class=\"cl-tag\" data-t=\"${esc(x.type)}\">${icon[x.type] || \"•\"} ${esc(x.type)}</span>\n      <span class=\"cl-main\"><b>${esc(x.title || \"Untitled\")}</b>${x.sub ? `<small>${esc(x.sub)}</small>` : \"\"}</span>\n      <span class=\"cl-side\">${esc(fmtDate(x.day))}${x.by ? `<small>${esc(x.by)}</small>` : \"\"}${x.auto ? `<small class=\"faint\">from ${esc(kindLabel(x.k))}</small>` : x.posted ? `<small class=\"okc\">on Slack</small>` : \"\"}</span></button>`).join(\"\")}</section>`).join(\"\")\n    : `<div class=\"empty\"><h2>Nothing yet</h2><p>Fixed bugs, shipped features, finished dev tasks and launched products show up here on their own. You can also write an update.</p></div>`}</div>`;\n  el.onclick = (e) => { const b = e.target.closest(\".cl-item\"); if (b) goTo(b.dataset.goK, Number(b.dataset.goId)); };\n}\n\n/* ---------------- V8: Document Library ---------------- */\nObject.assign(QUICK, { library: [[\"usable\", \"Approved\"], [\"all\", \"All\"], [\"mine\", \"Mine\"], [\"review\", \"Needs review\"], [\"retired\", \"Retired\"]] });\nObject.assign(QFILTER, {\n  usable: (r) => !/^(retired|draft)$/i.test(r.status || \"\"),\n  review: (r) => !!r.review_date && r.review_date <= today() && !/^retired$/i.test(r.status || \"\"),\n  retired: (r) => /^retired$/i.test(r.status || \"\"),\n});\nObject.assign(EXTRA_FILTER, { library: [\"category\", \"Category\"] });\nObject.assign(DEFAULTS, { library: () => ({ status: \"Approved\", owner: S.me.name, version: \"1.0\" }) });\nPAL_SUB.library = (r) => [r.category, r.status].filter(Boolean).join(\" · \");\nSUBLINE.library = (r) => [r.category, r.version && \"v\" + r.version].filter(Boolean).join(\" · \");\nCARD_META.library = (r) => parseMulti(r.files).length ? `<span>📄 ${parseMulti(r.files).length}</span>` : \"\";\nFACTS.library = (r) => [stagePill(r.status), r.category ? `<span>${esc(r.category)}</span>` : \"\", r.version ? `<span>v${esc(r.version)}</span>` : \"\", r.owner ? person(r.owner) : \"\",\n  r.review_date ? `<span>Review ${dueShort(r.review_date)}</span>` : \"\", `<span>Updated ${esc(ago(r.updated_at || r.created_at))}</span>`].filter(Boolean).join(\"\");\nconst libFilesCell = (r) => { const f = parseMulti(r.files); return f.length ? f.slice(0, 3).map(x => fileLinkHtml(x, \"\")).join(\"<br>\") + (f.length > 3 ? ` <small>+${f.length - 3}</small>` : \"\") : dash; };\nfunction columnsV8() {\n  if (S.kind !== \"library\") return null;\n  return [\n    { k: \"name\", l: \"Document\", r: r => `<span class=\"cell2\"><span class=\"name\">${esc(r.name)}</span><span class=\"subline\">${esc(r.description || \"\")}</span></span>` },\n    { k: \"category\", l: \"Category\", r: r => esc(r.category) || dash },\n    { k: \"status\", l: \"Status\", r: r => stagePill(r.status) },\n    { k: \"_files\", l: \"Files\", r: libFilesCell },\n    { k: \"version\", l: \"Version\", r: r => r.version ? \"v\" + esc(r.version) : dash },\n    { k: \"owner\", l: \"Owner\", r: r => person(r.owner) },\n    { k: \"_touched\", l: \"Updated\", r: r => esc(ago(r.updated_at || r.created_at)) },\n  ];\n}\nfunction kpisV8(rows) {\n  if (S.kind !== \"library\") return null;\n  const cnt = (fn) => rows.filter(fn).length, review = cnt(QFILTER.review);\n  return [\n    { v: cnt(QFILTER.usable), l: \"Approved documents\", q: \"usable\" },\n    { v: rows.reduce((a, r) => a + parseMulti(r.files).length, 0), l: \"Files\" },\n    { v: review, l: \"Due for review\", q: \"review\", alert: review > 0 },\n    { v: new Set(rows.map(r => r.category).filter(Boolean)).size, l: \"Categories\" },\n  ];\n}\n\n/* ---- \"From library\" picker (stacks over the email composer) ---- */\nfunction openLibrary(onPick, opts = {}) {\n  const items = (S.rows.library || []).filter(r => parseMulti(r.files).length && !/^retired$/i.test(r.status || \"\"));\n  const cats = [...new Set(items.map(r => r.category).filter(Boolean))].sort();\n  const picked = new Set();\n  modal(`<h2>Pull from the Document Library</h2><p class=\"m-sub\">${items.length ? \"Pick the documents to add. You get the current version of each.\" : \"The library is empty. Add files under Documents & email → Document Library.\"}</p>\n    ${items.length ? `<div class=\"mw-addrow\"><input class=\"input\" data-k=\"q\" placeholder=\"Search the library\" aria-label=\"Search the library\" autofocus><select class=\"input\" data-k=\"cat\" aria-label=\"Category\"><option value=\"\">All categories</option>${cats.map(c => `<option>${esc(c)}</option>`).join(\"\")}</select></div>\n    <div class=\"lib-list\"></div>` : \"\"}\n    <div class=\"m-foot\"><button class=\"btn ghost\" data-close>Cancel</button>${items.length ? `<button class=\"btn primary\" data-add disabled>Add</button>` : `<button class=\"btn primary\" data-open-lib>Open the library</button>`}</div>`, (box) => {\n    const v = (k) => $(`[data-k=\"${k}\"]`, box);\n    const draw = () => {\n      const q = (v(\"q\").value || \"\").toLowerCase(), cat = v(\"cat\").value;\n      const list = items.filter(r => (!cat || r.category === cat) && (!q || `${r.name} ${r.description || \"\"} ${r.category || \"\"}`.toLowerCase().includes(q)));\n      $(\".lib-list\", box).innerHTML = list.length ? list.map(r => `<label class=\"lib-item${picked.has(r.id) ? \" on\" : \"\"}\"><input type=\"checkbox\" data-id=\"${r.id}\" ${picked.has(r.id) ? \"checked\" : \"\"}>\n        <span class=\"lib-main\"><b>${esc(r.name)}</b><small>${esc([r.category, r.version && \"v\" + r.version, /^draft$/i.test(r.status || \"\") && \"draft\"].filter(Boolean).join(\" · \"))}</small>\n        <small>${parseMulti(r.files).map(f => \"📄 \" + esc(f.name)).join(\"  \")}</small></span></label>`).join(\"\") : `<p class=\"ov-empty\">Nothing matches.</p>`;\n      $(\"[data-add]\", box).disabled = !picked.size;\n      $(\"[data-add]\", box).textContent = picked.size ? `Add ${plural(picked.size, \"document\")}` : \"Add\";\n    };\n    $(\"[data-close]\", box).onclick = () => closeModal();\n    const ol = $(\"[data-open-lib]\", box); if (ol) ol.onclick = () => { closeModal(); if (!opts.stack) { switchKind(\"library\"); } };\n    if (!items.length) return;\n    v(\"q\").oninput = draw; v(\"cat\").onchange = draw;\n    $(\".lib-list\", box).onchange = (e) => { const c = e.target.closest(\"[data-id]\"); if (!c) return; const id = Number(c.dataset.id); c.checked ? picked.add(id) : picked.delete(id); draw(); };\n    $(\"[data-add]\", box).onclick = () => { const chosen = items.filter(r => picked.has(r.id)); closeModal(); onPick(chosen); };\n    draw();\n  }, { stack: opts.stack });\n}\nfunction libraryIntoFiles(w) {\n  openLibrary((chosen) => {\n    const have = new Set($$(\"[data-mw-item]\", w).map(c => Number(c.dataset.id)));\n    let n = 0;\n    for (const r of chosen) for (const f of parseMulti(r.files)) if (!have.has(f.id)) { $(\"[data-mw-chips]\", w).insertAdjacentHTML(\"beforeend\", fileChip(f)); have.add(f.id); n++; }\n    mwSync(w);\n    if (S.kind === \"documents\" && chosen.length === 1) {\n      const r = chosen[0], cur = { ...S.base, ...S.draft };\n      const setIf = (k, val) => { const el = $(`.drawer [data-input=\"${k}\"]`); if (val && el && !String(cur[k] || \"\").trim()) { el.value = val; el.dispatchEvent(new Event(\"input\", { bubbles: true })); } };\n      setIf(\"docusign_template\", r.docusign_template); setIf(\"doc_type\", r.doc_type);\n    }\n    toast(n ? `Added ${plural(n, \"file\")} from the library` : \"Those files are already attached\");\n  });\n}\nCLIENT_ACTIONS.email = (() => { const base = CLIENT_ACTIONS.email; return () => S.kind === \"library\" ? openComposer(\"library\", S.base) : base(); })();\n\n/* ---------------- RSVPs on meetings: who's confirmed ---------------- */\nfunction rsvpOf(r) {\n  const m = new Map();\n  for (const a of S.assign || []) if (a.kind === \"calls\" && a.record_id === r.id && (!m.has(a.person) || a.id > m.get(a.person).id)) m.set(a.person, a);\n  const people = [...new Set([r.organizer, ...teamOf(r)].filter(Boolean))];\n  return people.map(n => {\n    const a = m.get(n);\n    const st = n === r.organizer ? \"Accepted\" : a ? a.status : \"Pending\";\n    return { n, st, note: a && a.note, at: a && a.responded_at, by: a && a.assigned_by };\n  });\n}\nconst RSVP = { Accepted: [\"✓\", \"is going\", \"ok\"], Pending: [\"…\", \"hasn't answered\", \"wait\"], Unavailable: [\"✕\", \"can't make it\", \"no\"], Suggested: [\"↻\", \"suggested another time\", \"no\"] };\nconst rsvpAvs = (r) => `<span class=\"resp\">${rsvpOf(r).map(x => { const [i, t, c] = RSVP[x.st] || RSVP.Pending;\n  return `<span class=\"resp-i ${c}\" title=\"${esc(`${x.n} ${x.n === r.organizer ? \"is running it\" : t}${x.at ? \" · \" + ago(x.at) : \"\"}${x.note ? ` — “${x.note}”` : \"\"}`)}\">${av(x.n)}<b>${i}</b></span>`; }).join(\"\")}</span>`;\nconst rsvpCount = (r) => { const l = rsvpOf(r), ok = l.filter(x => x.st === \"Accepted\").length, no = l.filter(x => /^(unavailable|suggested)$/i.test(x.st)).length;\n  return { ok, no, total: l.length, waiting: l.length - ok - no }; };\nconst rsvpLine = (r) => { const c = rsvpCount(r); if (c.total < 2) return \"\"; return c.ok === c.total ? `<span class=\"okc\">All ${c.total} confirmed</span>` : `<span class=\"${c.no ? \"warn\" : \"muted\"}\">${c.ok} of ${c.total} confirmed${c.no ? ` · ${c.no} can't make it` : c.waiting ? ` · ${c.waiting} waiting` : \"\"}</span>`; };\n\n/* ---------------- V9: international, yearly revenue, investor leads ---------------- */\nconst COUNTRIES = [[\"United States\", \"US\"], [\"Canada\", \"CA\"], [\"Mexico\", \"MX\"], [\"United Kingdom\", \"GB\"], [\"Ireland\", \"IE\"], [\"France\", \"FR\"], [\"Germany\", \"DE\"], [\"Spain\", \"ES\"], [\"Italy\", \"IT\"], [\"Portugal\", \"PT\"], [\"Netherlands\", \"NL\"], [\"Belgium\", \"BE\"], [\"Switzerland\", \"CH\"], [\"Austria\", \"AT\"], [\"Sweden\", \"SE\"], [\"Norway\", \"NO\"], [\"Denmark\", \"DK\"], [\"Finland\", \"FI\"], [\"Poland\", \"PL\"], [\"Greece\", \"GR\"], [\"Turkey\", \"TR\"], [\"Israel\", \"IL\"], [\"United Arab Emirates\", \"AE\"], [\"Saudi Arabia\", \"SA\"], [\"Qatar\", \"QA\"], [\"Egypt\", \"EG\"], [\"South Africa\", \"ZA\"], [\"Nigeria\", \"NG\"], [\"Kenya\", \"KE\"], [\"India\", \"IN\"], [\"Pakistan\", \"PK\"], [\"Singapore\", \"SG\"], [\"Hong Kong\", \"HK\"], [\"China\", \"CN\"], [\"Japan\", \"JP\"], [\"South Korea\", \"KR\"], [\"Taiwan\", \"TW\"], [\"Philippines\", \"PH\"], [\"Vietnam\", \"VN\"], [\"Thailand\", \"TH\"], [\"Malaysia\", \"MY\"], [\"Indonesia\", \"ID\"], [\"Australia\", \"AU\"], [\"New Zealand\", \"NZ\"], [\"Brazil\", \"BR\"], [\"Argentina\", \"AR\"], [\"Chile\", \"CL\"], [\"Colombia\", \"CO\"], [\"Peru\", \"PE\"], [\"Dominican Republic\", \"DO\"], [\"Puerto Rico\", \"PR\"], [\"Jamaica\", \"JM\"], [\"Bahamas\", \"BS\"], [\"Cayman Islands\", \"KY\"]];\nconst flagOf = () => \"\";  // country names only, no flag emojis\nconst isUS = (c) => !c || /^(us|usa|u\\.s\\.a?\\.?|united states( of america)?)$/i.test(String(c).trim());\nconst placeStr = (r) => { const x = placeOf(r); return x.us ? [x.city, x.st || String(r.state || \"\").trim()].filter(Boolean).join(\", \") : [x.city, x.country].filter(Boolean).join(\", \"); };\n{\n  const baseSuggest = MW.suggest;\n  MW.suggest = (f, val) => {\n    if (f.src !== \"countries\") return baseSuggest(f, val);\n    return `<input class=\"input\" id=\"f_${f.k}\" data-input=\"${f.k}\" type=\"text\" list=\"mw-countries\" value=\"${esc(val)}\" autocomplete=\"off\" placeholder=\"e.g. United Kingdom\"><datalist id=\"mw-countries\">${COUNTRIES.map(([n]) => `<option value=\"${esc(n)}\"></option>`).join(\"\")}</datalist>`;\n  };\n}\nconst yr = (r) => Number(r.revenue) ? `${esc(money(r.revenue))}/yr` : \"\";\nQUICK.merchants = [[\"all\", \"All\"], [\"mine\", \"Mine\"], [\"due\", \"Due\"], [\"high\", \"High interest\"], [\"intl\", \"International\"], [\"inv_lead\", \"Investor leads\"]];\nQUICK.clients = [...QUICK.clients.filter(([k]) => ![\"intl\", \"inv_lead\"].includes(k)), [\"intl\", \"International\"], [\"inv_lead\", \"Investor leads\"]];\nObject.assign(QFILTER, { intl: (r) => !isUS(r.country), inv_lead: (r) => yes(r.investor_lead) });\nACT_SHOW.to_investor = (r) => !yes(r.investor_lead);\nconst invBadge = (r) => yes(r.investor_lead) ? `<span class=\"inv-badge\" title=\"Also an investor lead\">💰 Investor lead</span>` : \"\";\nFACTS.merchants = (r) => [stagePill(r.status), r.rep ? `<span class=\"owner\">${av(r.rep)}${esc(r.rep)}</span>` : \"\", r.interest ? lvl(r.interest) : \"\",\n  yr(r) ? `<span><b>${yr(r)}</b> revenue</span>` : \"\", !isUS(r.country) ? `<span>${esc(placeStr(r))}</span>` : \"\", invBadge(r),\n  r.next_followup ? `<span>Follow-up ${dueShort(r.next_followup)}</span>` : \"\"].filter(Boolean).join(\"\");\n{\n  const baseClients = FACTS.clients;\n  FACTS.clients = (r) => baseClients(r) + (yr(r) ? `<span><b>${yr(r)}</b> revenue</span>` : \"\") + (!isUS(r.country) ? `<span>${esc(placeStr(r))}</span>` : \"\") + invBadge(r);\n}\nSUBLINE.merchants = (r) => placeStr(r) || r.industry || \"\";\nSUBLINE.clients = (r) => placeStr(r) || r.industry || \"\";\n{\n  const baseInv = FACTS.backers;\n  FACTS.backers = (r) => baseInv(r) + (!isUS(r.country) && r.country ? `<span>${esc(r.country)}</span>` : \"\");\n}\nCARD_META.merchants = (r) => (r.rep ? av(r.rep) : \"\") + (yr(r) ? `<span>${yr(r)}</span>` : lvl(r.interest)) + (yes(r.investor_lead) ? `<span title=\"Investor lead\">💰</span>` : \"\");\n\n/* ---- Keep the team list current without a reload (people added in the Directory show up everywhere) ---- */\nfunction syncTeam() {\n  const rows = (S.rows.directory || []).filter(r => r.name && !/^no$/i.test(r.active || \"\"));\n  if (!rows.length) return;\n  const old = new Set(CFG.team.map(t => t.name));\n  const ai = CFG.team.find(t => t.name === \"AI Agent\");\n  const next = rows.map(r => ({ ...(CFG.team.find(t => t.name === r.name) || {}), name: r.name, color: r.color || colorOf(r.name), full_name: r.full_name || \"\", title: r.title || \"\",\n    email: r.email || \"\", phone: r.phone || \"\", role: r.role || \"Member\", expertise: parseMulti(r.expertise) }));\n  if (ai) next.push(ai);\n  const changed = next.length !== CFG.team.length || next.some((t, i) => !CFG.team[i] || CFG.team[i].name !== t.name || CFG.team[i].email !== t.email || CFG.team[i].full_name !== t.full_name);\n  if (!changed) return;\n  CFG.team.splice(0, CFG.team.length, ...next);\n  for (const t of CFG.team) TEAM[t.name] = t.color;\n  const names = CFG.team.map(t => t.name);\n  for (const kd of Object.values(CFG.kinds)) for (const [, fs] of kd.sections) for (const f of fs) {\n    if (Array.isArray(f.o) && f.o.filter(x => old.has(x)).length >= Math.min(3, old.size)) f.o.splice(0, f.o.length, ...names);\n  }\n  const box = $(\".rail .team\"); if (box) box.innerHTML = CFG.team.map(t => `<span><i style=\"background:${t.color}\"></i>${esc(t.name)}</span>`).join(\"\");\n}\n\n/* ---------------- V10: unlimited contacts ---------------- */\nconst contactCount = (r) => parseMulti(r.contacts).filter(c => c.name || c.email || c.phone).length;\nconst mainContactCell = (r) => {\n  const more = contactCount(r), first = parseMulti(r.contacts)[0] || {};\n  const name = r.contact_name || first.name, sub = r.contact_name ? (r.contact_title || r.contact_phone || r.contact_email) : (first.title || first.phone || first.email);\n  if (!name) return dash;\n  const extra = r.contact_name ? more : more - 1;\n  return `<span class=\"cell2\"><span class=\"name\" style=\"font-weight:400\">${esc(name)}${extra > 0 ? ` <span class=\"pts\" title=\"${esc(plural(extra, \"more contact\"))}\">+${extra}</span>` : \"\"}</span><span class=\"subline\">${esc(sub || \"\")}</span></span>`;\n};\n\n/* ---------------- V11: dated call notes ---------------- */\nconst cnTheirNames = () => {\n  const r = { ...S.base, ...S.draft }, out = [];\n  const add = (n) => { n = String(n || \"\").trim(); if (n && !out.some(x => x.toLowerCase() === n.toLowerCase())) out.push(n); };\n  add(r.contact_name); parseMulti(r.contacts).forEach(c => add(c.name));\n  if (S.kind === \"investors\" || S.kind === \"backers\") add(r.name);\n  return out;\n};\nconst cnChip = (name, side, on) => `<button type=\"button\" class=\"chip${side === \"ours\" ? \"\" : \" tag\"}\" data-mw-tog=\"${esc(name)}\" data-side=\"${side}\" aria-pressed=\"${on}\">${side === \"ours\" ? av(name) : \"\"}<span>${esc(name)}</span></button>`;\nconst cnFile = (f) => `<span class=\"chip on file\" data-cn-fid=\"${esc(f.id)}\" data-name=\"${esc(f.name)}\" data-size=\"${esc(f.size || 0)}\" data-type=\"${esc(f.type || \"\")}\">${fileLinkHtml(f)}<button type=\"button\" class=\"mw-x\" data-cn-fdel aria-label=\"Remove ${esc(f.name)}\">✕</button></span>`;\nfunction cnCard(c, theirs) {\n  const pickedT = new Set(c.theirs || []), pickedO = new Set(c.ours || []);\n  const tNames = [...new Set([...theirs, ...(c.theirs || [])])], oNames = [...new Set([...teamNames(), ...(c.ours || [])])];\n  return `<div class=\"cn-card\" data-mw-item data-cid=\"${esc(c.id || \"\")}\" data-by=\"${esc(c.by || S.me.name)}\" data-at=\"${esc(c.at || new Date().toISOString())}\">\n    <div class=\"cn-head\"><label class=\"cn-date\"><span class=\"mw-l\">Date of the call <b class=\"req\">*</b></span><input class=\"input\" type=\"date\" data-sub=\"date\" value=\"${esc(c.date || \"\")}\" max=\"${today()}\" required></label>\n      <span class=\"cn-by\">${c.by ? `Logged by ${esc(c.by)}${c.at ? \" · \" + esc(ago(c.at)) : \"\"}` : \"New note\"}</span><button type=\"button\" class=\"mw-x\" data-mw-del title=\"Delete this note\">Delete</button></div>\n    <div class=\"cn-who\"><span class=\"mw-l\">Who was on the call (their side)</span>\n      <div class=\"chips\">${tNames.length ? tNames.map(n => cnChip(n, \"theirs\", pickedT.has(n))).join(\"\") : `<span class=\"faint\">No contacts on this record yet. Add them under Contacts, or type a name.</span>`}</div>\n      <div class=\"mw-addrow cn-addname\"><input class=\"input\" data-cn-name placeholder=\"Someone else on the call\" aria-label=\"Add a name\"><button type=\"button\" class=\"btn sm\" data-cn-addname>Add</button></div></div>\n    <div class=\"cn-who\"><span class=\"mw-l\">Our team on the call</span><div class=\"chips\">${oNames.map(n => cnChip(n, \"ours\", pickedO.has(n))).join(\"\")}</div></div>\n    <label class=\"cn-notes\"><span class=\"mw-l\">Notes — paste them here</span><textarea class=\"input\" data-sub=\"notes\" rows=\"5\" placeholder=\"Paste or type the call notes\">${esc(c.notes || \"\")}</textarea></label>\n    <div class=\"cn-filesrow\"><div class=\"chips cn-files\">${(c.files || []).map(cnFile).join(\"\")}</div><label class=\"btn sm mw-up\">⬆ Upload notes file<input type=\"file\" data-cn-file multiple hidden></label></div>\n  </div>`;\n}\nMW.callnotes = (f, val) => {\n  const list = parseMulti(val), theirs = cnTheirNames();\n  return `<div class=\"mw\" data-mw=\"callnotes\">${mwHidden(f, val)}\n    <div class=\"cn-bar\"><button type=\"button\" class=\"btn sm primary\" data-mw-add>+ Add call notes</button><span class=\"faint\">${list.length ? plural(list.length, \"dated note\") + \", newest first\" : \"No call notes yet\"}</span></div>\n    <div class=\"mw-list cn-list\">${list.map(c => cnCard(c, theirs)).join(\"\")}</div></div>`;\n};\nfunction cnCollect(w) {\n  return $$(\".cn-card\", w).map(card => ({\n    id: card.dataset.cid || \"\", date: $('[data-sub=\"date\"]', card).value, by: card.dataset.by, at: card.dataset.at,\n    theirs: $$('[data-side=\"theirs\"]', card).filter(b => b.getAttribute(\"aria-pressed\") === \"true\").map(b => b.dataset.mwTog),\n    ours: $$('[data-side=\"ours\"]', card).filter(b => b.getAttribute(\"aria-pressed\") === \"true\").map(b => b.dataset.mwTog),\n    notes: $('[data-sub=\"notes\"]', card).value,\n    files: $$(\"[data-cn-fid]\", card).map(c => ({ id: Number(c.dataset.cnFid), name: c.dataset.name, size: Number(c.dataset.size) || 0, type: c.dataset.type })),\n  }));\n}\nasync function cnUpload(card, list) {\n  const w = card.closest(\".mw\");\n  for (const file of [...list]) {\n    if (file.size > 15 * 1024 * 1024) { toast(`${file.name} is over 15 MB`, true); continue; }\n    toast(`Uploading ${file.name}…`);\n    try {\n      const res = await fetch(\"/api/v2/x/files\", { method: \"POST\", credentials: \"same-origin\", body: file, headers: { \"content-type\": file.type || \"application/octet-stream\", \"x-file-name\": encodeURIComponent(file.name), \"x-cs\": \"1\" } });\n      const d = await res.json().catch(() => ({}));\n      if (!res.ok) throw new Error(d.error || `Upload failed (${res.status})`);\n      $(\".cn-files\", card).insertAdjacentHTML(\"beforeend\", cnFile(d)); mwSync(w);\n    } catch (e) { toast(e.message, true); }\n  }\n}\nfunction cnClick(e, w) {\n  if (w.dataset.mw !== \"callnotes\") return false;\n  const card = e.target.closest(\".cn-card\");\n  if (e.target.closest(\"[data-cn-fdel]\")) { e.target.closest(\"[data-cn-fid]\").remove(); mwSync(w); return true; }\n  if (e.target.closest(\"[data-cn-addname]\")) {\n    const inp = $(\"[data-cn-name]\", card), n = inp.value.trim(); if (!n) { inp.focus(); return true; }\n    const chips = $(\".cn-who .chips\", card); $(\".faint\", chips) && $(\".faint\", chips).remove();\n    if (!$$('[data-side=\"theirs\"]', card).some(b => b.dataset.mwTog.toLowerCase() === n.toLowerCase())) chips.insertAdjacentHTML(\"beforeend\", cnChip(n, \"theirs\", true));\n    inp.value = \"\"; mwSync(w); return true;\n  }\n  if (e.target.closest(\"[data-mw-add]\")) {\n    $(\".cn-list\", w).insertAdjacentHTML(\"afterbegin\", cnCard({ date: today(), by: S.me.name, at: new Date().toISOString(), ours: [S.me.name] }, cnTheirNames()));\n    mwSync(w); const t = $('.cn-card [data-sub=\"notes\"]', w); t && t.focus(); return true;\n  }\n  return false;\n}\nfunction refreshCallNotes() {\n  const w = $('.drawer [data-mw=\"callnotes\"]'); if (!w) return;\n  const f = K().fields.find(x => x.k === \"call_notes\"); const hid = $(\"input[type=hidden][data-input]\", w);\n  const keep = normMulti(\"callnotes\", cnCollect(w));\n  w.outerHTML = MW.callnotes(f, keep || hid.value);\n}\nfunction callNotesMissingDate() {\n  const v = S.draft.call_notes; if (v === undefined) return false;\n  return parseMulti(v).some(c => !/^\\d{4}-\\d{2}-\\d{2}$/.test(String(c.date || \"\")));\n}\nconst lastNote = (r) => { const l = parseMulti(r.call_notes); return l.length ? l[0] : null; };\n\n/* ---------------- V12: where our clients are (US cities, cities, countries) ---------------- */\nconst US_STATES = { AL: \"Alabama\", AK: \"Alaska\", AZ: \"Arizona\", AR: \"Arkansas\", CA: \"California\", CO: \"Colorado\", CT: \"Connecticut\", DE: \"Delaware\", DC: \"District of Columbia\", FL: \"Florida\", GA: \"Georgia\", HI: \"Hawaii\", ID: \"Idaho\", IL: \"Illinois\", IN: \"Indiana\", IA: \"Iowa\", KS: \"Kansas\", KY: \"Kentucky\", LA: \"Louisiana\", ME: \"Maine\", MD: \"Maryland\", MA: \"Massachusetts\", MI: \"Michigan\", MN: \"Minnesota\", MS: \"Mississippi\", MO: \"Missouri\", MT: \"Montana\", NE: \"Nebraska\", NV: \"Nevada\", NH: \"New Hampshire\", NJ: \"New Jersey\", NM: \"New Mexico\", NY: \"New York\", NC: \"North Carolina\", ND: \"North Dakota\", OH: \"Ohio\", OK: \"Oklahoma\", OR: \"Oregon\", PA: \"Pennsylvania\", RI: \"Rhode Island\", SC: \"South Carolina\", SD: \"South Dakota\", TN: \"Tennessee\", TX: \"Texas\", UT: \"Utah\", VT: \"Vermont\", VA: \"Virginia\", WA: \"Washington\", WV: \"West Virginia\", WI: \"Wisconsin\", WY: \"Wyoming\", PR: \"Puerto Rico\" };\nconst STATE_CODE = Object.fromEntries(Object.entries(US_STATES).flatMap(([c, n]) => [[c.toLowerCase(), c], [n.toLowerCase(), c]]));\nconst titleCase = (s) => String(s || \"\").trim().replace(/\\s+/g, \" \").toLowerCase().replace(/(^|[\\s\\-'.])([a-z])/g, (m, a, b) => a + b.toUpperCase());\nconst normCountry = (c) => {\n  if (isUS(c)) return \"United States\";\n  const hit = COUNTRIES.find(([n, code]) => n.toLowerCase() === String(c).trim().toLowerCase() || code.toLowerCase() === String(c).trim().toLowerCase());\n  if (hit) return hit[0];\n  if (/^(uk|great britain|england|scotland|wales|britain)$/i.test(String(c).trim())) return \"United Kingdom\";\n  if (/^(uae|emirates)$/i.test(String(c).trim())) return \"United Arab Emirates\";\n  return titleCase(c);\n};\nconst usState = (s) => STATE_CODE[String(s || \"\").trim().toLowerCase().replace(/\\.$/, \"\")] || \"\";\nfunction placeOf(r) {\n  const country = normCountry(r.country), city = titleCase(r.city), us = country === \"United States\";\n  const st = us ? usState(r.state) : \"\";\n  return { country, us, city, st, cityKey: city ? `${city.toLowerCase()}|${us ? st : \"\"}|${country.toLowerCase()}` : \"\",\n    cityLabel: city ? (us ? `${city}${st ? \", \" + st : \"\"}` : `${city}, ${flagOf(country) ? flagOf(country) + \" \" : \"\"}${country}`) : \"\" };\n}\nconst placeMatch = (r, p) => { const x = placeOf(r); return p.type === \"country\" ? x.country === p.key : x.cityKey === p.key; };\nconst LOC_SCOPE = { clients: \"Active clients\", merchants: \"Pipeline leads\", both: \"Both\" };\nS.locScope = localStorage.getItem(\"cs.locScope\") || \"clients\";\nfunction locRows(scope) {\n  return scope === \"merchants\" ? (S.rows.merchants || []) : scope === \"both\" ? allClients() : (S.rows.clients || []).filter(r => !/^churned$/i.test(r.client_status || \"\"));\n}\nfunction locStats(scope) {\n  const rows = locRows(scope), us = new Map(), cities = new Map(), countries = new Map(); let noPlace = 0;\n  const bump = (m, key, label, r, extra) => {\n    if (!m.has(key)) m.set(key, { key, label, n: 0, clients: 0, leads: 0, revenue: 0, fees: 0, ...extra });\n    const g = m.get(key); g.n++; r.lifecycle === \"active\" ? g.clients++ : g.leads++; g.revenue += Number(r.revenue) || 0; g.fees += feeOf(r).v || 0;\n  };\n  for (const r of rows) {\n    const p = placeOf(r);\n    bump(countries, p.country, `${flagOf(p.country) ? flagOf(p.country) + \" \" : \"\"}${p.country}`, r, { country: p.country });\n    if (!p.city) { noPlace++; continue; }\n    bump(cities, p.cityKey, p.cityLabel, r, {});\n    if (p.us) bump(us, p.cityKey, p.cityLabel, r, {});\n  }\n  const sort = (m) => [...m.values()].sort((a, b) => b.n - a.n || b.revenue - a.revenue || a.label.localeCompare(b.label));\n  return { rows, us: sort(us), cities: sort(cities), countries: sort(countries), noPlace, states: new Set([...us.values()].map(g => g.label.split(\", \")[1]).filter(Boolean)).size };\n}\nfunction locTable(list, type) {\n  if (!list.length) return `<p class=\"ov-empty\">Nothing here yet. Add a city and country on client records.</p>`;\n  const max = Math.max(...list.map(g => g.n));\n  return `<div class=\"rep-wrap\"><table class=\"rep loc\"><thead><tr><th>${type === \"country\" ? \"Country\" : \"City\"}</th><th class=\"num\">Clients</th><th class=\"num\">Leads</th><th class=\"num\">Yearly revenue</th><th class=\"num\">Addressable fees</th></tr></thead><tbody>\n    ${list.map(g => `<tr class=\"loc-row\" data-loc-type=\"${type}\" data-loc-key=\"${esc(g.key)}\" data-loc-label=\"${esc(g.label)}\" tabindex=\"0\">\n      <td><span class=\"rep-bar\"><i style=\"width:${Math.round(100 * g.n / max)}%\"></i></span>${esc(g.label)}</td>\n      <td class=\"num\">${g.clients || `<span class=\"faint\">0</span>`}</td><td class=\"num\">${g.leads || `<span class=\"faint\">0</span>`}</td>\n      <td class=\"num\">${esc(money(g.revenue)) || `<span class=\"faint\">—</span>`}</td><td class=\"num\">${esc(money(g.fees)) || `<span class=\"faint\">—</span>`}</td></tr>`).join(\"\")}\n  </tbody></table></div>`;\n}\nfunction openLocations(tab) {\n  let t = tab || \"us\";\n  modal(`<div class=\"loc-h\"><h2>Where our clients are</h2><span class=\"seg loc-scope\">${Object.entries(LOC_SCOPE).map(([k, l]) => `<button data-scope=\"${k}\" aria-pressed=\"${S.locScope === k}\">${l}</button>`).join(\"\")}</span></div>\n    <div class=\"loc-sum\"></div>\n    <div class=\"tabs loc-tabs\" role=\"tablist\"><button data-t=\"us\">US cities</button><button data-t=\"cities\">All cities</button><button data-t=\"countries\">Countries</button></div>\n    <div class=\"loc-body\"></div><p class=\"m-sub loc-tip\">Tap a row to see those clients.</p>\n    <div class=\"m-foot\"><button class=\"btn ghost\" data-close>Close</button></div>`, (box) => {\n    const draw = () => {\n      const s = locStats(S.locScope);\n      $(\".loc-sum\", box).innerHTML = `<span><b>${s.us.length}</b> US cities</span><span><b>${s.states}</b> states</span><span><b>${s.countries.length}</b> ${s.countries.length === 1 ? \"country\" : \"countries\"}</span><span><b>${s.rows.length}</b> ${LOC_SCOPE[S.locScope].toLowerCase()}</span>${s.noPlace ? `<span class=\"faint\">${s.noPlace} with no city yet</span>` : \"\"}`;\n      $$(\".loc-tabs button\", box).forEach(b => b.setAttribute(\"aria-selected\", String(b.dataset.t === t)));\n      $(\".loc-body\", box).innerHTML = t === \"countries\" ? locTable(s.countries, \"country\") : locTable(t === \"us\" ? s.us : s.cities, \"city\");\n      $$(\".loc-scope button\", box).forEach(b => b.setAttribute(\"aria-pressed\", String(b.dataset.scope === S.locScope)));\n    };\n    box.onclick = (e) => {\n      const tb = e.target.closest(\".loc-tabs [data-t]\"); if (tb) { t = tb.dataset.t; return draw(); }\n      const sc = e.target.closest(\"[data-scope]\"); if (sc) { S.locScope = sc.dataset.scope; localStorage.setItem(\"cs.locScope\", S.locScope); return draw(); }\n      if (e.target.closest(\"[data-close]\")) return closeModal();\n      const row = e.target.closest(\".loc-row\"); if (row) { closeModal(); showPlace({ type: row.dataset.locType, key: row.dataset.locKey, label: row.dataset.locLabel }); }\n    };\n    box.onkeydown = (e) => { if (e.key === \"Enter\" && e.target.closest(\".loc-row\")) e.target.click(); };\n    draw();\n  });\n}\nfunction showPlace(p) {\n  const kind = S.locScope === \"merchants\" ? \"merchants\" : \"clients\";\n  switchKind(kind); S.place = p; renderMain();\n  if (S.locScope === \"both\") toast(`Showing active clients in ${p.label}. Switch to Merchant Pipeline to see leads there.`);\n}\nfunction locCards() {\n  const s = locStats(S.locScope);\n  const scope = LOC_SCOPE[S.locScope].toLowerCase();\n  return [\n    { html: `<button type=\"button\" class=\"ov-card loc-card\" data-loc=\"us\" title=\"See the breakdown\"><span class=\"ov-l\">US cities with ${esc(scope)}</span><span class=\"ov-v\">${s.us.length}</span><span class=\"ov-s\">${s.states} state${s.states === 1 ? \"\" : \"s\"}${s.us[0] ? ` · most in ${esc(s.us[0].label)} (${s.us[0].n})` : \"\"}</span></button>` },\n    { html: `<button type=\"button\" class=\"ov-card loc-card\" data-loc=\"countries\" title=\"See the breakdown\"><span class=\"ov-l\">Countries with ${esc(scope)}</span><span class=\"ov-v\">${s.countries.length}</span><span class=\"ov-s\">${esc(s.countries.slice(0, 4).map(g => g.label).join(\"  \")) || \"—\"}</span></button>` },\n  ];\n}\n\n/* ---------------- V13: legal approval, agreements, compliance, access ---------------- */\nconst isAdminC = () => !!(S.me && S.me.admin);\nconst approverNames = () => [...new Set([...(S.rows.directory || []).filter(r => parseMulti(r.expertise).includes(\"Legal\")).map(r => r.name),\n  ...CFG.team.filter(t => (t.expertise || []).includes(\"Legal\")).map(t => t.name), \"Jared\"])];\nconst isApproverC = () => !!(S.me && (S.me.approver || approverNames().includes(S.me.name)));\nconst needsAppr = (k, r) => k === \"compliance\" || (k === \"library\" && /^legal$/i.test(r.category || \"\"));\nconst apprPill = (r) => r.approval === \"Approved\" ? `<span class=\"okc\">✓ Approved${r.approved_by ? \" by \" + esc(r.approved_by) : \"\"}</span>`\n  : r.approval === \"Sent back\" ? `<span class=\"warn\">Sent back</span>` : `<span class=\"appr-wait\">⚖️ Waiting for Jared</span>`;\nconst lockedNote = `<span class=\"appr-wait\" title=\"Jared needs to approve this before anyone else can open it\">🔒 Locked until Jared approves</span>`;\nMW.approval = (f, val) => {\n  const opts = [...f.o]; if (val && !opts.includes(val)) opts.unshift(val);\n  return `<select class=\"input\" id=\"f_${f.k}\" data-input=\"${f.k}\" ${isApproverC() ? \"\" : `disabled title=\"Only Jared can change this\"`}><option value=\"\">—</option>${opts.map(o => `<option${o === val ? \" selected\" : \"\"}>${esc(o)}</option>`).join(\"\")}</select>${isApproverC() ? \"\" : `<small class=\"faint\">Only Jared can approve. Saving changes sends it to him.</small>`}`;\n};\nObject.assign(ACT_SHOW, {\n  approve: (r) => isApproverC() && needsAppr(S.kind, r) && r.approval !== \"Approved\",\n  send_back: (r) => isApproverC() && needsAppr(S.kind, r) && r.approval !== \"Sent back\",\n  file_agreement: (r) => /^signed$/i.test(r.status || \"\"),\n});\n// Files: only admins can open them, and locked approvals show as locked\nconst fileLinkHtml = (f, cls) => (isAdminC() || isApproverC())\n  ? `<a class=\"${cls || \"chip-open\"}\" href=\"/api/v2/x/files/${esc(f.id)}\" target=\"_blank\" rel=\"noopener\">📄 ${esc(f.name)}</a>`\n  : `<span class=\"${cls || \"chip-open\"} locked\" title=\"Only admins can open files\">🔒 ${esc(f.name)}</span>`;\n\n/* ---- Library: approval column + locked state ---- */\n{\n  const baseFacts = FACTS.library;\n  FACTS.library = (r) => baseFacts(r) + (needsAppr(\"library\", r) ? apprPill(r) : \"\") + (r._locked ? lockedNote : \"\");\n}\nQUICK.library = [[\"usable\", \"Approved\"], [\"all\", \"All\"], [\"mine\", \"Mine\"], [\"legal_wait\", \"Waiting for Jared\"], [\"review\", \"Needs review\"], [\"retired\", \"Retired\"]];\nQFILTER.legal_wait = (r) => needsAppr(S.kind, r) && r.approval !== \"Approved\";\n{\n  const baseUsable = QFILTER.usable;\n  QFILTER.usable = (r) => baseUsable(r) && !(needsAppr(\"library\", r) && r.approval !== \"Approved\");\n}\n\n/* ---- Compliance ---- */\nObject.assign(QUICK, {\n  compliance: [[\"all\", \"All\"], [\"c_have\", \"Have it\"], [\"c_req\", \"Requested\"], [\"legal_wait\", \"Waiting for Jared\"], [\"c_exp\", \"Expiring in 60 days\"], [\"mine\", \"Mine\"]],\n  agreements: [[\"all\", \"All\"], [\"ag_active\", \"Active\"], [\"ag_renew\", \"Renewing in 90 days\"], [\"mine\", \"Mine\"]],\n});\nObject.assign(QFILTER, {\n  c_have: (r) => /^have it$/i.test(r.status || \"\"), c_req: (r) => /^(requested|in progress)$/i.test(r.status || \"\"),\n  c_exp: (r) => !!r.expires_on && days(r.expires_on, today()) <= 60 && /^have it$/i.test(r.status || \"\"),\n  ag_active: (r) => /^active$/i.test(r.status || \"\"), ag_renew: (r) => !!r.renewal_date && days(r.renewal_date, today()) <= 90 && days(r.renewal_date, today()) >= 0,\n});\nObject.assign(EXTRA_FILTER, { compliance: [\"state\", \"State\"], agreements: [\"agreement_type\", \"Type\"] });\nObject.assign(DEFAULTS, {\n  compliance: () => ({ status: \"Requested\", approval: \"Pending Jared's approval\", owner: S.me.name, requested_on: today() }),\n  agreements: () => ({ status: \"Active\", owner: S.me.name, signed_on: today() }),\n});\nfor (const k of [\"compliance\", \"agreements\"]) PAL_SUB[k] = (r) => [stageOf(r, k), k === \"compliance\" ? r.state : r.counterparty].filter(Boolean).join(\" · \");\nObject.assign(SUBLINE, {\n  compliance: (r) => [r.cert_type, r.state && !/^not state/i.test(r.state) ? r.state : r.country].filter(Boolean).join(\" · \"),\n  agreements: (r) => [r.agreement_type, r.counterparty].filter(Boolean).join(\" · \"),\n});\nObject.assign(CARD_META, {\n  compliance: (r) => r.approval === \"Approved\" ? `<span class=\"okc\">✓ Jared</span>` : `<span class=\"appr-wait\">⚖️ Jared</span>`,\n  agreements: (r) => r.renewal_date ? `<span>Renews ${esc(fmtDate(r.renewal_date))}</span>` : \"\",\n});\nObject.assign(FACTS, {\n  compliance: (r) => [stagePill(r.status), apprPill(r), r.state ? `<span>${esc(r.state)}</span>` : \"\", r.cert_type ? `<span>${esc(r.cert_type)}</span>` : \"\",\n    r.owner ? person(r.owner) : \"\", r.expires_on ? `<span>Expires ${dueShort(r.expires_on)}</span>` : \"\", r._locked ? lockedNote : \"\"].filter(Boolean).join(\"\"),\n  agreements: (r) => [stagePill(r.status), r.agreement_type ? `<span>${esc(r.agreement_type)}</span>` : \"\", r.counterparty ? `<span>with ${esc(r.counterparty)}</span>` : \"\",\n    r.signed_on ? `<span>Signed ${esc(fmtDate(r.signed_on))}</span>` : \"\", r.renewal_date ? `<span>Renews ${dueShort(r.renewal_date)}</span>` : \"\", r.value ? `<span>${esc(money(r.value))}</span>` : \"\",\n    r.envelope_id ? `<span class=\"okc\">From DocuSign</span>` : \"\"].filter(Boolean).join(\"\"),\n});\nfunction columnsV13() {\n  const name = (main, sub) => `<span class=\"cell2\"><span class=\"name\">${esc(main || \"Untitled\")}</span><span class=\"subline\">${esc(sub || \"\")}</span></span>`;\n  const files = (r) => { const f = parseMulti(r.files); return r._locked ? lockedNote : f.length ? f.slice(0, 2).map(x => fileLinkHtml(x, \"\")).join(\"<br>\") + (f.length > 2 ? ` <small>+${f.length - 2}</small>` : \"\") : dash; };\n  if (S.kind === \"library\") return [\n    { k: \"name\", l: \"Document\", r: r => name(r.name, r.description) },\n    { k: \"category\", l: \"Category\", r: r => esc(r.category) || dash },\n    { k: \"status\", l: \"Status\", r: r => stagePill(r.status) },\n    { k: \"approval\", l: \"Legal approval\", r: r => needsAppr(\"library\", r) ? apprPill(r) : `<span class=\"faint\">Not needed</span>` },\n    { k: \"_files\", l: \"Files\", r: files },\n    { k: \"version\", l: \"Version\", r: r => r.version ? \"v\" + esc(r.version) : dash },\n    { k: \"owner\", l: \"Owner\", r: r => person(r.owner) },\n  ];\n  if (S.kind === \"compliance\") return [\n    { k: \"name\", l: \"Certification\", r: r => name(r.name, r.cert_type) },\n    { k: \"status\", l: \"Status\", r: r => stagePill(r.status) },\n    { k: \"approval\", l: \"Jared\", r: r => apprPill(r) },\n    { k: \"state\", l: \"State\", r: r => esc(r.state) || (r.country ? esc(r.country) : dash) },\n    { k: \"_req\", l: \"Requested by\", r: r => namesCell(parseMulti(r.requested_by).map(x => x.name), \"client\") },\n    { k: \"expires_on\", l: \"Expires\", r: r => /^have it$/i.test(r.status || \"\") ? dueCell(r.expires_on) : (esc(fmtDate(r.expires_on)) || dash) },\n    { k: \"owner\", l: \"Owner\", r: r => person(r.owner) },\n    { k: \"_files\", l: \"Proof\", r: files },\n  ];\n  if (S.kind === \"agreements\") return [\n    { k: \"title\", l: \"Agreement\", r: r => name(r.title, r.counterparty) },\n    { k: \"agreement_type\", l: \"Type\", r: r => esc(r.agreement_type) || dash },\n    { k: \"status\", l: \"Status\", r: r => stagePill(r.status) },\n    { k: \"signed_on\", l: \"Signed\", r: r => esc(fmtDate(r.signed_on)) || dash },\n    { k: \"renewal_date\", l: \"Renews\", r: r => r.renewal_date ? dueCell(r.renewal_date) : dash },\n    { k: \"value\", l: \"Value\", num: 1, r: r => esc(money(r.value)) || dash },\n    { k: \"owner\", l: \"Owner\", r: r => person(r.owner) },\n    { k: \"_files\", l: \"Signed copy\", r: files },\n  ];\n  return null;\n}\nfunction kpisV13(rows) {\n  const cnt = (fn) => rows.filter(fn).length;\n  if (S.kind === \"compliance\") return [\n    { v: cnt(QFILTER.c_have), l: \"We have\", q: \"c_have\" }, { v: cnt(QFILTER.c_req), l: \"Requested / in progress\", q: \"c_req\" },\n    { v: cnt(QFILTER.legal_wait), l: \"Waiting for Jared\", q: \"legal_wait\", alert: cnt(QFILTER.legal_wait) > 0 },\n    { v: cnt(QFILTER.c_exp), l: \"Expiring in 60 days\", q: \"c_exp\", alert: cnt(QFILTER.c_exp) > 0 },\n    { v: new Set(rows.map(r => r.state).filter(s => s && !/^(all states|not state)/i.test(s))).size, l: \"States covered\" },\n  ];\n  if (S.kind === \"agreements\") return [\n    { v: cnt(QFILTER.ag_active), l: \"Active agreements\", q: \"ag_active\" }, { v: cnt(QFILTER.ag_renew), l: \"Renewing in 90 days\", q: \"ag_renew\", alert: cnt(QFILTER.ag_renew) > 0 },\n    { v: money(rows.filter(QFILTER.ag_active).reduce((a, r) => a + (Number(r.value) || 0), 0)) || \"—\", l: \"Active contract value\" }, { v: rows.length, l: \"All agreements\", q: \"all\" },\n  ];\n  if (S.kind === \"library\") {\n    const base = kpisV8(rows) || [];\n    return [...base.slice(0, 2), { v: cnt(QFILTER.legal_wait), l: \"Waiting for Jared\", q: \"legal_wait\", alert: cnt(QFILTER.legal_wait) > 0 }, ...base.slice(2)];\n  }\n  return null;\n}\n\n/* ---- Subscription clients ---- */\nQUICK.clients = [...QUICK.clients.filter(([k]) => k !== \"subs\"), [\"subs\", \"Subscription\"]];\nQUICK.merchants = [...QUICK.merchants.filter(([k]) => k !== \"subs\"), [\"subs\", \"Subscription\"]];\nQFILTER.subs = (r) => yes(r.subscription);\n{\n  const bc = FACTS.clients, bm = FACTS.merchants;\n  const sub = (r) => yes(r.subscription) ? `<span class=\"sub-badge\">Subscription${r.mrr ? ` · ${esc(money(r.mrr))}/mo` : \"\"}</span>` : \"\";\n  FACTS.clients = (r) => bc(r) + sub(r);\n  FACTS.merchants = (r) => bm(r) + sub(r);\n}\n\n/* ---- Change my password ---- */\nfunction openPassword() {\n  modal(`<h2>Change your password</h2><p class=\"m-sub\">This replaces the team passcode for your account. Use at least 10 characters.</p>\n    <label class=\"m-w2\">Current password (or the team passcode if you haven't set one)<input class=\"input\" type=\"password\" data-k=\"cur\" autocomplete=\"current-password\" autofocus></label>\n    <label class=\"m-w2\">New password<input class=\"input\" type=\"password\" data-k=\"new\" autocomplete=\"new-password\"></label>\n    <label class=\"m-w2\">New password again<input class=\"input\" type=\"password\" data-k=\"new2\" autocomplete=\"new-password\"></label>\n    <div class=\"m-foot\"><button class=\"btn ghost\" data-close>Cancel</button><button class=\"btn primary\" data-save>Change password</button></div>`, (box) => {\n    const v = (k) => $(`[data-k=\"${k}\"]`, box).value;\n    $(\"[data-close]\", box).onclick = closeModal;\n    $(\"[data-save]\", box).onclick = async () => {\n      if (v(\"new\").length < 10) return toast(\"Use at least 10 characters.\", true);\n      if (v(\"new\") !== v(\"new2\")) return toast(\"The new passwords don't match.\", true);\n      try { await api(\"POST\", \"/api/v2/x/password\", { current: v(\"cur\"), next: v(\"new\") }); closeModal(); toast(\"Password changed. Use it next time you sign in.\"); }\n      catch (e) { fail(e); }\n    };\n  });\n}\n\n/* ---------------- V14: exports need Harrison's approval ---------------- */\nS.exports = [];\nconst isOwnerC = () => !!(S.me && S.me.owner);\nasync function loadExports() { try { S.exports = (await api(\"GET\", \"/api/v2/x/export\")).items || []; } catch { S.exports = S.exports || []; } }\nfunction exportScopeLabel() {\n  const parts = [K().label];\n  const q = (QUICK[S.kind] || []).find(([v]) => v === S.quick); if (q && S.quick !== \"all\") parts.push(q[1]);\n  if (S.f.owner) parts.push(`owner ${S.f.owner}`); if (S.f.stage) parts.push(S.f.stage); if (S.f.extra) parts.push(S.f.extra);\n  if (S.place) parts.push(S.place.label); if (S.q) parts.push(`“${S.q}”`);\n  return parts.join(\" · \");\n}\nasync function downloadExport(id) {\n  try {\n    const res = await fetch(`/api/v2/x/export/${id}/download`, { credentials: \"same-origin\" });\n    if (!res.ok) { const d = await res.json().catch(() => ({})); throw new Error(d.error || `Download failed (${res.status})`); }\n    const blob = await res.blob(), cd = res.headers.get(\"content-disposition\") || \"\", m = /filename=\"([^\"]+)\"/.exec(cd);\n    const a = document.createElement(\"a\"); a.href = URL.createObjectURL(blob); a.download = m ? m[1] : \"chargesecured-export.csv\"; a.click(); URL.revokeObjectURL(a.href);\n    toast(\"Export downloaded\"); await loadExports(); if (S.kind === \"overview\") renderOverview();\n  } catch (e) { toast(e.message, true); }\n}\nasync function requestExport() {\n  if (!CFG.kinds[S.kind]) return toast(\"Open a tab to export it.\");\n  const rows = S.visible || filtered(), ids = rows.map(r => r.id), label = `${exportScopeLabel()} · ${plural(rows.length, \"record\")}`;\n  if (!ids.length) return toast(\"There's nothing in this view to export.\", true);\n  if (isOwnerC()) {\n    try { const x = await api(\"POST\", \"/api/v2/x/export\", { kind: S.kind, ids, label }); await downloadExport(x.id); } catch (e) { fail(e); }\n    return;\n  }\n  modal(`<h2>Request an export</h2><p class=\"m-sub\">Exports need Harrison's approval. He'll get a Slack message; once he approves, you can download it once within 24 hours.</p>\n    <div class=\"exp-what\"><b>${esc(label)}</b></div>\n    <label class=\"m-w2\">Why do you need it?<textarea class=\"input\" data-k=\"why\" rows=\"3\" placeholder=\"e.g. Sharing the Q4 pipeline with our auditor\" autofocus></textarea></label>\n    <div class=\"m-foot\"><button class=\"btn ghost\" data-close>Cancel</button><button class=\"btn primary\" data-send>Send request</button></div>`, (box) => {\n    $(\"[data-close]\", box).onclick = closeModal;\n    $(\"[data-send]\", box).onclick = async () => {\n      const why = $(\"[data-k=why]\", box).value.trim();\n      if (why.length < 3) return toast(\"Say briefly why you need it.\", true);\n      try { await api(\"POST\", \"/api/v2/x/export\", { kind: S.kind, ids, label, reason: why }); closeModal(); toast(\"Sent to Harrison for approval. You'll get a Slack message when it's approved.\"); loadExports(); }\n      catch (e) { fail(e); }\n    };\n  });\n}\nasync function decideExport(id, approve) {\n  let note = \"\";\n  if (!approve) { note = prompt(\"Reason (optional):\") || \"\"; }\n  try { await api(\"POST\", `/api/v2/x/export/${id}/decide`, { approve, note }); toast(approve ? \"Approved — they can download it once\" : \"Denied — they've been told\"); await loadExports(); renderOverview(); }\n  catch (e) { fail(e); }\n}\nfunction exportsHtml() {\n  const pend = S.exports.filter(x => x.status === \"Pending\");\n  if (isOwnerC()) {\n    if (!pend.length) return \"\";\n    return `<section class=\"ov-panel exp-panel\"><h2>Export requests <span>${pend.length}</span></h2>${pend.map(x => `<div class=\"inb\"><div class=\"inb-t\"><b>${esc(x.requested_by)} wants ${esc(x.label)}</b><small>${esc(x.reason || \"\")} · ${esc(ago(x.requested_at))}</small></div>\n      <div class=\"inb-a\"><button class=\"btn sm primary\" data-exp-ok=\"${x.id}\">Approve</button><button class=\"btn sm\" data-exp-no=\"${x.id}\">Deny</button></div></div>`).join(\"\")}</section>`;\n  }\n  const mine = S.exports.filter(x => x.requested_by === S.me.name && (x.status === \"Pending\" || (x.status === \"Approved\" && (!x.expires_at || x.expires_at > new Date().toISOString())) || (x.status === \"Denied\" && Date.now() - new Date(x.decided_at) < 3 * 864e5)));\n  if (!mine.length) return \"\";\n  return `<section class=\"ov-panel exp-panel\"><h2>Your export requests <span>${mine.length}</span></h2>${mine.map(x => `<div class=\"inb\"><div class=\"inb-t\"><b>${esc(x.label)}</b><small>${x.status === \"Pending\" ? \"Waiting for Harrison\" : x.status === \"Approved\" ? `Approved by ${esc(x.decided_by || \"Harrison\")} · download once, link works ${(() => { const h = Math.max(0, Math.round((new Date(x.expires_at) - Date.now()) / 3600000)); return h >= 1 ? `${h} more hour${h === 1 ? \"\" : \"s\"}` : \"less than an hour more\"; })()}` : `Not approved${x.note ? ` — “${esc(x.note)}”` : \"\"}`}</small></div>\n    <div class=\"inb-a\">${x.status === \"Approved\" ? `<button class=\"btn sm primary\" data-exp-dl=\"${x.id}\">Download</button>` : x.status === \"Pending\" ? `<span class=\"appr-wait\">Pending</span>` : `<span class=\"warn\">Denied</span>`}</div></div>`).join(\"\")}</section>`;\n}\nfunction bindExports(el) {\n  if (el._expBound) return; el._expBound = true;\n  el.addEventListener(\"click\", (e) => {\n    if (S.kind !== \"overview\") return;\n    const ok = e.target.closest(\"[data-exp-ok]\"), no = e.target.closest(\"[data-exp-no]\"), dl = e.target.closest(\"[data-exp-dl]\");\n    if (ok) { e.stopPropagation(); return decideExport(Number(ok.dataset.expOk), true); }\n    if (no) { e.stopPropagation(); return decideExport(Number(no.dataset.expNo), false); }\n    if (dl) { e.stopPropagation(); return downloadExport(Number(dl.dataset.expDl)); }\n  }, true);\n}\n\n/* ---------------- V15: Jared, admin for all documents ---------------- */\nconst isDocAdminC = () => isApproverC();\nconst canSeeRestrictedC = () => isDocAdminC() || isOwnerC();\nObject.assign(ACT_SHOW, {\n  approve: (r) => isApproverC() && ((needsAppr(S.kind, r) && r.approval !== \"Approved\") || r.approval === \"Suspended\"),\n  send_back: (r) => isApproverC() && needsAppr(S.kind, r) && !/^(sent back|suspended)$/i.test(r.approval || \"\"),\n  suspend: (r) => isApproverC() && S.kind === \"library\" && r.approval !== \"Suspended\",\n});\nQUICK.library = [...QUICK.library.filter(([k]) => k !== \"suspended\"), [\"suspended\", \"Suspended\"]];\nQFILTER.suspended = (r) => r.approval === \"Suspended\";\n{\n  const baseUsable = QFILTER.usable;\n  QFILTER.usable = (r) => baseUsable(r) && r.approval !== \"Suspended\";\n  const baseFacts = FACTS.library;\n  FACTS.library = (r) => r.approval === \"Suspended\" ? [stagePill(\"Suspended\"), `<span class=\"warn\">⛔ Suspended by Jared — hidden from the library</span>`, r.owner ? person(r.owner) : \"\"].join(\"\") : baseFacts(r);\n}\n"
 ],
 [
  "if (kind === \"advisors\") return ADV_STAGES;",
  "if (CFG.kinds[kind] && CFG.kinds[kind].stages) {\n    const sk = CFG.kinds[kind].stageKey || \"status\";\n    const ex = [...new Set((S.rows[kind] || []).map(r => r[sk]).filter(s => s && !CFG.kinds[kind].stages.includes(s)))];\n    return [...CFG.kinds[kind].stages, ...ex];\n  }\n  if (kind === \"advisors\") return ADV_STAGES;"
 ],
 [
  "if (/^(won|funded|onboarding|signed)$/i.test(s)) return \"won\";",
  "if (/^(won|funded|onboarding|signed|live|shipped|resolved|done|complete|active)$/i.test(s)) return \"won\";"
 ],
 [
  "if (/^(lost|passed)$/i.test(s)) return \"lost\";",
  "if (/^(lost|passed|declined|on hold|churned)$/i.test(s)) return \"lost\";"
 ],
 [
  "if (/^(needs contact|not sent)$/i.test(s)) return \"new\";",
  "if (/^(needs contact|not sent|researching|open|idea|not started)$/i.test(s)) return \"new\";"
 ],
 [
  "const ownerOf = (r) => S.kind !== \"merchants\" ? (r.added_by || \"\") : (r.rep || \"\");",
  "const ownerOf = (r) => KX().ownerKey ? (r[KX().ownerKey] || \"\") : S.kind !== \"merchants\" ? (r.added_by || \"\") : (r.rep || \"\");"
 ],
 [
  "    if (S.quick === \"mine\" && ownerOf(r) !== me) return false;",
  "    if (S.quick === \"mine\" && ownerOf(r) !== me && !teamOf(r).includes(me)) return false;\n    if (S.quick === \"requested\" && !isRequested(r)) return false;\n    if (S.f.industry && (r.industry || \"\") !== S.f.industry) return false;\n    if (QFILTER[S.quick] && !QFILTER[S.quick](r)) return false;\n    if (S.place && (S.kind === \"clients\" || S.kind === \"merchants\") && !placeMatch(r, S.place)) return false;\n    if (S.f.extra && EXTRA_FILTER[S.kind] && (r[EXTRA_FILTER[S.kind][0]] || \"\") !== S.f.extra) return false;"
 ],
 [
  "const hay = fm.map(f => r[f.k]).filter(v => v != null)",
  "const hay = fm.map(f => plainVal(f.k, r[f.k])).filter(v => v != null)"
 ],
 [
  ": k === \"_owner\" ? ownerOf(r) : r[k];",
  ": k === \"_owner\" ? ownerOf(r) : SORTV[k] ? SORTV[k](r) : k === \"_req\" ? (parseMulti(r.requested_by).length || (yes(r.requested) ? 0.5 : null)) : k === \"_used\" ? (usersOf(r).length || null) : k === \"_team\" ? (teamOf(r).length || null) : r[k];"
 ],
 [
  "  const sum = (k, list = rows) => list.reduce((a, r) => a + (Number(r[k]) || 0), 0);",
  "  const sum = (k, list = rows) => list.reduce((a, r) => a + (Number(r[k]) || 0), 0);\n  if (S.kind === \"integrations\") {\n    const st = (r) => String(r.status || \"\").toLowerCase();\n    const moving = [\"contacted\", \"in discussions\", \"proposal sent\", \"negotiating\", \"agreement signed\", \"building integration\"];\n    return [\n      { v: rows.length, l: \"Integrations\", q: \"all\" },\n      { v: rows.filter(r => st(r) === \"live\").length, l: \"Live\" },\n      { v: rows.filter(r => moving.includes(st(r))).length, l: \"In progress\" },\n      { v: rows.filter(isRequested).length, l: \"Requested by clients\", q: \"requested\" },\n      { v: sum(\"client_count\").toLocaleString(\"en-US\"), l: \"Clients they serve\" },\n    ];\n  }"
 ],
 [
  "const quick = [[\"all\", \"All\"], [\"mine\", \"Mine\"], [\"due\", \"Due\"], [\"high\", \"High interest\"]];",
  "const quick = QUICK[S.kind] || (S.kind === \"integrations\" ? [[\"all\", \"All\"], [\"mine\", \"Mine\"], [\"requested\", \"Client requested\"]] : [[\"all\", \"All\"], [\"mine\", \"Mine\"], [\"due\", \"Due\"], [\"high\", \"High interest\"]]);"
 ],
 [
  "const any = S.q || S.f.owner || S.f.stage || S.f.interest ||",
  "const any = S.q || S.f.owner || S.f.stage || S.f.interest || S.f.industry || S.f.extra || S.place ||"
 ],
 [
  "S.kind !== \"merchants\" ? \"Added by\" : \"Owner\"",
  "KX().ownerLabel || (S.kind === \"integrations\" ? \"Owner\" : S.kind !== \"merchants\" ? \"Added by\" : \"Owner\")"
 ],
 [
  "${sel(\"stage\", \"Stage\", stageList())}\n    ${sel(\"interest\", \"Interest\", [\"High\", \"Medium\", \"Low\"])}",
  "${sel(\"stage\", KX().stageLabel || \"Stage\", stageList())}\n    ${S.kind in EXTRA_FILTER ? (EXTRA_FILTER[S.kind] ? sel(\"extra\", EXTRA_FILTER[S.kind][1], (K().fields.find(x => x.k === EXTRA_FILTER[S.kind][0]) || { o: [] }).o) : \"\") : S.kind === \"integrations\" ? sel(\"industry\", \"Industry\", CFG.int.industries) : sel(\"interest\", \"Interest\", [\"High\", \"Medium\", \"Low\"])}"
 ],
 [
  "function columns() {",
  "function columns() {\n  const v3cols = columnsV13() || columnsV8() || columnsV7() || columnsV6() || columnsV5() || columnsV4() || columnsV3(); if (v3cols) return v3cols;\n  if (S.kind === \"integrations\") return [\n    { k: \"name\", l: \"Integration\", r: r => `<span class=\"cell2\"><span class=\"name\">${esc(r.name)}</span><span class=\"subline\">${esc(r.industry || hostOf(r.website) || \"\")}</span></span>` },\n    { k: \"status\", l: \"Status\", r: r => stagePill(r.status) },\n    { k: \"owner\", l: \"Owner\", r: r => r.owner ? `<span class=\"owner\">${av(r.owner)}${esc(r.owner)}</span>` : `<span class=\"faint\">Unassigned</span>` },\n    { k: \"_team\", l: \"Team\", r: r => { const t = teamOf(r); return t.length ? `<span class=\"avs\" title=\"${esc(t.join(\", \"))}\">${t.map(av).join(\"\")}</span>` : `<span class=\"faint\">—</span>`; } },\n    { k: \"client_count\", l: \"Clients\", num: 1, r: r => r.client_count != null && r.client_count !== \"\" ? esc(Number(r.client_count).toLocaleString(\"en-US\")) : `<span class=\"faint\">—</span>` },\n    { k: \"revenue\", l: \"Yearly revenue\", num: 1, r: r => esc(money(r.revenue)) || `<span class=\"faint\">—</span>` },\n    { k: \"_req\", l: \"Requested by\", r: r => { const a = parseMulti(r.requested_by); return a.length ? `<span class=\"cell2\"><span>${plural(a.length, \"client\")}</span><span class=\"subline\">${esc(a.map(x => x.name).join(\", \"))}</span></span>` : yes(r.requested) ? \"Yes\" : `<span class=\"faint\">—</span>`; } },\n    { k: \"_used\", l: \"Used by\", r: r => { const u = usersOf(r); return u.length ? `<span class=\"cell2\"><span>${plural(u.length, \"client\")}</span><span class=\"subline\">${esc(u.map(x => x.m.merchant).join(\", \"))}</span></span>` : `<span class=\"faint\">—</span>`; } },\n    { k: \"last_contact\", l: \"Last contact\", r: r => esc(fmtDate(r.last_contact)) || `<span class=\"faint\">—</span>` },\n    { k: \"website\", l: \"Website\", r: r => safeUrl(r.website) ? `<a href=\"${esc(safeUrl(r.website))}\" target=\"_blank\" rel=\"noopener noreferrer\">${esc(hostOf(r.website))}</a>` : (esc(r.website) || `<span class=\"faint\">—</span>`) },\n  ];"
 ],
 [
  "$(\"tbody\", el).onclick = (e) => { const tr = e.target.closest(\"tr\");",
  "$(\"tbody\", el).onclick = (e) => { if (e.target.closest(\"a\")) return; const tr = e.target.closest(\"tr\");"
 ],
 [
  "...(S.kind === \"merchants\" ? [[\"\", none]] : [])",
  "...(S.kind !== \"investors\" && S.kind !== \"advisors\" ? [[\"\", none]] : [])"
 ],
 [
  "const draggable = S.kind === \"merchants\";",
  "const draggable = S.kind === \"merchants\" || !!(KX().stages && KX().stageKey);"
 ],
 [
  "Number(S.kind === \"investors\" ? r.intended : r.volume)",
  "Number(S.kind === \"integrations\" ? r.revenue : S.kind === \"investors\" ? r.intended : r.volume)"
 ],
 [
  "<span class=\"meta\">${av(ownerOf(r))}${lvl(r.interest)}",
  "<span class=\"meta\">${av(ownerOf(r))}${CARD_META[S.kind] ? CARD_META[S.kind](r) : S.kind === \"integrations\" ? (r.client_count ? `<span>${esc(Number(r.client_count).toLocaleString(\"en-US\"))} clients</span>` : \"\") : lvl(r.interest)}"
 ],
 [
  "const r = S.rows.merchants.find(x => x.id === dragId);",
  "const r = S.rows[S.kind].find(x => x.id === dragId);"
 ],
 [
  "api(\"PATCH\", `/api/v2/merchants/${r.id}`, { changes: { status: to }, _v: r.updated_at });\n        Object.assign(r, row); toast(`${r.merchant} moved to",
  "api(\"PATCH\", `/api/v2/${S.kind}/${r.id}`, { changes: { status: to }, _v: r.updated_at });\n        Object.assign(r, row); toast(`${r[K().title]} moved to"
 ],
 [
  "const facts = isNew ? \"\" : S.kind === \"advisors\"",
  "let facts = isNew ? \"\" : FACTS[S.kind] ? FACTS[S.kind](r) : S.kind === \"integrations\" ? intFacts(r) : S.kind === \"advisors\""
 ],
 [
  "  $(\".drawer\").innerHTML = `",
  "  if (!isNew && S.kind !== \"integrations\" && S.kind !== \"calls\" && teamOf(r).length) facts += teamAvs(teamOf(r));\n  if (!isNew && S.kind !== \"calls\") facts += respFacts(S.kind, r);\n  if (!isNew) { const acts = actionButtons(r); if (acts) facts += `<span class=\"acts\">${acts}</span>`; }\n  $(\".drawer\").innerHTML = `"
 ],
 [
  "    if (S.kind === \"advisors\") Object.assign(S.draft, { date_added: today(), agreement_sent: \"No\", agreement_signed: \"No\" });",
  "    if (S.kind === \"advisors\") Object.assign(S.draft, { date_added: today(), agreement_sent: \"No\", agreement_signed: \"No\" });\n    if (S.kind === \"integrations\") Object.assign(S.draft, { owner: S.me.name, status: \"Researching\" });\n    if (FT[S.kind] && FT[S.kind].team === \"team\" && ![\"issues\", \"tasks\", \"support\", \"availability\"].includes(S.kind)) S.draft.team = normMulti(\"team\", [S.me.name]);\n    if (DEFAULTS[S.kind]) Object.assign(S.draft, DEFAULTS[S.kind]());"
 ],
 [
  "function inputFor(f, v) {\n  const id = \"f_\" + f.k, val = v ?? \"\";",
  "function inputFor(f, v) {\n  const id = \"f_\" + f.k, val = v ?? \"\";\n  if (MW[f.t]) return MW[f.t](f, val);"
 ],
 [
  "  body.oninput = body.onchange = (e) => {\n    const inp = e.target.closest(\"[data-input]\"); if (!inp) return;",
  "  body.oninput = body.onchange = (e) => {\n    if (mwEvent(e)) return;\n    const inp = e.target.closest(\"[data-input]\"); if (!inp) return;"
 ],
 [
  "    syncFoot();\n  };\n  renderFoot();",
  "    syncFoot();\n  };\n  body.onclick = mwClick; body.onkeydown = mwKey;\n  renderFoot();"
 ],
 [
  "sub: kind === \"advisors\" ?",
  "sub: PAL_SUB[kind] ? PAL_SUB[kind](r) : kind === \"integrations\" ? [r.status, r.owner, r.industry].filter(Boolean).join(\" · \") : kind === \"advisors\" ?"
 ],
 [
  "r.processor, r.source, r.title, r.company].filter(Boolean).join(\" \").toLowerCase();",
  "r.processor, r.source, r.title, r.company, r.owner, r.website, r.summary, r.details, r.category, r.integrations ? describeMulti(\"intlist\", r.integrations) : \"\"].filter(Boolean).join(\" \").toLowerCase();"
 ],
 [
  "api(\"GET\", \"/api/v2/advisors\").catch(() => ({ rows: [] }))]);",
  "api(\"GET\", \"/api/v2/advisors\").catch(() => ({ rows: [] })), api(\"GET\", \"/api/v2/integrations\").catch(() => ({ rows: [] }))]);"
 ],
 [
  "const [m, i, a] = await",
  "const [m, i, a, g] = await"
 ],
 [
  "S.rows.advisors = a.rows; S.loaded = true;",
  "S.rows.advisors = a.rows; S.rows.integrations = g.rows; S.loaded = true;"
 ],
 [
  "S.kind !== \"merchants\" ? [[\"_stage\", \"Stage\"]]",
  "S.kind !== \"merchants\" && !KX().stageKey ? [[\"_stage\", \"Stage\"]]"
 ],
 [
  "cell(key === \"_stage\" ? stageOf(r) : r[key])",
  "cell(key === \"_stage\" ? stageOf(r) : plainVal(key, r[key]))"
 ],
 [
  "const cols = columns(), s = S.sort[S.kind];",
  "const cols = withFees(withDeadline(withTeam(columns()))), s = S.sort[S.kind];\n  if (isPhone()) return renderCards(el, rows, cols);"
 ],
 [
  "      const { row } = await api(\"POST\", `/api/v2/${S.kind}`, S.draft);\n      S.rows[S.kind].unshift(row); S.draft = {};\n      toast(`${row[k.title]} created`);",
  "      const { row, slack } = await api(\"POST\", `/api/v2/${S.kind}`, S.draft);\n      S.rows[S.kind].unshift(row); S.draft = {};\n      toast(`${row[k.title]} created`); slackToast(slack);"
 ],
 [
  "      const { row } = await api(\"PATCH\", `/api/v2/${S.kind}/${S.openId}`, { changes: S.draft, _v: S.base.updated_at || \"\" });\n      Object.assign(S.base, row); S.draft = {};\n      toast(\"Changes saved\");",
  "      const { row, slack } = await api(\"PATCH\", `/api/v2/${S.kind}/${S.openId}`, { changes: S.draft, _v: S.base.updated_at || \"\" });\n      Object.assign(S.base, row); S.draft = {};\n      toast(\"Changes saved\"); slackToast(slack);"
 ],
 [
  "  renderShell(); renderMain(); await refresh();",
  "  renderShell(); renderMain(); await refresh();\n  const expLink = /^#export\\/(\\d+)$/.exec(location.hash);\n  if (expLink) { history.replaceState(null, \"\", location.pathname); switchKind(\"overview\"); downloadExport(Number(expLink[1])); }\n  if (location.hash === \"#report\") { history.replaceState(null, \"\", location.pathname); S.scrollReport = true; switchKind(\"overview\"); }\n  const book = /^#book\\/(.+)$/.exec(location.hash);\n  if (book) { history.replaceState(null, \"\", location.pathname); openBooking(decodeURIComponent(book[1])); }\n  const link = /^#(\\w+)\\/(\\d+)$/.exec(location.hash);\n  if (link && CFG.kinds[link[1]]) {\n    history.replaceState(null, \"\", location.pathname);\n    const hit = findAnywhere(link[1], Number(link[2]));\n    if (hit) { if (hit[0] !== S.kind) switchKind(hit[0]); openRecord(hit[1].id); }\n    else toast(\"That record is no longer in the CRM.\", true);\n  }"
 ],
 [
  "const I = {\n  integrations:",
  "const I = {\n  clients: `<svg width=\"16\" height=\"16\" viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><circle cx=\"8\" cy=\"8\" r=\"6.3\"/><path d=\"m5.3 8.2 1.9 1.9 3.6-3.9\"/></svg>`,\n  onboarding: `<svg width=\"16\" height=\"16\" viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><path d=\"M3.5 14.5V2M3.5 2.5h8.5l-1.8 3 1.8 3H3.5\"/></svg>`,\n  active_integrations: `<svg width=\"16\" height=\"16\" viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><path d=\"M6.6 9.4 9.4 6.6M7 4.6l1.3-1.3a2.8 2.8 0 0 1 4 4L11 8.6M9 11.4l-1.3 1.3a2.8 2.8 0 0 1-4-4L5 7.4\"/></svg>`,\n  competitors: `<svg width=\"16\" height=\"16\" viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><circle cx=\"8\" cy=\"8\" r=\"6.2\"/><circle cx=\"8\" cy=\"8\" r=\"3.4\"/><circle cx=\"8\" cy=\"8\" r=\".8\"/></svg>`,\n  features: `<svg width=\"16\" height=\"16\" viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linejoin=\"round\"><path d=\"M8 1.8l1.8 4.1 4.4.4-3.3 2.9 1 4.3L8 11.3l-3.9 2.2 1-4.3-3.3-2.9 4.4-.4Z\"/></svg>`,\n  issues: `<svg width=\"16\" height=\"16\" viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><rect x=\"4.6\" y=\"5\" width=\"6.8\" height=\"8.6\" rx=\"3.4\"/><path d=\"M8 7v6.6M6.2 5a1.8 1.8 0 0 1 3.6 0M2 8.5h2.6M11.4 8.5H14M2.6 12.8l2.2-1M13.4 12.8l-2.2-1M2.6 4.2l2.3 1.4M13.4 4.2l-2.3 1.4\"/></svg>`,\n  tasks: `<svg width=\"16\" height=\"16\" viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><path d=\"m2 3.6 1.2 1.2 2.3-2.2M2 8.1l1.2 1.2 2.3-2.2M2 12.6l1.2 1.2 2.3-2.2M7.6 3.8H14M7.6 8.3H14M7.6 12.8H14\"/></svg>`,\n  integrations:"
 ],
 [
  ": kind === \"advisors\" ? advStage(r) : (r.status || \"\");",
  ": kind === \"advisors\" ? advStage(r) : CFG.kinds[kind] && CFG.kinds[kind].stageKey ? (r[CFG.kinds[kind].stageKey] || \"\") : (r.status || \"\");"
 ],
 [
  "if (/^later round$/i.test(s)) return \"late\";",
  "if (/^(later round|at risk|waiting on client|blocked|paused)$/i.test(s)) return \"late\";"
 ],
 [
  "const dueOf = (r) => S.kind === \"investors\" ? r.next_contact : r.next_followup;",
  "const dueOf = (r) => KX().dueKey ? (isResolved(r) ? null : r[KX().dueKey]) : S.kind === \"investors\" ? r.next_contact : r.next_followup;"
 ],
 [
  "  if (S.kind === \"integrations\") {\n    const st = (r) =>",
  "  const v3k = kpisV13(rows) || kpisV8(rows) || kpisV7(rows, sum, due, over) || kpisV6(rows) || kpisV5(rows) || kpisV4(rows, sum, due, over) || kpisV3(rows, sum, due, over); if (v3k) return v3k;\n  if (S.kind === \"integrations\") {\n    const st = (r) =>"
 ],
 [
  "<span class=\"subline\">${esc(S.kind === \"advisors\" ?",
  "<span class=\"subline\">${esc(SUBLINE[S.kind] ? SUBLINE[S.kind](r) : S.kind === \"advisors\" ?"
 ],
 [
  "      if (!r || (r.status || \"\") === to) return;\n      const prev = r.status; r.status = to; renderContent();",
  "      const sk = KX().stageKey || \"status\";\n      if (!r || (r[sk] || \"\") === to) return;\n      const prev = r[sk]; r[sk] = to; renderContent();"
 ],
 [
  "{ changes: { status: to }, _v: r.updated_at });",
  "{ changes: { [sk]: to }, _v: r.updated_at });"
 ],
 [
  "} catch (ex) { r.status = prev; renderContent();",
  "} catch (ex) { r[sk] = prev; renderContent();"
 ],
 [
  "  $(\".drawer [data-close]\").onclick = () => closeRecord();",
  "  $(\".drawer [data-close]\").onclick = () => closeRecord();\n  $$(\".drawer [data-action]\").forEach(b => b.onclick = () => runAction(b.dataset.action));\n  const shareBtn = $(\".drawer [data-share]\"); if (shareBtn) shareBtn.onclick = toggleShare;"
 ],
 [
  "      <h3>Workspace</h3>\n      ${Object.entries(CFG.kinds).map(([k, v]) => `<button class=\"nav\" data-kind=\"${k}\">${I[k]}<span>${esc(v.label)}</span><span class=\"count\" data-count=\"${k}\"></span></button>`).join(\"\")}",
  "      ${navGroups()}"
 ],
 [
  "if (c) c.textContent = S.loaded ? S.rows[kk].length : \"\";",
  "if (c) c.textContent = S.loaded ? navCount(kk) : \"\";"
 ],
 [
  "    const [m, i, a, g] = await Promise.all([api(\"GET\", \"/api/v2/merchants\"), api(\"GET\", \"/api/v2/investors\"), api(\"GET\", \"/api/v2/advisors\").catch(() => ({ rows: [] })), api(\"GET\", \"/api/v2/integrations\").catch(() => ({ rows: [] }))]);\n    S.rows.merchants = m.rows; S.rows.investors = i.rows; S.rows.advisors = a.rows; S.rows.integrations = g.rows; S.loaded = true;",
  "    const keys = Object.keys(CFG.kinds);\n    const res = await Promise.all(keys.map(k => api(\"GET\", `/api/v2/${k}`).catch(e => (k === \"merchants\" || k === \"investors\" ? Promise.reject(e) : { rows: [] }))));\n    keys.forEach((k, n) => { S.rows[k] = res[n].rows || []; }); S.loaded = true;\n    syncTeam();\n    await loadAssign(); await loadExports();\n    if (!S.connAt) { S.connAt = 1; api(\"GET\", \"/api/v2/x/status\").then(d => { S.conn = d; }).catch(() => {}); }"
 ],
 [
  "  setTimeout(() => { const f = id === \"new\"",
  "  setTimeout(() => { if ($(\".drawer\").contains(document.activeElement)) return; const f = id === \"new\""
 ],
 [
  "kind: localStorage.getItem(\"cs.kind\") || \"merchants\",",
  "kind: localStorage.getItem(\"cs.kind\") || \"overview\","
 ],
 [
  "if (!CFG.kinds[S.kind]) S.kind = \"merchants\";",
  "if (S.kind !== \"overview\" && !CFG.kinds[S.kind]) S.kind = \"overview\";"
 ],
 [
  "function renderMain() {\n  const k = K();",
  "function renderMain() {\n  if (S.kind === \"overview\") return renderOverview();\n  $(\".toolbar\").hidden = false;\n  const k = K();"
 ],
 [
  "function renderContent() {\n  const el = $(\".content\");",
  "function renderContent() {\n  if (S.kind === \"overview\") return renderOverview();\n  const el = $(\".content\");"
 ],
 [
  "function openRecord(id) {",
  "function openRecord(id) {\n  if (!CFG.kinds[S.kind]) return toast(\"Use Quick add on the Overview, or open a tab first.\");"
 ],
 [
  "function exportCSV() {",
  "function exportCSV() {\n  if (!CFG.kinds[S.kind]) return toast(\"Open a tab to export it.\");\n  return requestExport();"
 ],
 [
  "    { g: \"Actions\", t: `New ${K().singular}`, run: () => openRecord(\"new\") },",
  "    ...(CFG.kinds[S.kind] ? [{ g: \"Actions\", t: `New ${K().singular}`, run: () => openRecord(\"new\") }] : []),\n    ...(S.kind !== \"overview\" ? [{ g: \"Actions\", t: \"Go to Overview\", run: () => switchKind(\"overview\") }] : []),"
 ],
 [
  "const I = {\n  clients:",
  "const I = {\n  calls: `<svg width=\"16\" height=\"16\" viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><rect x=\"2\" y=\"3.2\" width=\"12\" height=\"11\" rx=\"1.6\"/><path d=\"M2 6.6h12M5.4 1.8v2.6M10.6 1.8v2.6\"/></svg>`,\n  availability: `<svg width=\"16\" height=\"16\" viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><circle cx=\"8\" cy=\"8\" r=\"6.2\"/><path d=\"M8 4.4V8l2.6 1.6\"/></svg>`,\n  overview: `<svg width=\"16\" height=\"16\" viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><rect x=\"2\" y=\"2\" width=\"5\" height=\"6\" rx=\"1\"/><rect x=\"9\" y=\"2\" width=\"5\" height=\"3.5\" rx=\"1\"/><rect x=\"9\" y=\"7.5\" width=\"5\" height=\"6.5\" rx=\"1\"/><rect x=\"2\" y=\"10\" width=\"5\" height=\"4\" rx=\"1\"/></svg>`,\n  support: `<svg width=\"16\" height=\"16\" viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><circle cx=\"8\" cy=\"8\" r=\"6.2\"/><circle cx=\"8\" cy=\"8\" r=\"2.6\"/><path d=\"m3.6 3.6 2.6 2.6M12.4 3.6 9.8 6.2M3.6 12.4l2.6-2.6M12.4 12.4 9.8 9.8\"/></svg>`,\n  backers: `<svg width=\"16\" height=\"16\" viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><path d=\"M8 1.8v12.4M11 4.2H6.6a2 2 0 0 0 0 4h2.8a2 2 0 0 1 0 4H4.8\"/></svg>`,\n  clients:"
 ],
 [
  "    { g: \"Actions\", t: `Switch to ${S.view === \"table\" ? \"board\" : \"table\"} layout`,",
  "    ...(CFG.kinds.calls ? [{ g: \"Actions\", t: \"Schedule a call\", run: () => { switchKind(\"calls\"); openRecord(\"new\"); } }] : []),\n    ...CFG.team.filter(t => t.name !== \"AI Agent\" && t.name !== S.me.name).map(t => ({ g: \"Actions\", t: `Request a meeting with ${t.full_name || t.name}`, run: () => openBooking(t.name) })),\n    { g: \"Actions\", t: `Switch to ${S.view === \"table\" ? \"board\" : \"table\"} layout`,"
 ],
 [
  "    if (String(base) === v) delete S.draft[key]; else S.draft[key] = v;",
  "    if (String(base) === v) delete S.draft[key]; else S.draft[key] = v;\n    if (S.kind === \"calls\" && (key === \"start_at\" || key === \"duration\")) refreshAttendees();\n    if (S.kind === \"questions\" && key === \"category\") autoRoute(v);\n    if ((key === \"contacts\" || key === \"contact_name\") && $('.drawer [data-mw=\"callnotes\"]')) refreshCallNotes();"
 ],
 [
  "<div class=\"seg\" role=\"group\" aria-label=\"Layout\"><button data-view=\"table\" aria-pressed=\"${S.view === \"table\"}\">Table</button><button data-view=\"board\" aria-pressed=\"${S.view === \"board\"}\">Board</button></div>`;",
  "<div class=\"seg\" role=\"group\" aria-label=\"Layout\">${(VIEWS[S.kind] || [[\"table\", \"Table\"], [\"board\", \"Board\"]]).map(([v, l]) => `<button data-view=\"${v}\" aria-pressed=\"${getView() === v}\">${l}</button>`).join(\"\")}</div>`;"
 ],
 [
  "$$(\".toolbar [data-view]\").forEach(b => b.onclick = () => { S.view = b.dataset.view; localStorage.setItem(\"cs.view\", S.view); renderMain(); });",
  "$$(\".toolbar [data-view]\").forEach(b => b.onclick = () => { S.view = b.dataset.view; localStorage.setItem(viewKey(), S.view); if (!VIEWS[S.kind]) localStorage.setItem(\"cs.view\", S.view); renderMain(); });"
 ],
 [
  "  if (S.view === \"board\") return renderBoard(el, rows);",
  "  const view = getView();\n  if (view === \"schedule\") return renderSchedule(el, rows);\n  if (view === \"week\") return renderWeek(el);\n  if (view === \"changelog\") return renderChangelog(el);\n  if (view === \"board\") return renderBoard(el, rows);"
 ],
 [
  "$$(\".nav[data-kind]\").forEach(b => b.setAttribute(\"aria-current\", String(b.dataset.kind === S.kind)));",
  "$$(\".nav[data-kind], .tab[data-kind]\").forEach(b => b.setAttribute(\"aria-current\", String(b.dataset.kind === S.kind)));"
 ],
 [
  "  <div class=\"scrim\"></div>",
  "  <nav class=\"tabbar\" aria-label=\"Main\">\n    <button class=\"tab\" data-kind=\"overview\">${I.overview}<span>Home</span></button>\n    <button class=\"tab\" data-kind=\"calls\">${I.calls}<span>Schedule</span></button>\n    <button class=\"tab\" data-kind=\"merchants\">${I.merchants}<span>Pipeline</span></button>\n    <button class=\"tab\" data-kind=\"tasks\">${I.tasks}<span>Tasks</span></button>\n    <button class=\"tab\" data-more>${I.menu}<span>More</span></button>\n  </nav>\n  <div class=\"scrim\"></div>"
 ],
 [
  "  $(\".scrim\").addEventListener(\"click\", () => closeRecord());",
  "  $(\".scrim\").addEventListener(\"click\", () => closeRecord());\n  $(\".tabbar\").addEventListener(\"click\", (e) => {\n    const b = e.target.closest(\"button\"); if (!b) return;\n    if (b.dataset.more !== undefined) return $(\".rail\").classList.toggle(\"open\");\n    $(\".rail\").classList.remove(\"open\");\n    if (b.dataset.kind && (b.dataset.kind === \"overview\" || CFG.kinds[b.dataset.kind])) switchKind(b.dataset.kind);\n  });"
 ],
 [
  "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">",
  "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1,viewport-fit=cover\">\n<meta name=\"apple-mobile-web-app-capable\" content=\"yes\">\n<meta name=\"mobile-web-app-capable\" content=\"yes\">\n<meta name=\"apple-mobile-web-app-status-bar-style\" content=\"black-translucent\">\n<meta name=\"apple-mobile-web-app-title\" content=\"ChargeSecured\">\n<meta name=\"theme-color\" content=\"#0F1B2D\">\n<link rel=\"manifest\" href=\"/manifest.webmanifest\">\n<link rel=\"apple-touch-icon\" href=\"/apple-touch-icon.png\">"
 ],
 [
  "const I = {\n  calls:",
  "const I = {\n  agreements: `<svg width=\"16\" height=\"16\" viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linejoin=\"round\"><path d=\"M4 1.8h5.2L12 4.6v9.6H4ZM9 1.8v3h3\"/><path d=\"m6 10.2 1.4 1.4L10.4 8.6\"/></svg>`,\n  compliance: `<svg width=\"16\" height=\"16\" viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linejoin=\"round\"><path d=\"M8 1.6 2.8 3.6v4.1c0 3.2 2.1 5.6 5.2 6.7 3.1-1.1 5.2-3.5 5.2-6.7V3.6Z\"/><path d=\"m5.6 8 1.7 1.7 3.2-3.3\"/></svg>`,\n  library: `<svg width=\"16\" height=\"16\" viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linejoin=\"round\"><path d=\"M2.5 3.5h3.2v10H2.5ZM6.7 3.5h3.2v10H6.7ZM10.6 4.1l3-.8 2.4 9.4-3 .8Z\"/></svg>`,\n  products: `<svg width=\"16\" height=\"16\" viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linejoin=\"round\"><path d=\"m8 1.8 5.6 3v6.4L8 14.2l-5.6-3V4.8Z\"/><path d=\"M2.6 4.9 8 7.8l5.4-2.9M8 7.8v6.3\"/></svg>`,\n  devtasks: `<svg width=\"16\" height=\"16\" viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><path d=\"M5.5 4.5 2 8l3.5 3.5M10.5 4.5 14 8l-3.5 3.5M9.2 2.8 6.8 13.2\"/></svg>`,\n  updates: `<svg width=\"16\" height=\"16\" viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linejoin=\"round\"><path d=\"M2.5 6.5v3h2.2l4.8 3V3.5l-4.8 3ZM11.5 5.8a3 3 0 0 1 0 4.4M13 4.2a5.2 5.2 0 0 1 0 7.6\"/></svg>`,\n  questions: `<svg width=\"16\" height=\"16\" viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><circle cx=\"8\" cy=\"8\" r=\"6.2\"/><path d=\"M6.2 6.3a1.9 1.9 0 1 1 2.6 1.8c-.5.2-.8.6-.8 1.1v.4M8 11.5v.2\"/></svg>`,\n  documents: `<svg width=\"16\" height=\"16\" viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><path d=\"M4 1.8h5.2L12 4.6v9.6H4ZM9 1.8v3h3M6 8.2h4M6 10.7h4\"/></svg>`,\n  templates: `<svg width=\"16\" height=\"16\" viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><rect x=\"2\" y=\"3.5\" width=\"12\" height=\"9\" rx=\"1.4\"/><path d=\"m2.5 4.5 5.5 4.2 5.5-4.2\"/></svg>`,\n  directory: `<svg width=\"16\" height=\"16\" viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><rect x=\"2\" y=\"2.5\" width=\"12\" height=\"11\" rx=\"1.6\"/><circle cx=\"6.2\" cy=\"7\" r=\"1.6\"/><path d=\"M3.8 11.2c.4-1.3 1.3-2 2.4-2s2 .7 2.4 2M10 6.5h2.4M10 9h2.4\"/></svg>`,\n  calls:"
 ],
 [
  "${esc([[r.city, r.state].filter(Boolean).join(\", \"), r.industry].filter(Boolean).join(\" · \"))}</span></span>` },\n    { k: \"status\", l: \"Stage\", r: r => stagePill(r.status) },",
  "${esc([placeStr(r), r.industry].filter(Boolean).join(\" · \"))}</span></span>${yes(r.investor_lead) ? ` <span title=\"Investor lead\">💰</span>` : \"\"}` },\n    { k: \"status\", l: \"Stage\", r: r => stagePill(r.status) },"
 ],
 [
  "    { k: \"revenue\", l: \"Revenue\", num: 1, r: r => esc(money(r.revenue)) || `<span class=\"faint\">—</span>` },\n    { k: \"last_contact\", l: \"Last contact\", r: r => r.last_contact ? `<span class=\"cell2\">",
  "    { k: \"revenue\", l: \"Yearly revenue\", num: 1, r: r => esc(money(r.revenue)) || `<span class=\"faint\">—</span>` },\n    { k: \"last_contact\", l: \"Last contact\", r: r => r.last_contact ? `<span class=\"cell2\">"
 ],
 [
  "      <button class=\"nav\" data-act=\"new\"><span>New record</span><span class=\"count\"><span class=\"kbd\">N</span></span></button>",
  "      <button class=\"nav\" data-act=\"meet\"><span>Request a meeting</span></button>\n      <button class=\"nav\" data-act=\"new\"><span>New record</span><span class=\"count\"><span class=\"kbd\">N</span></span></button>"
 ],
 [
  "    if (a === \"new\") openRecord(\"new\");",
  "    if (a === \"new\") openRecord(\"new\");\n    if (a === \"meet\") openBooking();"
 ],
 [
  "  $(\"tbody\", el).onclick = (e) => {",
  "  $(\"tbody\", el).addEventListener(\"click\", (e) => { const m = e.target.closest(\"[data-meet]\"); if (m) { e.stopPropagation(); openBooking(m.dataset.meet); } }, true);\n  $(\"tbody\", el).onclick = (e) => {"
 ],
 [
  "const colorOf = (n) => TEAM[n] || \"#6B7686\";",
  "const colorOf = (n) => TEAM[n] || ((S.rows.directory || []).find(r => r.name === n) || {}).color || \"#6B7686\";"
 ],
 [
  "    { k: \"contact_name\", l: \"Contact\", r: r => r.contact_name ? `<span class=\"cell2\"><span class=\"name\" style=\"font-weight:400\">${esc(r.contact_name)}</span><span class=\"subline\">${esc(r.contact_title || r.contact_phone || r.contact_email || \"\")}</span></span>` : `<span class=\"faint\">—</span>` },",
  "    { k: \"contact_name\", l: \"Contacts\", r: r => mainContactCell(r) },"
 ],
 [
  "    { k: \"volume\", l: \"Card volume\", num: 1, r: r => esc(money(r.volume)) || `<span class=\"faint\">—</span>` },",
  "    { k: \"volume\", l: \"Monthly card volume\", num: 1, r: r => esc(money(r.volume)) || `<span class=\"faint\">—</span>` },"
 ],
 [
  "  const name = (S.draft[k.title] ?? S.base[k.title] ?? \"\").trim();",
  "  if (callNotesMissingDate()) { const w = $('.drawer [data-mw=\"callnotes\"]'); w && w.scrollIntoView({ block: \"center\" }); const bad = w && $$('.cn-card [data-sub=\"date\"]', w).find(x => !x.value); bad && bad.focus(); return toast(\"Every call note needs a date.\", true); }\n  const name = (S.draft[k.title] ?? S.base[k.title] ?? \"\").trim();"
 ],
 [
  "    ${any ? `<button class=\"clear\">Clear</button>` : \"\"}",
  "    ${S.place && (S.kind === \"clients\" || S.kind === \"merchants\") ? `<button class=\"chip on place-chip\" data-place-x title=\"Remove this filter\">📍 ${esc(S.place.label)} ✕</button>` : \"\"}\n    ${(S.kind === \"clients\" || S.kind === \"merchants\") ? `<button class=\"btn sm\" data-locs>Locations</button>` : \"\"}\n    ${any ? `<button class=\"clear\">Clear</button>` : \"\"}"
 ],
 [
  "  const c = $(\".toolbar .clear\"); if (c) c.onclick = () => { S.q = \"\"; S.f = { owner: \"\", stage: \"\", interest: \"\" }; S.quick = \"all\"; renderMain(); };",
  "  const c = $(\".toolbar .clear\"); if (c) c.onclick = () => { S.q = \"\"; S.f = { owner: \"\", stage: \"\", interest: \"\" }; S.quick = \"all\"; S.place = null; renderMain(); };\n  const px = $(\".toolbar [data-place-x]\"); if (px) px.onclick = () => { S.place = null; renderMain(); };\n  const lb = $(\".toolbar [data-locs]\"); if (lb) lb.onclick = () => { S.locScope = S.kind === \"merchants\" ? \"merchants\" : \"clients\"; openLocations(\"us\"); };"
 ],
 [
  "  S.f = { owner: \"\", stage: \"\", interest: \"\" }; S.quick = \"all\"; S.q = \"\"; S.selIdx = -1;",
  "  S.f = { owner: \"\", stage: \"\", interest: \"\" }; S.quick = \"all\"; S.q = \"\"; S.selIdx = -1; S.place = null;"
 ],
 [
  "  try { S.me = await api(\"GET\", \"/api/v2/me\"); }",
  "  try { S.me = await api(\"GET\", \"/api/v2/me\"); document.documentElement.classList.toggle(\"noadm\", !S.me.admin); }"
 ],
 [
  "        <button class=\"icon-btn\" data-act=\"theme\" title=\"Switch light or dark\">${I.moon}</button>",
  "        <button class=\"icon-btn\" data-act=\"password\" title=\"Change your password\"><svg width=\"16\" height=\"16\" viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><circle cx=\"5.5\" cy=\"10.5\" r=\"3\"/><path d=\"m7.6 8.4 6-6M11.5 4.5l1.8 1.8M10 6l1.4 1.4\"/></svg></button>\n        <button class=\"icon-btn\" data-act=\"theme\" title=\"Switch light or dark\">${I.moon}</button>"
 ],
 [
  "    if (a === \"theme\") toggleTheme();",
  "    if (a === \"theme\") toggleTheme();\n    if (a === \"password\") openPassword();"
 ],
 [
  "      <button class=\"nav\" data-act=\"export\"><span>Export view as CSV</span></button>",
  "      <button class=\"nav\" data-act=\"export\"><span>${S.me && S.me.owner ? \"Export view as CSV\" : \"Request an export\"}</span></button>"
 ],
 [
  "        <button class=\"btn hide-sm\" data-act=\"export\">Export CSV</button>",
  "        <button class=\"btn hide-sm\" data-act=\"export\">${S.me && S.me.owner ? \"Export CSV\" : \"Request export\"}</button>"
 ]
];
let INTEGRATIONS_ON = ADVISORS_ON;
if (INTEGRATIONS_ON) {
  let page = PAGE_V;
  const helpers = normMulti.toString() + "\n" + describeMulti.toString();
  for (const [find, repl] of INT_PATCHES) {
    if (page.split(find).length !== 2) { INTEGRATIONS_ON = false; break; }
    page = page.replace(find, () => repl.replace("/*__NORM__*/", () => helpers));
  }
  if (INTEGRATIONS_ON) PAGE_V = page;
}

/* ============================================================================
 * V3 — Active Clients, Active Integrations, Onboarding, Features, Issues & Bugs, Tasks, Competitors,
 * pain points + linked records, and moving records between the pipeline and active tabs.
 * Active Clients share the merchants table (lifecycle = 'active'); Active Integrations share the
 * integrations table the same way, so a move keeps every field and the full activity history.
 * ========================================================================== */
const F = (k, l, t, extra = {}) => ({ k, l, t, ...extra });
const finishKind = (kind) => { kind.fields = kind.sections.flatMap(s => s[1]).filter(x => !x.virtual); return kind; };
const LINKS_SECTION = ["Linked clients & integrations", [F("links", "Linked records", "links", { w: 2 })]];
const NOTES_SECTION = ["Notes", [F("notes", "Notes", "textarea", { w: 2 })]];
const PAIN_POINTS = [
  "High chargeback volume", "Losing disputes", "Friendly fraud", "Chargeback fees", "Processor reserves or holds",
  "Risk of account termination", "Manual dispute work", "No visibility into disputes", "Card-not-present fraud",
  "Refund abuse", "Other",
];
const PAIN_SECTION = ["Pain points", [
  F("pain_points", "Pain points (why they're signing)", "tags", { w: 2, o: PAIN_POINTS }),
  F("pain_notes", "Pain point details", "textarea", { w: 2 }),
]];
const CLIENT_STATUS = ["Onboarding", "Active", "At risk", "Paused", "Churned"];
const FEATURE_STAGES = ["Idea", "Planned", "In development", "Testing", "Shipped", "On hold"];
const ISSUE_STAGES = ["Open", "In progress", "Resolved"];
const ISSUE_CATEGORIES = ["Web", "Integration", "Onboarding", "Account"];
const URGENCY = ["Critical", "High", "Medium", "Low"];
const TASK_STAGES = ["Open", "In progress", "Blocked", "Done"];
const ONBOARDING_STAGES = ["Not started", "Kickoff scheduled", "In progress", "Waiting on client", "Complete"];
const COMPANY_SIZES = ["1–10", "11–50", "51–200", "201–500", "501–1,000", "1,001–5,000", "5,000+"];
const PIPELINE_WHERE = "(lifecycle IS NULL OR lifecycle != 'active')";
const ACTIVE_WHERE = "lifecycle = 'active'";
const CONTACT_FIELDS = KINDS.merchants.sections.find(s => s[0] === "Contact")[1];

/* ---- Client Pipeline (merchants) ---- */
{
  const m = KINDS.merchants;
  Object.assign(m, {
    label: "Client Pipeline", singular: "lead", sub: "Prospects, referrals and outreach", what: "client lead",
    where: PIPELINE_WHERE, match: r => r.lifecycle !== "active", extraCols: ["lifecycle", "activated_at"],
    actions: [{ id: "to_active", label: "Move to Active Clients →", primary: true, confirm: "Move {name} to Active Clients?", done: "Moved to Active Clients" }],
  });
  const by = Object.fromEntries(m.sections.map(s => [s[0], s]));
  by.Business = ["Business", by.Business[1].map(x => (x.k === "merchant" ? { ...x, l: "Business name" } : x))];
  by["Pain points"] = PAIN_SECTION;
  by[LINKS_SECTION[0]] = LINKS_SECTION;
  const order = ["Business", "Contact", "Pipeline", "Pain points", "Outreach", "Economics", "Integrations they use", LINKS_SECTION[0], "Notes"];
  m.sections = order.filter(t => by[t]).map(t => by[t]);
  finishKind(m);
}

/* ---- Active Clients ---- */
KINDS.clients = finishKind({
  table: "merchants", act: "activity", fk: "merchant_id", title: "merchant",
  singular: "client", label: "Active Clients", sub: "Signed clients and who manages them", what: "active client",
  where: ACTIVE_WHERE, scope: { lifecycle: "active" }, match: r => r.lifecycle === "active", extraCols: ["lifecycle", "activated_at"],
  stageKey: "client_status", stages: CLIENT_STATUS, stageLabel: "Status", ownerKey: "account_manager", ownerLabel: "Manager",
  dueKey: "next_followup", notify: ["team", "account_manager"],
  actions: [
    { id: "start_onboarding", label: "Start onboarding", done: "Onboarding started" },
    { id: "to_pipeline", label: "Move back to pipeline", confirm: "Move {name} back to the Client Pipeline?", done: "Moved back to the Client Pipeline" },
  ],
  sections: [
    ["Client", [
      F("merchant", "Business name", "text", { req: true, w: 2 }), F("industry", "Industry", "text"),
      F("biz_type", "Sells", "select", { o: ["In person", "Online", "Both"] }), F("city", "City", "text"), F("state", "State", "text"),
      F("processor", "Payment processor", "text", { w: 2 }),
    ]],
    ["Relationship", [
      F("account_manager", "Who manages the relationship", "select", { o: TEAM_NAMES }),
      F("client_status", "Status", "select", { o: CLIENT_STATUS }),
      F("rep", "Sales rep", "select", { o: TEAM_NAMES }), F("activated_at", "Client since", "date"),
      F("last_contact", "Last contact", "date"), F("next_followup", "Next follow-up", "date"),
      TEAM_FIELD, F("next_steps", "Next steps", "textarea", { w: 2 }),
    ]],
    ["Contact", CONTACT_FIELDS],
    ["Economics", [
      F("volume", "Card volume ($)", "money"), F("revenue", "Revenue ($)", "money"),
      F("cb_count", "Chargebacks", "number"), F("cb_level", "Chargeback level", "select", { o: LEVELS }),
    ]],
    PAIN_SECTION,
    ["Integrations they use", [F("integrations", "Software they use (name, what it's for, notes)", "intlist", { w: 2 })]],
    LINKS_SECTION, NOTES_SECTION,
  ],
});

/* ---- Integrations Pipeline ---- */
{
  const k = KINDS.integrations;
  Object.assign(k, {
    label: "Integrations Pipeline", sub: "Partners we're talking to", what: "integration",
    where: PIPELINE_WHERE, match: r => r.lifecycle !== "active", extraCols: ["lifecycle", "activated_at"],
    stageKey: "status", stages: INT_STAGES, stageLabel: "Status", ownerKey: "owner", ownerLabel: "Owner",
    actions: [{ id: "to_active", label: "Move to Active Integrations →", primary: true, confirm: "Move {name} to Active Integrations?", done: "Moved to Active Integrations" }],
  });
  k.sections = k.sections.map(s => (s[0] === "Integration"
    ? [s[0], [...s[1].slice(0, 2), F("int_type", "Type", "select", { o: INT_USES }), ...s[1].slice(2)]] : s));
  const at = k.sections.findIndex(s => s[0] === "Notes");
  k.sections.splice(at, 0, LINKS_SECTION);
  finishKind(k);
}

/* ---- Active Integrations ---- */
KINDS.active_integrations = finishKind({
  table: "integrations", act: "integration_activity", fk: "integration_id", title: "name",
  singular: "integration", label: "Active Integrations", sub: "Live partners, our deals and the clients using them", what: "active integration",
  where: ACTIVE_WHERE, scope: { lifecycle: "active" }, match: r => r.lifecycle === "active", extraCols: ["lifecycle", "activated_at"],
  stageKey: "int_type", stages: INT_USES, stageLabel: "Type", ownerKey: "owner", ownerLabel: "Manager",
  notify: ["team", "owner"],
  actions: [{ id: "to_pipeline", label: "Move back to pipeline", confirm: "Move {name} back to the Integrations Pipeline?", done: "Moved back to the Integrations Pipeline" }],
  sections: [
    ["Integration", [
      F("name", "Name of integration", "text", { req: true, w: 2 }), F("int_type", "Type", "select", { o: INT_USES }),
      F("industry", "Industry they service", "select", { o: INT_INDUSTRIES }), F("website", "Website", "url", { w: 2 }),
    ]],
    ["Clients using it", [F("_usage", "Clients using it (from client records)", "usage", { w: 2, virtual: true })]],
    ["Our deal", [F("our_deal", "Our deal with them", "textarea", { w: 2 }), F("pricing", "Their pricing", "textarea", { w: 2 })]],
    ["Contacts", [F("contacts", "Contact people", "contacts", { w: 2 })]],
    ["Relationship", [
      F("owner", "Who manages the relationship", "select", { o: TEAM_NAMES }), F("last_contact", "Last contact", "date"),
      TEAM_FIELD, F("next_steps", "Next steps", "textarea", { w: 2 }),
    ]],
    LINKS_SECTION, NOTES_SECTION,
  ],
});

/* ---- Onboarding ---- */
KINDS.onboarding = finishKind({
  table: "onboarding", act: "onboarding_activity", fk: "onboarding_id", title: "client",
  singular: "onboarding", label: "Onboarding", sub: "Getting new clients live", what: "onboarding",
  slackHeader: "You're on this onboarding",
  stageKey: "status", stages: ONBOARDING_STAGES, stageLabel: "Status", ownerKey: "handler", ownerLabel: "Handler",
  dueKey: "target_date", notify: ["team", "handler", "sales_rep"],
  sections: [
    ["Onboarding", [
      F("client", "Client being onboarded", "suggest", { req: true, w: 2, src: "clients" }),
      F("status", "Status", "select", { o: ONBOARDING_STAGES }),
      F("bank_connected", "Bank account connected?", "select", { o: YESNO }),
      F("sales_rep", "Sales rep", "select", { o: TEAM_NAMES }), F("handler", "Who's handling onboarding", "select", { o: TEAM_NAMES }),
      F("start_date", "Started", "date"), F("target_date", "Target go-live", "date"),
    ]],
    ["What needs to be done", [F("next_steps", "What needs to be done", "textarea", { w: 2 }), TEAM_FIELD]],
    LINKS_SECTION, NOTES_SECTION,
  ],
});

/* ---- Features ---- */
KINDS.features = finishKind({
  table: "features", act: "feature_activity", fk: "feature_id", title: "name",
  singular: "feature", label: "Features", sub: "What we're building and who wants it", what: "feature",
  slackHeader: "You're on the build team",
  stageKey: "status", stages: FEATURE_STAGES, stageLabel: "Status", dueKey: "target_date",
  sections: [
    ["Feature", [
      F("name", "Feature name", "text", { req: true, w: 2 }), F("status", "Status", "select", { o: FEATURE_STAGES }),
      F("summary", "Summary of the feature", "textarea", { w: 2 }),
    ]],
    ["Who wants it", [
      F("requested_by", "Who requested it", "requests", { w: 2 }),
      F("interested", "Interested clients", "requests", { w: 2 }),
      F("using_clients", "Clients using it", "requests", { w: 2 }),
    ]],
    ["Build & timeline", [
      { ...TEAM_FIELD, l: "Team members building it" },
      F("start_date", "Start", "date"), F("target_date", "Target release", "date"), F("shipped_date", "Shipped", "date"),
      F("next_steps", "Next steps", "textarea", { w: 2 }),
    ]],
    LINKS_SECTION, NOTES_SECTION,
  ],
});

/* ---- Issues & Bugs ---- */
KINDS.issues = finishKind({
  table: "issues", act: "issue_activity", fk: "issue_id", title: "title",
  singular: "issue", label: "Issues & Bugs", sub: "Reported problems, sorted by urgency", what: "issue",
  slackHeader: "You've been assigned to fix", extraCols: ["resolved_at", "slack_channel", "slack_ts"],
  stageKey: "status", stages: ISSUE_STAGES, stageLabel: "Status",
  actions: [
    { id: "resolve", label: "Mark resolved ✓", primary: true, done: "Issue marked resolved" },
    { id: "reopen", label: "Reopen", done: "Issue reopened" },
  ],
  sections: [
    ["Issue", [
      F("title", "Issue", "text", { req: true, w: 2 }),
      F("category", "Category", "select", { o: ISSUE_CATEGORIES }), F("urgency", "Urgency", "select", { o: URGENCY }),
      F("status", "Status", "select", { o: ISSUE_STAGES }), F("reported_at", "Time of report", "datetime"),
      F("reported_by", "Who reported it", "suggest", { w: 2, src: "people" }),
      F("summary", "Summary of the issue", "textarea", { w: 2 }),
    ]],
    ["Impact", [
      F("contact_client", "Do we need to contact the client?", "select", { o: YESNO }),
      F("privacy_concern", "Is there a data privacy concern?", "select", { o: YESNO }),
      F("multiple_reports", "Multiple reports of this issue?", "select", { o: YESNO }),
      F("report_count", "How many reports", "number"),
    ]],
    ["Fix", [{ ...TEAM_FIELD, l: "Assigned to fix" }, F("resolution", "Fix / resolution notes", "textarea", { w: 2 })]],
    LINKS_SECTION, NOTES_SECTION,
  ],
});

/* ---- Tasks ---- */
KINDS.tasks = finishKind({
  table: "tasks", act: "task_activity", fk: "task_id", title: "task",
  singular: "task", label: "Tasks", sub: "Assigned work and tasks open for pickup", what: "task",
  slackHeader: "You've been assigned a task",
  stageKey: "status", stages: TASK_STAGES, stageLabel: "Status", dueKey: "due_date",
  actions: [
    { id: "pickup", label: "Pick up this task", primary: true, done: "You picked up this task" },
    { id: "done", label: "Mark done ✓", done: "Task marked done" },
  ],
  sections: [
    ["Task", [
      F("task", "What needs to be done", "text", { req: true, w: 2 }), F("details", "Details", "textarea", { w: 2 }),
      F("status", "Status", "select", { o: TASK_STAGES }), F("priority", "Priority", "select", { o: LEVELS }),
      F("due_date", "Due", "date"),
    ]],
    ["Assignment", [{ ...TEAM_FIELD, l: "Assigned to (leave empty to keep it open for pickup)" }]],
    LINKS_SECTION, NOTES_SECTION,
  ],
});

/* ---- Competitors ---- */
KINDS.competitors = finishKind({
  table: "competitors", act: "competitor_activity", fk: "competitor_id", title: "name",
  singular: "competitor", label: "Competitors", sub: "Who we compete with and who runs them", what: "competitor",
  slackHeader: "You're tracking a competitor",
  stageKey: "threat", stages: LEVELS, stageLabel: "Threat",
  sections: [
    ["Company", [
      F("name", "Name of competitor", "text", { req: true, w: 2 }), F("website", "Website", "url", { w: 2 }),
      F("revenue", "Yearly revenue ($)", "money"), F("size", "Size (employees)", "select", { o: COMPANY_SIZES }),
      F("threat", "Threat level", "select", { o: LEVELS }), F("hq", "Headquarters", "text"),
    ]],
    ["Leadership", [F("leadership", "Leadership team", "people", { w: 2 })]],
    ["Team", [TEAM_FIELD]],
    LINKS_SECTION, NOTES_SECTION,
  ],
});

/* ---------- Actions: move between pipeline/active, resolve, pick up ---------- */
const ACTIONS = {
  merchants: {
    to_active: {
      to: "clients", log: "Moved to Active Clients",
      set: (r) => ({
        lifecycle: "active", activated_at: r.activated_at || todayET(),
        client_status: r.client_status || "Active",
        account_manager: r.account_manager || (r.rep && r.rep !== "AI Agent" ? r.rep : null),
      }),
    },
  },
  clients: {
    to_pipeline: { to: "merchants", log: "Moved back to the Client Pipeline", set: () => ({ lifecycle: null }) },
    start_onboarding: { create: startOnboarding },
  },
  integrations: { to_active: { to: "active_integrations", log: "Moved to Active Integrations", set: () => ({ lifecycle: "active", status: "Live" }) } },
  active_integrations: { to_pipeline: { to: "integrations", log: "Moved back to the Integrations Pipeline", set: () => ({ lifecycle: null }) } },
  issues: { resolve: { set: () => ({ status: "Resolved" }) }, reopen: { set: () => ({ status: "Open" }) } },
  tasks: {
    pickup: { set: (r, me) => ({ team: normMulti("team", [...parseTeam(r.team), me.n]), status: "In progress" }) },
    done: { set: () => ({ status: "Done" }) },
  },
};

async function runAction(env, url, kind, kindKey, current, name, me) {
  const spec = (ACTIONS[kindKey] || {})[name];
  if (!spec) return json({ error: "That action isn't available here." }, 400);
  if (spec.allowed && !spec.allowed(me, current)) return json({ error: spec.denied || "You can't do that here." }, 403);
  const now = new Date().toISOString();
  if (spec.create) return spec.create(env, url, kind, current, me, now);
  const changes = spec.set(current, me);
  const cols = Object.keys(changes);
  const stmts = [env.DB.prepare(`UPDATE ${kind.table} SET ${cols.map(c => `${c} = ?`).join(", ")}, updated_by = ?, updated_at = ? WHERE id = ?`)
    .bind(...cols.map(c => changes[c]), me.n, now, current.id)];
  const log = spec.log ? [spec.log] : cols.filter(c => (current[c] ?? "") !== (changes[c] ?? "")).map(c => {
    const fd = kind.fields.find(x => x.k === c) || { t: "text" };
    return `${c}: ${showF(fd, current[c])} → ${showF(fd, changes[c])}`;
  });
  for (const t of log) stmts.push(env.DB.prepare(`INSERT INTO ${kind.act} (${kind.fk}, "by", at, text) VALUES (?, ?, ?, ?)`).bind(current.id, me.n, now, t));
  await env.DB.batch(stmts);
  const row = await env.DB.prepare(`SELECT * FROM ${kind.table} WHERE id = ?`).bind(current.id).first();
  const targetKey = spec.to || kindKey;
  const after = await afterSave(env, url, KINDS[targetKey], targetKey, row, current, me);
  if (spec.notifyOwner) await tellOwnerOfApproval(env, url, KINDS[targetKey], targetKey, row, me, spec.notifyOwner).catch(() => {});
  return json({ row: after.row, moved: spec.to || null, slack: after.slack });
}

async function startOnboarding(env, url, kind, current, me, now) {
  const ob = KINDS.onboarding;
  const rec = {
    client: current.merchant, status: "Not started", start_date: todayET(), bank_connected: "No",
    sales_rep: current.rep && current.rep !== "AI Agent" ? current.rep : null,
    handler: current.account_manager || me.n,
    links: normMulti("links", [{ k: "clients", id: current.id, name: current.merchant }]),
    added_by: me.n, created_at: now, updated_by: me.n, updated_at: now,
  };
  const cols = Object.keys(rec);
  const res = await env.DB.prepare(`INSERT INTO ${ob.table} (${cols.join(",")}) VALUES (${cols.map(() => "?").join(",")})`).bind(...cols.map(c => rec[c])).run();
  const id = res.meta.last_row_id;
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO ${ob.act} (${ob.fk}, "by", at, text) VALUES (?, ?, ?, ?)`).bind(id, me.n, now, `Onboarding started from Active Clients`),
    env.DB.prepare(`INSERT INTO ${kind.act} (${kind.fk}, "by", at, text) VALUES (?, ?, ?, ?)`).bind(current.id, me.n, now, "Onboarding started"),
  ]);
  const row = await env.DB.prepare(`SELECT * FROM ${ob.table} WHERE id = ?`).bind(id).first();
  const after = await afterSave(env, url, ob, "onboarding", row, null, me);
  return json({ created: { kind: "onboarding", row: after.row }, slack: after.slack });
}

/* ---------- After every create / save: tab-specific work, then Slack briefs ---------- */
/*__TICKETS__*/
async function afterSave(env, url, kind, kindKey, row, current, me) {
  const slack = {};
  if (HOOKS[kindKey]) {
    try { const h = await HOOKS[kindKey](env, url, kind, row, current, me); row = h.row || row; Object.assign(slack, h.out || {}); }
    catch (e) { slack.failed = [String((e && e.message) || e)]; }
  }
  try { row = await milestones(env, url, kind, kindKey, row, current, me, slack); } catch (e) { slack.failed = [...(slack.failed || []), String((e && e.message) || e)]; }
  const n = await notifyTeam(env, url, kind, kindKey, row, current, me);
  if (n) {
    if (n.sent && n.sent.length) slack.sent = n.sent;
    if (n.skipped && n.skipped.length) { slack.skipped = n.skipped; slack.reason = n.reason; }
    if (n.failed && n.failed.length) slack.failed = [...(slack.failed || []), ...n.failed];
  }
  if (kind.scrub) row = kind.scrub(row, me);
  return { row, slack: Object.keys(slack).length ? slack : null };
}

/* ============================================================================
 * V4 — Overview, Support Requests, Investors (committed/funded), new menu names,
 * and more Slack: support channel, milestone posts to #crm-updates, "Send to Slack" on any record,
 * overview / my-list on demand, and an optional morning digest (Cron Trigger).
 * ========================================================================== */
const SLACK_NOT_CONNECTED = "Slack isn't connected yet (add the SLACK_BOT_TOKEN secret to the Worker)";
const filled = (v) => v != null && String(v).trim() !== "" && !/^(no|n|false|0)$/i.test(String(v).trim());
const todayET = () => ymdTZ(new Date());
const TZ = "America/New_York";
function ymdTZ(d) { return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d); }

/* ---- Names that match how the team talks about them ---- */
Object.assign(KINDS.merchants, { label: "Merchant Pipeline", sub: "Merchant leads, referrals and outreach" });
Object.assign(KINDS.integrations, { label: "Integration Pipeline", sub: "Integration partners we're talking to" });
Object.assign(KINDS.issues, { label: "Bug Reporting", singular: "bug report", what: "bug", sub: "Bugs and problems, sorted by urgency" });
KINDS.issues.actions = [
  { id: "resolve", label: "Mark fixed ✓", primary: true, done: "Bug marked fixed" },
  { id: "reopen", label: "Reopen", done: "Bug reopened" },
];
Object.assign(KINDS.features, { label: "Feature Requests", singular: "feature request", what: "feature request", sub: "What clients and the team are asking for" });

/* ---- Investor Pipeline → Investors ---- */
const INV_STATUS = ["Committed", "Docs signed", "Funded"];
{
  const k = KINDS.investors;
  Object.assign(k, {
    label: "Investor Pipeline", sub: "Prospective investors for the raise", what: "investor prospect",
    where: PIPELINE_WHERE, match: r => r.lifecycle !== "active", extraCols: ["lifecycle", "activated_at"],
    actions: [{ id: "to_active", label: "Move to Investors →", primary: true, confirm: "Move {name} to Investors?", done: "Moved to Investors" }],
  });
  k.sections = [...k.sections, LINKS_SECTION];
  finishKind(k);
}
KINDS.backers = finishKind({
  table: "investors", act: "investor_activity", fk: "investor_id", title: "name",
  singular: "investor", label: "Investors", sub: "Committed and funded investors", what: "investor",
  where: ACTIVE_WHERE, scope: { lifecycle: "active" }, match: r => r.lifecycle === "active", extraCols: ["lifecycle", "activated_at"],
  stageKey: "inv_status", stages: INV_STATUS, stageLabel: "Status", ownerKey: "account_manager", ownerLabel: "Manager",
  dueKey: "next_contact", notify: ["team", "account_manager"],
  actions: [{ id: "to_pipeline", label: "Move back to pipeline", confirm: "Move {name} back to the Investor Pipeline?", done: "Moved back to the Investor Pipeline" }],
  sections: [
    ["Investor", [
      F("name", "Name", "text", { req: true, w: 2 }), F("email", "Email", "email"), F("phone", "Phone", "tel"),
      F("industry", "Focus", "text"), F("source", "Source", "text"),
    ]],
    ["Investment", [
      F("intended", "Amount ($)", "money"), F("inv_status", "Status", "select", { o: INV_STATUS }),
      F("agreement", "Instrument", "select", { o: ["SAFE", "Equity", "Convertible note"] }),
      F("valuation", "Valuation ($)", "money"), F("val_type", "Valuation basis", "select", { o: ["Pre-money", "Post-money", "SAFE"] }),
      F("activated_at", "Committed on", "date"), F("check_received", "Check received", "date"), F("wire_sent", "Wire received", "date"),
    ]],
    ["Board & strategic", [
      F("board_seats", "Board seat", "select", { o: YESNO }), F("board_count", "Number of seats", "number"), F("strategic", "Strategic value", "number"),
    ]],
    ["Relationship", [
      F("account_manager", "Who manages the relationship", "select", { o: TEAM_NAMES }), F("last_contact", "Last contact", "date"),
      F("next_contact", "Next contact", "date"), TEAM_FIELD, F("next_steps", "Next steps", "textarea", { w: 2 }),
    ]],
    LINKS_SECTION, NOTES_SECTION,
  ],
});
ACTIONS.investors = {
  to_active: {
    to: "backers", log: "Moved to Investors",
    set: (r) => ({
      lifecycle: "active", activated_at: r.activated_at || todayET(),
      inv_status: r.inv_status || (filled(r.wire_sent) || filled(r.check_received) ? "Funded" : "Committed"),
    }),
  },
};
ACTIONS.backers = { to_pipeline: { to: "investors", log: "Moved back to the Investor Pipeline", set: () => ({ lifecycle: null }) } };

/* ---- Support Requests ---- */
const SUPPORT_STAGES = ["New", "In progress", "Waiting on client", "Resolved"];
const SUPPORT_PRIORITY = ["Urgent", "High", "Normal", "Low"];
const SUPPORT_CATEGORIES = ["Account", "Billing", "Disputes & chargebacks", "Integration", "Onboarding", "Technical", "Other"];
KINDS.support = finishKind({
  table: "support_requests", act: "support_activity", fk: "support_id", title: "title",
  singular: "support request", label: "Support Requests", sub: "Client questions and problems", what: "support request",
  slackHeader: "You've been assigned a support request", extraCols: ["resolved_at", "slack_channel", "slack_ts"],
  stageKey: "status", stages: SUPPORT_STAGES, stageLabel: "Status",
  actions: [
    { id: "resolve", label: "Mark resolved ✓", primary: true, done: "Support request resolved" },
    { id: "reopen", label: "Reopen", done: "Support request reopened" },
    { id: "to_bug", label: "Turn into bug report", confirm: "Create a bug report from this request?", done: "Bug report created" },
  ],
  sections: [
    ["Request", [
      F("title", "What do they need?", "text", { req: true, w: 2 }),
      F("client", "Client", "suggest", { src: "clients" }), F("requester", "Who's asking", "text"),
      F("contact", "Their phone or email", "text"), F("channel", "How they reached us", "select", { o: ["Phone", "Email", "Text", "Slack", "In person", "Other"] }),
      F("category", "Category", "select", { o: SUPPORT_CATEGORIES }), F("priority", "Priority", "select", { o: SUPPORT_PRIORITY }),
      F("status", "Status", "select", { o: SUPPORT_STAGES }), F("received_at", "Received", "datetime"),
      F("summary", "Details", "textarea", { w: 2 }),
    ]],
    ["Handling", [{ ...TEAM_FIELD, l: "Assigned to" }, F("resolution", "How it was resolved", "textarea", { w: 2 })]],
    LINKS_SECTION, NOTES_SECTION,
  ],
});
ACTIONS.support = {
  resolve: { set: () => ({ status: "Resolved" }) },
  reopen: { set: () => ({ status: "In progress" }) },
  to_bug: { create: supportToBug },
};
async function supportToBug(env, url, kind, current, me, now) {
  const ik = KINDS.issues;
  const cat = { Integration: "Integration", Onboarding: "Onboarding", Account: "Account", Billing: "Account" }[current.category] || "Web";
  const urg = { Urgent: "Critical", High: "High", Normal: "Medium", Low: "Low" }[current.priority] || "Medium";
  const rec = {
    title: current.title, category: cat, urgency: urg, status: "Open",
    reported_by: current.client || current.requester || me.n, reported_at: current.received_at || null,
    summary: [current.summary, current.requester && `Reported by ${current.requester}${current.contact ? ` (${current.contact})` : ""}`].filter(Boolean).join("\n\n") || null,
    contact_client: "Yes", links: current.links || null,
    added_by: me.n, created_at: now, updated_by: me.n, updated_at: now,
  };
  const cols = Object.keys(rec);
  const res = await env.DB.prepare(`INSERT INTO ${ik.table} (${cols.join(",")}) VALUES (${cols.map(() => "?").join(",")})`).bind(...cols.map(c => rec[c])).run();
  const id = res.meta.last_row_id;
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO ${ik.act} (${ik.fk}, "by", at, text) VALUES (?, ?, ?, ?)`).bind(id, me.n, now, `Created from support request: ${current.title}`),
    env.DB.prepare(`INSERT INTO ${kind.act} (${kind.fk}, "by", at, text) VALUES (?, ?, ?, ?)`).bind(current.id, me.n, now, `Turned into bug report: ${current.title}`),
  ]);
  const row = await env.DB.prepare(`SELECT * FROM ${ik.table} WHERE id = ?`).bind(id).first();
  const after = await afterSave(env, url, ik, "issues", row, null, me);
  return json({ created: { kind: "issues", row: after.row }, slack: after.slack });
}

/* ---------- Tickets (bugs + support) → their Slack channel; edits update the post, fixes reply in thread ---------- */
const URG_EMOJI = { Critical: "🔴", High: "🟠", Medium: "🟡", Low: "🟢", Urgent: "🔴", Normal: "🟡" };
const TICKETS = {
  issues: {
    envKey: "SLACK_ISSUES_CHANNEL", def: "issue-reporting", isNew: "🐞 New bug", isDone: "✅ Fixed", doneWord: "Fixed",
    fields: (r) => [
      ["Category", r.category], ["Urgency", r.urgency && `${URG_EMOJI[r.urgency] || ""} ${r.urgency}`.trim()],
      ["Status", r.status === "Resolved" ? "✅ Fixed" : r.status || "Open"], ["Assigned to", parseTeam(r.team).join(", ") || "Unassigned"],
      ["Reported by", r.reported_by], ["Time of report", slackVal({ t: "datetime" }, r.reported_at)],
      ["Contact the client?", r.contact_client], ["Data privacy concern?", r.privacy_concern === "Yes" ? "⚠️ Yes" : r.privacy_concern],
      ["Multiple reports?", r.multiple_reports === "Yes" ? `Yes${r.report_count ? ` (${r.report_count})` : ""}` : r.multiple_reports],
    ],
  },
  support: {
    envKey: "SLACK_SUPPORT_CHANNEL", def: "support-requests", isNew: "🛟 New support request", isDone: "✅ Resolved", doneWord: "Resolved",
    fields: (r) => [
      ["Client", r.client], ["Who's asking", [r.requester, r.contact].filter(Boolean).join(" · ")],
      ["Priority", r.priority && `${URG_EMOJI[r.priority] || ""} ${r.priority}`.trim()], ["Status", r.status === "Resolved" ? "✅ Resolved" : r.status || "New"],
      ["Category", r.category], ["How they reached us", r.channel],
      ["Received", slackVal({ t: "datetime" }, r.received_at)], ["Assigned to", parseTeam(r.team).join(", ") || "Unassigned"],
    ],
  },
};
const channelFor = (env, key, def) => {
  const ch = String(env[key] || def).trim();
  return /^[CG][A-Z0-9]{6,}$/.test(ch) ? ch : "#" + ch.replace(/^#/, "");
};
const issueChannel = (env) => channelFor(env, "SLACK_ISSUES_CHANNEL", "issue-reporting");
const updatesChannel = (env) => channelFor(env, "SLACK_UPDATES_CHANNEL", "crm-updates");
function ticketMessage(kindKey, row, origin) {
  const T = TICKETS[kindKey], kind = KINDS[kindKey];
  const done = String(row.status || "") === "Resolved";
  const fields = T.fields(row).filter(([, v]) => v);
  const blocks = [
    { type: "header", text: { type: "plain_text", text: clip(`${done ? T.isDone : T.isNew}: ${row[kind.title] || "Untitled"}`, 150), emoji: true } },
    { type: "section", fields: fields.slice(0, 10).map(([l, v]) => ({ type: "mrkdwn", text: clip(`*${mrk(l)}*\n${mrk(v)}`, 1900) })) },
  ];
  if (row.summary) blocks.push({ type: "section", text: { type: "mrkdwn", text: clip(`*Details*\n${mrk(row.summary)}`, 2900) } });
  if (done && row.resolution) blocks.push({ type: "section", text: { type: "mrkdwn", text: clip(`*Resolution*\n${mrk(row.resolution)}`, 2900) } });
  const links = describeMulti("links", row.links);
  if (links) blocks.push({ type: "context", elements: [{ type: "mrkdwn", text: clip(`Linked: ${mrk(links)}`, 2900) }] });
  blocks.push({ type: "context", elements: [{ type: "mrkdwn", text: mrk(`Logged by ${row.added_by || "the team"} in the ChargeSecured CRM`) }] });
  blocks.push({ type: "actions", elements: [{ type: "button", style: "primary", text: { type: "plain_text", text: "Open in CRM" }, url: `${origin}/#${kindKey}/${row.id}` }] });
  return { text: `${done ? T.doneWord : T.isNew.replace(/^\S+\s/, "")}: ${row[kind.title] || "Untitled"}`, blocks };
}
function ticketHook(kindKey) {
  return async (env, url, kind, row, current, me) => {
    const T = TICKETS[kindKey], out = {}, now = new Date().toISOString();
    const isRes = (r) => !!r && String(r.status || "") === "Resolved";
    const logLine = (t) => env.DB.prepare(`INSERT INTO ${kind.act} (${kind.fk}, "by", at, text) VALUES (?, ?, ?, ?)`).bind(row.id, me.n, now, t).run();
    if (isRes(row) && !row.resolved_at) {
      await env.DB.prepare(`UPDATE ${kind.table} SET resolved_at = ? WHERE id = ?`).bind(now, row.id).run(); row.resolved_at = now;
    } else if (!isRes(row) && row.resolved_at) {
      await env.DB.prepare(`UPDATE ${kind.table} SET resolved_at = NULL WHERE id = ?`).bind(row.id).run(); row.resolved_at = null;
    }
    const chName = channelFor(env, T.envKey, T.def);
    if (!env.SLACK_BOT_TOKEN) { if (!current) out.channel = { error: SLACK_NOT_CONNECTED }; return { row, out }; }
    const msg = ticketMessage(kindKey, row, url.origin);
    if (!current) {
      try {
        const r = await slackApi(env, "chat.postMessage", { channel: chName, unfurl_links: false, ...msg });
        await env.DB.prepare(`UPDATE ${kind.table} SET slack_channel = ?, slack_ts = ? WHERE id = ?`).bind(r.channel, r.ts, row.id).run();
        row.slack_channel = r.channel; row.slack_ts = r.ts;
        out.channel = { ok: true, name: chName };
        await logLine(`Posted to ${chName} on Slack`);
      } catch (e) {
        out.channel = { error: e.message, name: chName };
        await logLine(`Not posted to ${chName} on Slack: ${e.message}`);
      }
      return { row, out };
    }
    if (!row.slack_ts) return { row, out };
    try { await slackApi(env, "chat.update", { channel: row.slack_channel, ts: row.slack_ts, ...msg }); } catch {}
    if (isRes(row) !== isRes(current)) {
      const text = isRes(row) ? `✅ ${T.doneWord} by ${me.n}${row.resolution ? `: ${row.resolution}` : ""}` : `↩️ Reopened by ${me.n}`;
      try { await slackApi(env, "chat.postMessage", { channel: row.slack_channel, thread_ts: row.slack_ts, text: clip(text, 3000) }); } catch {}
    }
    return { row, out };
  };
}
const HOOKS = { issues: ticketHook("issues"), support: ticketHook("support") };

/* ---------- Milestones: dates for the Overview + celebration posts to #crm-updates ---------- */
const money$ = (n) => (Number(n) ? "$" + Math.round(Number(n)).toLocaleString("en-US") : "");
async function postUpdate(env, url, text, kindKey, id) {
  const name = updatesChannel(env);
  if (!env.SLACK_BOT_TOKEN) return { error: SLACK_NOT_CONNECTED, name };
  try {
    await slackApi(env, "chat.postMessage", {
      channel: name, text: text.replace(/\*/g, ""), unfurl_links: false,
      blocks: [
        { type: "section", text: { type: "mrkdwn", text: clip(text, 2900) } },
        { type: "actions", elements: [{ type: "button", text: { type: "plain_text", text: "Open in CRM" }, url: `${url.origin}/#${kindKey}/${id}` }] },
      ],
    });
    return { ok: true, name };
  } catch (e) { return { error: e.message, name }; }
}
async function milestones(env, url, kind, kindKey, row, current, me, slack) {
  const set = {}, today = todayET();
  let text = null;
  const enteringActive = kind.scope && kind.scope.lifecycle === "active" && row.lifecycle === "active" && (!current || current.lifecycle !== "active");
  if (enteringActive) {
    if (!row.activated_at) set.activated_at = today;
    const who = mrk(me.n);
    if (kindKey === "clients") text = `🎉 *New client: ${mrk(row.merchant)}*\nClosed by ${mrk(row.rep && row.rep !== "AI Agent" ? row.rep : me.n)}${row.account_manager ? ` · managed by ${mrk(row.account_manager)}` : ""}`;
    if (kindKey === "active_integrations") text = `🔌 *New active integration: ${mrk(row.name)}*${row.int_type ? ` (${mrk(row.int_type)})` : ""}\nMoved live by ${who}`;
    if (kindKey === "backers") text = `💰 *New investor: ${mrk(row.name)}*${money$(row.intended) ? ` · ${money$(row.intended)}` : ""}${row.inv_status ? ` · ${mrk(row.inv_status)}` : ""}`;
  }
  const became = (k, v) => String(row[k] || "") === v && (!current || String(current[k] || "") !== v);
  const left = (k, v) => current && String(current[k] || "") === v && String(row[k] || "") !== v;
  if (kindKey === "onboarding") {
    if (became("status", "Complete")) {
      set.completed_at = today;
      text = `✅ *Onboarding complete: ${mrk(row.client)}*${row.handler ? `\nHandled by ${mrk(row.handler)}` : ""}${row.sales_rep ? ` · sales rep ${mrk(row.sales_rep)}` : ""}`;
    } else if (left("status", "Complete")) set.completed_at = null;
  }
  if (kindKey === "features" && became("status", "Shipped")) {
    if (!row.shipped_date) set.shipped_date = today;
    text = `🚀 *Shipped: ${mrk(row.name)}*${row.summary ? `\n${mrk(clip(String(row.summary), 400))}` : ""}`;
  }
  const cols = Object.keys(set);
  if (cols.length) {
    await env.DB.prepare(`UPDATE ${kind.table} SET ${cols.map(c => `${c} = ?`).join(", ")} WHERE id = ?`).bind(...cols.map(c => set[c]), row.id).run();
    Object.assign(row, set);
  }
  if (text) {
    slack.updates = await postUpdate(env, url, text, kindKey, row.id);
    const line = slack.updates.ok ? `Posted to ${slack.updates.name} on Slack` : `Not posted to ${slack.updates.name} on Slack: ${slack.updates.error}`;
    await env.DB.prepare(`INSERT INTO ${kind.act} (${kind.fk}, "by", at, text) VALUES (?, ?, ?, ?)`).bind(row.id, me.n, new Date().toISOString(), line).run();
  }
  return row;
}
KINDS.onboarding.extraCols = ["completed_at"];

/* ---------- "Send to Slack" on any record ---------- */
async function shareRecord(env, url, kind, kindKey, current, req, me) {
  if (!env.SLACK_BOT_TOKEN) return json({ error: SLACK_NOT_CONNECTED }, 400);
  const body = await req.json().catch(() => ({}));
  const people = [...new Set((Array.isArray(body.people) ? body.people : []).map(String))].filter(n => TEAM_NAMES.includes(n) && n !== "AI Agent");
  const channel = String(body.channel || "").trim().replace(/^#/, "").slice(0, 80);
  if (!people.length && !channel) return json({ error: "Pick a teammate or type a channel." }, 400);
  const { results: notes } = await env.DB.prepare(`SELECT "by" AS by, text FROM ${kind.act} WHERE ${kind.fk} = ? AND text LIKE 'Note: %' ORDER BY id DESC LIMIT 3`).bind(current.id).all();
  const msg = slackBrief({ kind, kindKey, row: current, me, origin: url.origin, notes, usedBy: [], header: `${me.n} shared` });
  const note = String(body.note || "").trim().slice(0, 1500);
  if (note) msg.blocks.splice(2, 0, { type: "section", text: { type: "mrkdwn", text: `💬 *${mrk(me.n)}:* ${mrk(note)}` } });
  const sent = [], failed = [];
  for (const n of people) {
    try { await slackApi(env, "chat.postMessage", { channel: await slackUserId(env, n), ...msg }); sent.push(n); }
    catch (e) { failed.push(`${n}: ${e.message}`); }
  }
  if (channel) {
    try { await slackApi(env, "chat.postMessage", { channel: /^[CG][A-Z0-9]{6,}$/.test(channel) ? channel : "#" + channel, ...msg }); sent.push("#" + channel); }
    catch (e) { failed.push(`#${channel}: ${e.message}`); }
  }
  const now = new Date().toISOString();
  if (sent.length) await env.DB.prepare(`INSERT INTO ${kind.act} (${kind.fk}, "by", at, text) VALUES (?, ?, ?, ?)`).bind(current.id, me.n, now, `Shared on Slack with ${sent.join(", ")}`).run();
  return json({ slack: { sent, failed } });
}

/* ---------- Overview numbers (same definitions as the Overview screen) ---------- */
function dayKeyS(v) {
  if (!v) return null;
  const s = String(v);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(s)) return s.slice(0, 10);
  const d = new Date(s);
  return isNaN(d) ? null : ymdTZ(d);
}
function periodRange(period, todayKey) {
  const [y, m, d] = todayKey.split("-").map(Number);
  const k = (dt) => dt.toISOString().slice(0, 10);
  const fmt = (s, o) => new Date(s + "T12:00:00Z").toLocaleDateString("en-US", { timeZone: "UTC", ...o });
  if (period === "day") return { a: todayKey, b: todayKey, label: `Today, ${fmt(todayKey, { weekday: "short", month: "short", day: "numeric" })}`, word: "today" };
  if (period === "month") {
    const a = k(new Date(Date.UTC(y, m - 1, 1))), b = k(new Date(Date.UTC(y, m, 0)));
    return { a, b, label: fmt(a, { month: "long", year: "numeric" }), word: "this month" };
  }
  const base = Date.UTC(y, m - 1, d), dow = (new Date(base).getUTCDay() + 6) % 7;
  const a = k(new Date(base - dow * 864e5)), b = k(new Date(base + (6 - dow) * 864e5));
  return { a, b, label: `Week of ${fmt(a, { month: "short", day: "numeric" })} – ${fmt(b, { month: "short", day: "numeric" })}`, word: "this week" };
}
async function overviewData(env, period) {
  const q = async (sql) => (await env.DB.prepare(sql).all()).results;
  const [merch, ints, bugs, onb, sup] = await Promise.all([
    q("SELECT lifecycle, status, client_status, created_at, activated_at FROM merchants"),
    q("SELECT lifecycle, status, created_at, activated_at FROM integrations"),
    q("SELECT status, urgency, reported_at, created_at, resolved_at FROM issues"),
    q("SELECT status, bank_connected, created_at, completed_at FROM onboarding"),
    q("SELECT status, created_at, received_at FROM support_requests"),
  ]);
  const P = periodRange(period, todayET());
  const inP = (v) => { const k = dayKeyS(v); return !!k && k >= P.a && k <= P.b; };
  const done = (r) => /^(resolved|complete)$/i.test(r.status || "");
  const pipe = merch.filter(r => r.lifecycle !== "active"), active = merch.filter(r => r.lifecycle === "active");
  const ipipe = ints.filter(r => r.lifecycle !== "active"), iactive = ints.filter(r => r.lifecycle === "active");
  const openBugs = bugs.filter(r => !done(r)), openOnb = onb.filter(r => !done(r));
  return {
    period: P,
    metrics: [
      ["Leads in pipeline", pipe.filter(r => !/^(won|lost)$/i.test(r.status || "")).length, `${pipe.filter(r => inP(r.created_at)).length} added ${P.word}`],
      [`Client leads closed ${P.word}`, active.filter(r => inP(r.activated_at)).length],
      ["Active clients", active.filter(r => !/^churned$/i.test(r.client_status || "")).length],
      ["Active integrations", iactive.length],
      ["Active integration leads", ipipe.filter(r => !/^declined$/i.test(r.status || "")).length, `${ipipe.filter(r => inP(r.created_at)).length} added ${P.word}`],
      [`Integrations added ${P.word}`, iactive.filter(r => inP(r.activated_at || r.created_at)).length],
      ["Bugs unfixed", openBugs.length, `${openBugs.filter(r => /^(critical|high)$/i.test(r.urgency || "")).length} critical or high`],
      [`Bugs reported ${P.word}`, bugs.filter(r => inP(r.reported_at || r.created_at)).length],
      [`Bugs fixed ${P.word}`, bugs.filter(r => inP(r.resolved_at)).length],
      ["Onboarding in progress", openOnb.length, `${openOnb.filter(r => !filled(r.bank_connected)).length} without a bank connected`],
      [`Onboardings completed ${P.word}`, onb.filter(r => inP(r.completed_at)).length],
      ["Support requests open", sup.filter(r => !done(r)).length, `${sup.filter(r => inP(r.received_at || r.created_at)).length} received ${P.word}`],
    ],
  };
}
function overviewMessage(data, origin, by) {
  const f = data.metrics.map(([l, v, sub]) => ({ type: "mrkdwn", text: clip(`*${mrk(l)}*\n${v}${sub ? `  _${mrk(sub)}_` : ""}`, 1900) }));
  return {
    text: `CRM overview: ${data.period.label}`,
    blocks: [
      { type: "header", text: { type: "plain_text", text: clip(`📊 CRM overview · ${data.period.label}`, 150), emoji: true } },
      { type: "section", fields: f.slice(0, 6) },
      { type: "section", fields: f.slice(6, 12) },
      { type: "context", elements: [{ type: "mrkdwn", text: mrk(by ? `Shared by ${by}` : "Morning digest from the ChargeSecured CRM") }] },
      { type: "actions", elements: [{ type: "button", style: "primary", text: { type: "plain_text", text: "Open the CRM" }, url: origin }] },
    ],
  };
}

/* ---------- Each person's list: what's due, assigned and open ---------- */
async function myListMessage(env, name, origin, always) {
  const q = async (sql) => (await env.DB.prepare(sql).all()).results;
  const today = todayET(), soon = ymdTZ(new Date(Date.now() + 7 * 864e5));
  const onTeam = (r) => parseTeam(r.team).includes(name);
  const done = (r) => /^(resolved|done|complete|shipped)$/i.test(r.status || "");
  const due = (d) => !d ? "" : d < today ? ` · *overdue since ${slackVal({ t: "date" }, d)}*` : d === today ? " · *due today*" : ` · due ${slackVal({ t: "date" }, d)}`;
  const items = [];
  const add = (sortKey, kindKey, id, label, extra) => items.push({ s: sortKey || "9999", line: `• <${origin}/#${kindKey}/${id}|${mrk(String(label || "Untitled").replace(/[|<>]/g, " "))}>${extra || ""}` });
  for (const r of await q("SELECT id, merchant, lifecycle, rep, account_manager, team, next_followup FROM merchants WHERE next_followup IS NOT NULL AND next_followup != ''")) {
    const mine = r.lifecycle === "active" ? (r.account_manager === name || onTeam(r)) : (r.rep === name || onTeam(r));
    if (mine && r.next_followup <= soon) add(r.next_followup, r.lifecycle === "active" ? "clients" : "merchants", r.id, `Follow up: ${r.merchant}`, due(r.next_followup));
  }
  for (const r of await q("SELECT id, name, lifecycle, account_manager, added_by, team, next_contact FROM investors WHERE next_contact IS NOT NULL AND next_contact != ''")) {
    const mine = r.account_manager === name || onTeam(r) || (r.lifecycle !== "active" && r.added_by === name);
    if (mine && r.next_contact <= soon) add(r.next_contact, r.lifecycle === "active" ? "backers" : "investors", r.id, `Investor: ${r.name}`, due(r.next_contact));
  }
  for (const r of await q("SELECT id, task, status, team, due_date FROM tasks")) if (!done(r) && onTeam(r)) add(r.due_date, "tasks", r.id, `Task: ${r.task}`, due(r.due_date));
  for (const r of await q("SELECT id, title, status, urgency, team FROM issues")) if (!done(r) && onTeam(r)) add("0000" + (["Critical", "High", "Medium", "Low"].indexOf(r.urgency) + 1), "issues", r.id, `Bug: ${r.title}`, r.urgency ? ` · ${URG_EMOJI[r.urgency] || ""} ${r.urgency}` : "");
  for (const r of await q("SELECT id, title, status, priority, team FROM support_requests")) if (!done(r) && onTeam(r)) add("0001", "support", r.id, `Support: ${r.title}`, r.priority ? ` · ${r.priority}` : "");
  for (const r of await q("SELECT id, client, status, handler, team, target_date, bank_connected FROM onboarding")) {
    if (!done(r) && (r.handler === name || onTeam(r))) add(r.target_date, "onboarding", r.id, `Onboarding: ${r.client}`, `${due(r.target_date)}${filled(r.bank_connected) ? "" : " · bank not connected"}`);
  }
  const seenDl = new Set();
  for (const [k, kd] of Object.entries(KINDS)) {
    if (!kd.fields.some(f => f.k === "deadline")) continue;
    const { results } = await env.DB.prepare(`SELECT * FROM ${kd.table}${kd.where ? " WHERE " + kd.where : ""}`).all().catch(() => ({ results: [] }));
    for (const r of results) {
      if (!r.deadline || r.deadline > soon || done(r) || /^(signed|answered|sent to client|declined|voided)$/i.test(r.status || "") || seenDl.has(kd.table + r.id)) continue;
      const mine = onTeam(r) || (kd.ownerKey && r[kd.ownerKey] === name) || (k === "merchants" && r.rep === name);
      if (!mine) continue;
      seenDl.add(kd.table + r.id);
      add(r.deadline, k, r.id, `${kd.singular.charAt(0).toUpperCase() + kd.singular.slice(1)}: ${r[kd.title] || "Untitled"}`, ` · deadline${due(r.deadline).replace(/^ · /, " ")}`);
    }
  }
  const { results: waiting } = await env.DB.prepare("SELECT * FROM assignments WHERE person = ? AND status = 'Pending'").bind(name).all().catch(() => ({ results: [] }));
  for (const a of waiting) {
    const kd = KINDS[a.kind]; if (!kd || a.assigned_by === name) continue;
    const r = await env.DB.prepare(`SELECT * FROM ${kd.table} WHERE id = ?`).bind(a.record_id).first().catch(() => null);
    if (r && !done(r)) add("0002", a.kind, a.record_id, `Needs your answer: ${r[kd.title] || "Untitled"}`, ` · from ${mrk(a.assigned_by || "")}`);
  }
  const callLines = await callsForBrief(env, name, origin).catch(() => []);
  if (!items.length && !callLines.length && !always) return null;
  items.sort((a, b) => a.s.localeCompare(b.s));
  const lines = items.slice(0, 40).map(x => x.line);
  const chunks = [];
  for (let i = 0; i < lines.length; i += 15) chunks.push(lines.slice(i, i + 15).join("\n"));
  return {
    text: `Your CRM list for today: ${items.length + callLines.length} item${items.length + callLines.length === 1 ? "" : "s"}`,
    blocks: [
      { type: "header", text: { type: "plain_text", text: `☀️ Your list for today, ${name}`, emoji: true } },
      ...callLines.map(t => ({ type: "section", text: { type: "mrkdwn", text: clip(t, 2900) } })),
      ...(chunks.length ? chunks.map(t => ({ type: "section", text: { type: "mrkdwn", text: clip(t, 2900) } }))
        : callLines.length ? [] : [{ type: "section", text: { type: "mrkdwn", text: "Nothing assigned or due. 🎉" } }]),
      { type: "context", elements: [{ type: "mrkdwn", text: "Follow-ups due in the next 7 days, plus your open tasks, bugs, support requests and onboardings." }] },
    ],
  };
}

async function slackRoutes(req, env, url, me) {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (!env.SLACK_BOT_TOKEN) return json({ error: SLACK_NOT_CONNECTED }, 400);
  const body = await req.json().catch(() => ({}));
  const what = url.pathname.split("/")[4];
  try {
    if (what === "overview") {
      const data = await overviewData(env, ["day", "week", "month"].includes(body.period) ? body.period : "week");
      const toMe = body.target === "me";
      await slackApi(env, "chat.postMessage", { channel: toMe ? await slackUserId(env, me.n) : updatesChannel(env), ...overviewMessage(data, url.origin, me.n) });
      return json({ ok: true, sentTo: toMe ? "your Slack DMs" : updatesChannel(env) });
    }
    if (what === "mylist") {
      await slackApi(env, "chat.postMessage", { channel: await slackUserId(env, me.n), ...(await myListMessage(env, me.n, url.origin, true)) });
      return json({ ok: true, sentTo: "your Slack DMs" });
    }
  } catch (e) { return json({ error: `Slack: ${e.message}` }, 502); }
  return json({ error: "Not found" }, 404);
}

/* ---------- Morning brief, 8:30 AM Eastern on weekdays ----------
 * Cron Triggers run on UTC, which drifts an hour with daylight saving, so this Worker is scheduled at both
 * 12:30 and 13:30 UTC ("30 12,13 * * 1-5") and only sends on the run that is 8:30 AM in New York.
 * SLACK_BRIEF_HOUR / SLACK_BRIEF_MINUTE change the time; SLACK_BRIEF_DAYS (e.g. "1,2,3,4,5") changes the days. */
function briefDue(env) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "numeric", minute: "numeric", weekday: "short", hour12: false })
    .formatToParts(new Date());
  const get = (t) => (parts.find(p => p.type === t) || {}).value;
  const hour = Number(get("hour")) % 24, minute = Number(get("minute"));
  const dow = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[get("weekday")];
  const days = String(env.SLACK_BRIEF_DAYS || "1,2,3,4,5").split(",").map(s => Number(s.trim()));
  if (!days.includes(dow)) return false;
  const want = Number(env.SLACK_BRIEF_HOUR ?? 8), wantMin = Number(env.SLACK_BRIEF_MINUTE ?? 30);
  // Cron can fire a little early or late, so accept anything within half an hour of the target.
  return Math.abs((hour * 60 + minute) - (want * 60 + wantMin)) <= 30;
}
async function dailyDigest(env) {
  if (!env.SLACK_BOT_TOKEN || !env.DB) return;
  if (!briefDue(env)) return;
  await ensureIntegrationTables(env);
  const origin = String(env.CRM_URL || "https://ccidentify.com").replace(/\/$/, "");
  try { await slackApi(env, "chat.postMessage", { channel: updatesChannel(env), ...overviewMessage(await overviewData(env, "week"), origin, null) }); } catch {}
  const dowET = new Intl.DateTimeFormat("en-US", { timeZone: TZ, weekday: "short" }).format(new Date());
  if (dowET === "Mon") { try { await weeklyReportOnce(env, origin); } catch {} }
  for (const name of TEAM_NAMES.filter(n => n !== "AI Agent")) {
    try {
      const msg = await myListMessage(env, name, origin, false);
      if (msg) await slackApi(env, "chat.postMessage", { channel: await slackUserId(env, name), ...msg });
    } catch {}
  }
}

/* ============================================================================
 * V5 — Schedule (calls) and Availability.
 * Calls carry their Zoom link, who's on them, the client or investor, materials and call notes.
 * Availability is each person's own: time off, busy blocks and focus time, one-off or weekly.
 * Free/busy is worked out from those blocks plus everyone's other calls, and is checked again on save,
 * so the organizer hears about a clash even if two people book at once.
 * ========================================================================== */
const CALL_TYPES = [
  "Discovery call", "Demo", "Follow-up", "Client check-in", "Onboarding call", "Support call",
  "Investor pitch", "Investor update", "Integration partner", "Advisor call", "Internal", "Interview", "Other",
];
const CALL_STATUS = ["Scheduled", "Confirmed", "Completed", "No-show", "Rescheduled", "Canceled"];
const DURATIONS = ["15", "30", "45", "60", "90", "120"];
const BUSY_KINDS = ["Time off", "Out of office", "Busy", "Focus time"];
const REPEATS = ["Does not repeat", "Every week"];

KINDS.calls = finishKind({
  table: "calls", act: "call_activity", fk: "call_id", title: "title",
  singular: "call", label: "Schedule", sub: "Calls, who's on them and what to send", what: "call",
  slackHeader: "You're on this call", extraCols: ["reminded_at"],
  stageKey: "status", stages: CALL_STATUS, stageLabel: "Status", ownerKey: "organizer", ownerLabel: "Runs the call",
  dueKey: "materials_due", notify: ["team", "organizer"],
  actions: [
    { id: "remind_materials", label: "Remind about materials", done: "Reminder sent" },
    { id: "complete", label: "Mark completed ✓", primary: true, done: "Call marked completed" },
    { id: "cancel_call", label: "Cancel call", confirm: "Cancel {name}?", done: "Call canceled" },
  ],
  sections: [
    ["Call", [
      F("title", "What's the call?", "text", { req: true, w: 2 }),
      F("call_type", "Type of call", "select", { o: CALL_TYPES }), F("status", "Status", "select", { o: CALL_STATUS }),
      F("start_at", "Date and time", "datetime"), F("duration", "Length (minutes)", "select", { o: DURATIONS }),
      F("zoom_url", "Zoom link", "url", { w: 2 }),
    ]],
    ["Who's on it", [
      F("organizer", "Who's running the call", "select", { o: TEAM_NAMES }),
      F("team", "Team members on the call", "attendees", { w: 2 }),
      F("guests", "Their side (client, investor or partner)", "contacts", { w: 2 }),
    ]],
    LINKS_SECTION,
    ["Materials", [
      F("materials_needed", "What needs to be sent before the call", "textarea", { w: 2 }),
      F("materials_due", "Send materials by", "date"), F("materials_sent", "Materials sent", "select", { o: YESNO }),
    ]],
    ["Agenda & notes", [
      F("agenda", "Agenda", "textarea", { w: 2 }),
      F("notes", "Call notes", "textarea", { w: 2 }),
      F("next_steps", "Next steps", "textarea", { w: 2 }),
    ]],
  ],
});

KINDS.availability = finishKind({
  table: "availability", act: "availability_activity", fk: "availability_id", title: "note",
  singular: "time block", label: "Availability", sub: "When the team is away, busy or heads-down", what: "time block",
  stageKey: "kind", stages: BUSY_KINDS, stageLabel: "Type", ownerKey: "person", ownerLabel: "Person",
  sections: [
    ["Time block", [
      F("person", "Who", "select", { o: TEAM_NAMES, req: true }),
      F("kind", "Type", "select", { o: BUSY_KINDS }),
      F("note", "What is it? (optional)", "text", { w: 2 }),
      F("all_day", "All day", "select", { o: YESNO }),
      F("repeat", "Repeat", "select", { o: REPEATS }),
      F("start_at", "From", "datetime"), F("end_at", "Until", "datetime"),
    ]],
  ],
});

/* ---------- Free / busy ----------
 * Times are the wall-clock values people type ("2026-10-14T09:30"), compared as minutes since 1970 in that
 * same clock. Everyone here works to one calendar, so no time-zone conversion is involved.  */
const MINS = (s) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(String(s || ""));
  if (!m) return null;
  return Math.floor(Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)) / 60000);
};
const DAY = 1440;
const callSpan = (c) => {
  const s = MINS(c.start_at);
  return s === null ? null : [s, s + (Number(c.duration) || 30)];
};
function blockSpans(b, winA, winB) {
  const allDay = filled(b.all_day);
  let s = MINS(b.start_at), e = MINS(b.end_at);
  if (s === null && e === null) return [];
  if (s === null) s = e; if (e === null) e = s;
  if (allDay) { s = Math.floor(s / DAY) * DAY; e = Math.floor(e / DAY) * DAY + DAY; }
  if (e <= s) e = s + (allDay ? DAY : 30);
  if (!/week/i.test(String(b.repeat || ""))) return [[s, e]];
  const week = 7 * DAY, out = [];
  const len = Math.min(e - s, week);
  let first = s + Math.floor((winA - s) / week) * week;
  if (first > winA) first -= week;
  for (let t = first; t <= winB + week; t += week) { if (t + len > winA && t < winB) out.push([t, t + len]); if (out.length > 8) break; }
  return out;
}
const overlaps = (a, b) => a && b && a[0] < b[1] && b[0] < a[1];
function conflictsFor(span, people, blocks, calls, selfId) {
  const out = {};
  if (!span) return out;
  for (const p of people) {
    const hit = blocks.find(b => String(b.person) === p && blockSpans(b, span[0] - DAY, span[1] + DAY).some(x => overlaps(x, span)));
    if (hit) { out[p] = { why: hit.kind || "Busy", detail: hit.note || "", id: hit.id, kind: "availability" }; continue; }
    const call = calls.find(c => c.id !== selfId && !/^(canceled|rescheduled)$/i.test(c.status || "")
      && (String(c.organizer) === p || parseTeam(c.team).includes(p)) && overlaps(callSpan(c), span));
    if (call) out[p] = { why: "On another call", detail: call.title || "", id: call.id, kind: "calls" };
  }
  return out;
}
async function callConflicts(env, row, people) {
  if (!people.length) return {};
  const span = callSpan(row);
  if (!span) return {};
  const [{ results: blocks }, { results: calls }] = await Promise.all([
    env.DB.prepare("SELECT id, person, kind, note, all_day, repeat, start_at, end_at FROM availability").all(),
    env.DB.prepare("SELECT id, title, organizer, team, status, start_at, duration FROM calls").all(),
  ]);
  return conflictsFor(span, people, blocks, calls, row.id);
}

/* ---------- Slack ---------- */
const callWhen = (row) => {
  const s = slackVal({ t: "datetime" }, row.start_at);
  return s ? `${s}${row.duration ? ` · ${row.duration} min` : ""}` : "Time not set yet";
};
function callBlocks(row, origin, extra) {
  const team = parseTeam(row.team);
  const lines = [
    ["When", callWhen(row)], ["Type", row.call_type], ["Runs the call", row.organizer],
    ["Team on the call", team.join(", ") || "—"],
    ["Their side", describeMulti("contacts", row.guests)], ["Linked", describeMulti("links", row.links)],
    ["Materials to send", row.materials_needed && clip(String(row.materials_needed), 300)],
    ["Send materials by", filled(row.materials_sent) ? "Sent ✓" : slackVal({ t: "date" }, row.materials_due)],
  ].filter(([, v]) => v);
  const blocks = [{ type: "section", fields: lines.slice(0, 10).map(([l, v]) => ({ type: "mrkdwn", text: clip(`*${mrk(l)}*\n${mrk(v)}`, 1900) })) }];
  if (extra) blocks.push({ type: "section", text: { type: "mrkdwn", text: clip(extra, 2900) } });
  if (row.agenda) blocks.push({ type: "section", text: { type: "mrkdwn", text: clip(`*Agenda*\n${mrk(String(row.agenda))}`, 2900) } });
  const el = [];
  if (safeUrlS(row.zoom_url)) el.push({ type: "button", style: "primary", text: { type: "plain_text", text: "Join Zoom" }, url: safeUrlS(row.zoom_url) });
  el.push({ type: "button", text: { type: "plain_text", text: "Open in CRM" }, url: `${origin}/#calls/${row.id}` });
  blocks.push({ type: "actions", elements: el });
  return blocks;
}
const safeUrlS = (u) => /^https?:\/\//i.test(String(u || "").trim()) ? String(u).trim() : "";
async function dmTeam(env, names, msg) {
  const sent = [], failed = [];
  for (const n of names) {
    try { await slackApi(env, "chat.postMessage", { channel: await slackUserId(env, n), unfurl_links: false, ...msg }); sent.push(n); }
    catch (e) { failed.push(`${n}: ${e.message}`); }
  }
  return { sent, failed };
}

HOOKS.calls = async (env, url, kind, row, current, me) => {
  const out = {};
  const team = parseTeam(row.team);
  const added = team.filter(n => !(current ? parseTeam(current.team) : []).includes(n));
  const people = [...new Set([...(added.length ? added : team), row.organizer].filter(Boolean))].filter(n => TEAM_NAMES.includes(n));
  const moved = current && (current.start_at || "") !== (row.start_at || "") && filled(row.start_at);
  const check = moved ? [...new Set([...team, row.organizer].filter(Boolean))] : added;
  const clash = await callConflicts(env, row, check.filter(n => TEAM_NAMES.includes(n)));
  const names = Object.keys(clash);
  if (names.length) {
    out.conflicts = names.map(n => ({ person: n, why: clash[n].why, detail: clash[n].detail }));
    const list = names.map(n => `• *${mrk(n)}* — ${mrk(clash[n].why)}${clash[n].detail ? `: ${mrk(clash[n].detail)}` : ""}`).join("\n");
    const tell = [...new Set([row.organizer, me.n].filter(n => n && TEAM_NAMES.includes(n)))];
    const r = await dmTeam(env, tell, {
      text: `Scheduling clash on ${row.title || "a call"}`,
      blocks: [
        { type: "header", text: { type: "plain_text", text: clip(`⚠️ Not available: ${row.title || "Call"}`, 150), emoji: true } },
        { type: "section", text: { type: "mrkdwn", text: clip(`${list}\n\n_${mrk(callWhen(row))}_`, 2900) } },
        { type: "actions", elements: [{ type: "button", text: { type: "plain_text", text: "Open in CRM" }, url: `${url.origin}/#calls/${row.id}` }] },
      ],
    });
    out.conflictNotified = r.sent;
    await env.DB.prepare(`INSERT INTO ${kind.act} (${kind.fk}, "by", at, text) VALUES (?, ?, ?, ?)`)
      .bind(row.id, me.n, new Date().toISOString(), `Scheduling clash: ${names.map(n => `${n} (${clash[n].why})`).join(", ")}`).run();
  }
  if (moved && people.length) {
    const r = await dmTeam(env, people.filter(n => n !== me.n), {
      text: `${row.title || "A call"} moved to ${callWhen(row)}`,
      blocks: [
        { type: "header", text: { type: "plain_text", text: clip(`🗓️ Moved: ${row.title || "Call"}`, 150), emoji: true } },
        ...callBlocks(row, url.origin, `_Rescheduled by ${mrk(me.n)}${current.start_at ? ` — was ${mrk(slackVal({ t: "datetime" }, current.start_at))}` : ""}_`),
      ],
    });
    if (r.sent.length) out.moved = r.sent;
  }
  return { row, out };
};

ACTIONS.calls = {
  complete: { set: () => ({ status: "Completed" }) },
  cancel_call: { set: () => ({ status: "Canceled" }) },
  remind_materials: { create: remindMaterials },
};
async function remindMaterials(env, url, kind, current, me, now) {
  if (!env.SLACK_BOT_TOKEN) return json({ error: SLACK_NOT_CONNECTED }, 400);
  const who = [...new Set([...parseTeam(current.team), current.organizer].filter(n => n && TEAM_NAMES.includes(n)))];
  if (!who.length) return json({ error: "Add the team members who are on this call first." }, 400);
  const r = await dmTeam(env, who, {
    text: `Materials to send for ${current.title || "a call"}`,
    blocks: [
      { type: "header", text: { type: "plain_text", text: clip(`📎 Send materials: ${current.title || "Call"}`, 150), emoji: true } },
      ...callBlocks(current, url.origin, `_${mrk(me.n)} is asking for the materials to go out${current.materials_due ? ` by ${mrk(slackVal({ t: "date" }, current.materials_due))}` : ""}._`),
    ],
  });
  if (r.sent.length) await env.DB.prepare(`INSERT INTO ${kind.act} (${kind.fk}, "by", at, text) VALUES (?, ?, ?, ?)`)
    .bind(current.id, me.n, now, `Materials reminder sent to ${r.sent.join(", ")}`).run();
  const row = await env.DB.prepare(`SELECT * FROM calls WHERE id = ?`).bind(current.id).first();
  return json({ row, slack: { sent: r.sent, failed: r.failed } });
}

/* ---------- Calls and materials in the 8:30 brief ---------- */
async function callsForBrief(env, name, origin) {
  const today = todayET(), end = MINS(today) + 2 * DAY;
  const { results } = await env.DB.prepare("SELECT * FROM calls WHERE start_at IS NOT NULL AND start_at != ''").all();
  const mine = results.filter(c => !/^(canceled|completed)$/i.test(c.status || "")
    && (c.organizer === name || parseTeam(c.team).includes(name)));
  const t0 = MINS(today), t1 = t0 + DAY;
  const todays = mine.filter(c => { const s = MINS(c.start_at); return s !== null && s >= t0 && s < t1; })
    .sort((a, b) => MINS(a.start_at) - MINS(b.start_at));
  const owing = mine.filter(c => {
    if (filled(c.materials_sent) || !String(c.materials_needed || "").trim()) return false;
    const due = MINS(c.materials_due), s = MINS(c.start_at);
    return (due !== null && due <= t1) || (s !== null && s < end);
  });
  const lines = [];
  if (todays.length) lines.push("*Calls today*\n" + todays.map(c => {
    const hhmm = String(c.start_at).slice(11, 16), h = Number(hhmm.slice(0, 2));
    const when = `${((h + 11) % 12) + 1}:${hhmm.slice(3)} ${h < 12 ? "AM" : "PM"}`;
    const zoom = safeUrlS(c.zoom_url);
    return `• *${mrk(when)}* <${origin}/#calls/${c.id}|${mrk(String(c.title || "Call").replace(/[|<>]/g, " "))}>${zoom ? ` · <${zoom}|Join>` : ""}`;
  }).join("\n"));
  if (owing.length) lines.push("*Materials to send*\n" + owing.map(c =>
    `• <${origin}/#calls/${c.id}|${mrk(String(c.title || "Call").replace(/[|<>]/g, " "))}> — ${mrk(clip(String(c.materials_needed || "materials"), 120))}`).join("\n"));
  return lines;
}
/* ============================================================================
 * V6 — Company Directory (admins add people), deadlines on everything, assignments people accept /
 * decline / answer with a new time (with Slack buttons), Questions routed to whoever answers them,
 * Documents sent for signature through DocuSign, Email templates sent from the case lead's own Gmail,
 * team meeting booking with Zoom + Google Calendar, file storage, and the iPhone app files.
 *
 * Optional connections (each feature says plainly when its connection is missing):
 *   SLACK_SIGNING_SECRET      Slack buttons (Accept / Can't make it / Suggest a time)
 *   GOOGLE_SERVICE_ACCOUNT    service-account JSON with domain-wide delegation for gmail.send + calendar.events
 *   ZOOM_ACCOUNT_ID, ZOOM_CLIENT_ID, ZOOM_CLIENT_SECRET   (Server-to-Server OAuth app)
 *   DOCUSIGN_INTEGRATION_KEY, DOCUSIGN_USER_ID, DOCUSIGN_ACCOUNT_ID, DOCUSIGN_PRIVATE_KEY, DOCUSIGN_ENV
 *   FILES                     optional R2 bucket binding; without it, files are kept in the database
 * ========================================================================== */
const ADMINS_DEFAULT = ["Harrison"];
const EXPERTISE = ["Legal", "Compliance", "Pricing", "Technical", "Product", "Finance", "Sales", "Operations"];
const PALETTE = ["#2F5D8C", "#7A4E9C", "#1E7F6E", "#A2621B", "#3B7A2E", "#9C3B5E", "#4A5B70", "#2C7FA8", "#8A5A2B", "#5B6B2E", "#6A3FA0", "#B0466B"];
const TEAM_SEED = [
  ...TEAM.filter(t => t.name !== "AI Agent").map(t => ({
    name: t.name, color: t.color, role: ADMINS_DEFAULT.includes(t.name) ? "Admin" : "Member",
    expertise: t.name === "Jared" ? JSON.stringify(["Legal", "Compliance"]) : null,
    title: t.name === "Jared" ? "General Counsel" : null,
  })),
  { name: "Sam", full_name: "Sam Shela", color: "#B0466B", role: "Member" },
];
const AI_AGENT = TEAM.find(t => t.name === "AI Agent") || { name: "AI Agent", color: "#B3122E" };

/* ---------- Company Directory: the team list everything else uses ---------- */
KINDS.directory = finishKind({
  table: "directory", act: "directory_activity", fk: "directory_id", title: "name",
  singular: "team member", label: "Company Directory", sub: "Everyone at ChargeSecured", what: "team member",
  stageKey: "role", stages: ["Admin", "Member"], stageLabel: "Access",
  extraCols: ["color"], noTeam: true,
  canWrite: (me) => isAdmin(me.n), denied: "Only admins (currently Harrison) can add or change team members.",
  actions: [
    { id: "book", label: "Request a meeting", primary: true, client: true },
    { id: "copy_link", label: "Copy booking link", client: true },
  ],
  sections: [
    ["Person", [
      F("name", "Name used in the CRM (usually first name)", "text", { req: true }),
      F("full_name", "Full name", "text"), F("title", "Title", "text"),
      F("email", "Work email", "email"), F("phone", "Phone", "tel"),
      F("role", "Access", "select", { o: ["Member", "Admin"] }), F("active", "Active", "select", { o: YESNO }),
    ]],
    ["Answers questions about", [F("expertise", "Questions about these topics go to this person", "tags", { w: 2, o: EXPERTISE })]],
    ["Slack", [F("slack_id", "Slack member ID (only if their Slack email is different)", "text", { w: 2 })]],
  ],
});
let teamLoadedAt = 0, v6Ready = false;
async function ensureV6(env) {
  if (v6Ready) return;
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS directory (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, full_name TEXT, title TEXT,
      email TEXT, phone TEXT, role TEXT, active TEXT, expertise TEXT, slack_id TEXT, color TEXT, deadline TEXT,
      added_by TEXT, created_at TEXT, updated_by TEXT, updated_at TEXT)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS directory_activity (id INTEGER PRIMARY KEY AUTOINCREMENT, directory_id INTEGER, "by" TEXT, at TEXT, text TEXT)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS assignments (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT, record_id INTEGER, person TEXT,
      assigned_by TEXT, assigned_at TEXT, status TEXT, suggested_at TEXT, note TEXT, responded_at TEXT, gcal_event_id TEXT)`),
    env.DB.prepare(`CREATE INDEX IF NOT EXISTS idx_asg_person ON assignments(person, status)`),
    env.DB.prepare(`CREATE INDEX IF NOT EXISTS idx_asg_record ON assignments(kind, record_id)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS files (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, type TEXT, size INTEGER, storage TEXT,
      r2_key TEXT, uploaded_by TEXT, created_at TEXT)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS file_chunks (file_id INTEGER, seq INTEGER, data TEXT, PRIMARY KEY (file_id, seq))`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS usage (person TEXT, day TEXT, seconds INTEGER, last_at INTEGER, PRIMARY KEY (person, day))`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS crm_meta (key TEXT PRIMARY KEY, value TEXT, at TEXT)`),
  ]);
  const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM directory").first();
  if (!n.n) {
    const now = new Date().toISOString();
    await env.DB.batch(TEAM_SEED.map(t => env.DB.prepare(`INSERT INTO directory (name, full_name, title, role, active, expertise, color, added_by, created_at, updated_by, updated_at)
      VALUES (?, ?, ?, ?, 'Yes', ?, ?, 'Setup', ?, 'Setup', ?)`).bind(t.name, t.full_name || null, t.title || null, t.role, t.expertise || null, t.color, now, now)));
  }
  v6Ready = true;
}
// TEAM and TEAM_NAMES are shared by every select list, so they're refilled in place from the directory.
async function loadTeam(env, force) {
  if (!env.DB) return;
  if (!force && Date.now() - teamLoadedAt < 20000) return;
  await ensureV6(env);
  const { results } = await env.DB.prepare("SELECT * FROM directory ORDER BY id").all();
  const people = results.filter(r => r.name && !/^no$/i.test(r.active || "")).map((r, i) => ({
    name: String(r.name).trim(), color: r.color || PALETTE[i % PALETTE.length], full_name: r.full_name || "", title: r.title || "",
    email: r.email || "", phone: r.phone || "", role: r.role || "Member", slack_id: r.slack_id || "",
    expertise: (() => { try { return JSON.parse(r.expertise || "[]"); } catch { return []; } })(),
  }));
  TEAM.splice(0, TEAM.length, ...people, AI_AGENT);
  TEAM_NAMES.splice(0, TEAM_NAMES.length, ...TEAM.map(t => t.name));
  teamLoadedAt = Date.now();
}
const member = (name) => TEAM.find(t => t.name === name);
function isAdmin(name) {
  const admins = TEAM.filter(t => t.role === "Admin");
  return admins.length ? admins.some(t => t.name === name) : ADMINS_DEFAULT.includes(name);
}
const emailOf = (name) => {
  const t = member(name);
  return (t && t.email) || `${String(name).toLowerCase().replace(/\s+/g, "")}@chargesecured.com`;
};
HOOKS.directory = async (env, url, kind, row) => {
  teamLoadedAt = 0; slackIds.delete(row.name);
  if (!row.color) {
    const c = PALETTE[(row.id - 1) % PALETTE.length];
    await env.DB.prepare("UPDATE directory SET color = ? WHERE id = ?").bind(c, row.id).run(); row.color = c;
  }
  await loadTeam(env, true);
  return { row, out: {} };
};

/* ---------- Questions: flagged on a call, routed to whoever answers that topic ---------- */
KINDS.questions = finishKind({
  table: "questions", act: "question_activity", fk: "question_id", title: "question",
  singular: "question", label: "Questions", sub: "Questions from calls, routed to the right person", what: "question",
  slackHeader: "A question for you", stageKey: "status", stages: ["Open", "Answered", "Sent to client"], stageLabel: "Status",
  ownerKey: "routed_to", ownerLabel: "Answering", notify: ["routed_to"],
  sections: [
    ["Question", [
      F("question", "The question", "text", { req: true, w: 2 }),
      F("category", "Topic", "select", { o: EXPERTISE }), F("routed_to", "Who should answer", "select", { o: TEAM_NAMES }),
      F("asked_by", "Who asked it (their side)", "text"), F("raised_by", "Flagged by", "select", { o: TEAM_NAMES }),
      F("status", "Status", "select", { o: ["Open", "Answered", "Sent to client"] }), F("deadline", "Answer needed by", "date"),
      F("details", "Context", "textarea", { w: 2 }),
    ]],
    ["Answer", [F("answer", "Answer", "textarea", { w: 2 })]],
    LINKS_SECTION,
  ],
});
function routeQuestion(category) {
  const hit = TEAM.find(t => t.name !== "AI Agent" && (t.expertise || []).includes(category));
  if (hit) return hit.name;
  if (/^(legal|compliance)$/i.test(category || "") && member("Jared")) return "Jared";
  return null;
}
HOOKS.questions = async (env, url, kind, row, current, me) => {
  const out = {};
  if (!current && !row.routed_to) {
    const to = routeQuestion(row.category);
    if (to) {
      await env.DB.prepare("UPDATE questions SET routed_to = ? WHERE id = ?").bind(to, row.id).run(); row.routed_to = to;
      out.routed = to;
    }
  }
  if (!current && !row.raised_by) {
    await env.DB.prepare("UPDATE questions SET raised_by = ? WHERE id = ?").bind(me.n, row.id).run(); row.raised_by = me.n;
  }
  const answered = (r) => !!r && /^(answered|sent to client)$/i.test(r.status || "");
  if (current && answered(row) && !answered(current) && row.raised_by && row.raised_by !== me.n && env.SLACK_BOT_TOKEN) {
    try {
      await slackApi(env, "chat.postMessage", {
        channel: await slackUserId(env, row.raised_by), text: `${me.n} answered: ${row.question}`,
        blocks: [
          { type: "header", text: { type: "plain_text", text: clip(`💬 Answered: ${row.question}`, 150), emoji: true } },
          { type: "section", text: { type: "mrkdwn", text: clip(`*${mrk(me.n)}:* ${mrk(row.answer || "(see the CRM)")}`, 2900) } },
          { type: "actions", elements: [{ type: "button", text: { type: "plain_text", text: "Open in CRM" }, url: `${url.origin}/#questions/${row.id}` }] },
        ],
      });
      out.answeredTold = row.raised_by;
    } catch {}
  }
  return { row, out };
};

/* ---------- Documents (sent for signature) and Email templates (with document packages) ---------- */
const DOC_TYPES = ["LOI", "NDA", "MSA", "Order form", "Pricing proposal", "Onboarding form", "W-9", "Other"];
const DOC_STATUS = ["To send", "Sent for signature", "Viewed", "Signed", "Declined", "Voided", "Emailed"];
KINDS.documents = finishKind({
  table: "documents", act: "document_activity", fk: "document_id", title: "title",
  singular: "document", label: "Documents", sub: "What needs to go out, and who has signed", what: "document",
  slackHeader: "You're sending a document", stageKey: "status", stages: DOC_STATUS, stageLabel: "Status",
  ownerKey: "owner", ownerLabel: "Sending it", notify: ["owner"], extraCols: ["envelope_id", "sent_at", "signed_at"],
  actions: [
    { id: "docusign", label: "Send for signature (DocuSign)", primary: true, confirm: "Send {name} for signature now?", done: "Sent for signature" },
    { id: "ds_refresh", label: "Refresh signing status", done: "Status updated" },
    { id: "email", label: "Email it instead", client: true },
  ],
  sections: [
    ["Document", [
      F("title", "Document", "text", { req: true, w: 2 }),
      F("doc_type", "Type", "select", { o: DOC_TYPES }), F("status", "Status", "select", { o: DOC_STATUS }),
      F("owner", "Who's sending it", "select", { o: TEAM_NAMES }), F("deadline", "Needs to go out by", "date"),
      F("needs_signature", "Needs a signature", "select", { o: YESNO }),
      F("docusign_template", "DocuSign template ID (optional)", "text"),
    ]],
    ["Send to", [F("recipients", "Who it goes to", "contacts", { w: 2 })]],
    ["File", [F("files", "The document (PDF)", "files", { w: 2 })]],
    LINKS_SECTION, NOTES_SECTION,
  ],
});
KINDS.templates = finishKind({
  table: "email_templates", act: "template_activity", fk: "template_id", title: "name",
  singular: "email template", label: "Email Templates", sub: "Prewritten emails and document packages", what: "email template",
  stageKey: "purpose", stages: ["Post-sale follow-up", "Intro", "Follow-up", "Proposal", "Onboarding", "Investor update", "Other"], stageLabel: "Used for",
  ownerKey: "owner", ownerLabel: "Whose template", noTeam: true,
  sections: [
    ["Template", [
      F("name", "Template name", "text", { req: true, w: 2 }),
      F("purpose", "Used for", "select", { o: ["Post-sale follow-up", "Intro", "Follow-up", "Proposal", "Onboarding", "Investor update", "Other"] }),
      F("owner", "Whose template", "select", { o: TEAM_NAMES }), F("shared", "Anyone on the team can use it", "select", { o: YESNO }),
    ]],
    ["Email", [
      F("subject", "Subject", "text", { w: 2 }),
      F("body", "Email (no greeting needed — “Hi Susan,” is added for you)", "textarea", { w: 2 }),
    ]],
    ["Document package", [F("files", "Attachments sent with this email", "files", { w: 2 })]],
  ],
});

/* ---------- Calls: Zoom, Questions, booking requests ---------- */
CALL_STATUS.splice(0, 0, "Requested");
KINDS.calls.actions = [
  { id: "zoom", label: "Create Zoom link", done: "Zoom link added" },
  { id: "email", label: "Send follow-up email", client: true },
  { id: "question", label: "Flag a question", client: true },
  ...KINDS.calls.actions,
];
for (const k of ["merchants", "clients", "investors", "backers", "onboarding", "integrations", "active_integrations", "support"]) {
  if (!KINDS[k]) continue;
  KINDS[k].actions = [...(KINDS[k].actions || []), { id: "email", label: "Send email", client: true }, { id: "doc", label: "Add a document to send", client: true }];
}

/* ---------- Deadlines on everything ---------- */
{
  const skip = new Set(["calls", "availability", "directory", "templates"]);
  for (const [k, kind] of Object.entries(KINDS)) {
    if (skip.has(k)) continue;
    if (k === "tasks") { kind.sections = kind.sections.map(s => [s[0], s[1].map(f => (f.k === "due_date" ? { ...f, l: "Deadline" } : f))]); finishKind(kind); continue; }
    if (kind.fields.some(f => f.k === "deadline")) { if (!kind.dueKey && k !== "merchants" && k !== "investors") kind.dueKey = "deadline"; continue; }
    kind.sections = kind.sections.map((s, i) => (i === 0 ? [s[0], [...s[1], F("deadline", "Deadline", "date")]] : s));
    finishKind(kind);
    if (!kind.dueKey && k !== "merchants" && k !== "investors") kind.dueKey = "deadline";
  }
}

/* ---------- Assignments: who assigned it, and the answer back ---------- */
async function recordAssignments(env, kindKey, row, names, me) {
  await ensureV6(env);
  const out = {}, now = new Date().toISOString();
  for (const n of names) {
    const ex = await env.DB.prepare("SELECT id FROM assignments WHERE kind = ? AND record_id = ? AND person = ? AND status IN ('Pending','Accepted')").bind(kindKey, row.id, n).first();
    if (ex) { out[n] = ex.id; continue; }
    const r = await env.DB.prepare("INSERT INTO assignments (kind, record_id, person, assigned_by, assigned_at, status) VALUES (?, ?, ?, ?, ?, 'Pending')")
      .bind(kindKey, row.id, n, me.n, now).run();
    out[n] = r.meta.last_row_id;
  }
  return out;
}
const timeKeyOf = (kindKey) => kindKey === "calls" ? "start_at" : kindKey === "tasks" ? "due_date" : "deadline";
function assignButtons(kindKey, id, assignedBy) {
  const timed = kindKey === "calls";
  return [
    { type: "context", elements: [{ type: "mrkdwn", text: `Assigned by *${mrk(assignedBy)}*. Let them know if you can take it.` }] },
    {
      type: "actions", block_id: "asg", elements: [
        { type: "button", style: "primary", action_id: "asg_accept", value: String(id), text: { type: "plain_text", text: timed ? "✅ I'll be there" : "✅ Accept" } },
        { type: "button", style: "danger", action_id: "asg_decline", value: String(id), text: { type: "plain_text", text: "Can't make it" } },
        { type: "button", action_id: "asg_suggest", value: String(id), text: { type: "plain_text", text: timed ? "Suggest a new time" : "Suggest a new deadline" } },
      ],
    },
  ];
}
const whenOfRec = (kindKey, r) => { const v = r[timeKeyOf(kindKey)]; return v ? fmtWhen(kindKey, v) : ""; };
const fmtWhen = (kindKey, v) => !v ? "" : kindKey === "calls" || /T\d{2}:\d{2}/.test(v) ? slackVal({ t: "datetime" }, v) : slackVal({ t: "date" }, v);
async function respondAssignment(env, origin, a, actor, status, when, note) {
  if (actor !== a.person) throw new Error(`Only ${a.person} can answer this one.`);
  const kind = KINDS[a.kind]; if (!kind) throw new Error("That record type no longer exists.");
  const now = new Date().toISOString();
  await env.DB.prepare("UPDATE assignments SET status = ?, suggested_at = ?, note = ?, responded_at = ? WHERE id = ?")
    .bind(status, when || null, note || null, now, a.id).run();
  const rec = await env.DB.prepare(`SELECT * FROM ${kind.table} WHERE id = ?`).bind(a.record_id).first();
  const title = rec ? rec[kind.title] || "Untitled" : "a deleted record";
  const line = status === "Accepted" ? `${actor} accepted` : status === "Unavailable"
    ? `${actor} can't make it${when ? ` — suggested ${fmtWhen(a.kind, when)}` : ""}${note ? `: ${note}` : ""}`
    : `${actor} suggested ${fmtWhen(a.kind, when)}${note ? `: ${note}` : ""}`;
  if (rec) await env.DB.prepare(`INSERT INTO ${kind.act} (${kind.fk}, "by", at, text) VALUES (?, ?, ?, ?)`).bind(rec.id, actor, now, line).run();
  const out = { status };
  const tellAssigner = a.assigned_by && a.assigned_by !== actor && TEAM_NAMES.includes(a.assigned_by) && env.SLACK_BOT_TOKEN;
  if (tellAssigner) {
    const head = status === "Accepted" ? `✅ ${actor} accepted` : status === "Unavailable" ? `⚠️ ${actor} is unavailable` : `🕑 ${actor} suggested a new ${a.kind === "calls" ? "time" : "deadline"}`;
    const els = [{ type: "button", text: { type: "plain_text", text: "Open in CRM" }, url: `${origin}/#${a.kind}/${a.record_id}` }];
    const extraLine = status === "Accepted" && rec ? [whenOfRec(a.kind, rec) && `*${a.kind === "calls" ? "When" : "Deadline"}:* ${mrk(whenOfRec(a.kind, rec))}`, `_${mrk(KINDS[a.kind].label)}_`].filter(Boolean).join("\n") : "";
    if (when && status !== "Accepted") els.unshift({ type: "button", style: "primary", action_id: "asg_usetime", value: String(a.id), text: { type: "plain_text", text: `Use ${fmtWhen(a.kind, when)}` } });
    try {
      await slackApi(env, "chat.postMessage", {
        channel: await slackUserId(env, a.assigned_by), text: `${head}: ${title}`,
        blocks: [
          { type: "header", text: { type: "plain_text", text: clip(`${head}: ${title}`, 150), emoji: true } },
          { type: "section", text: { type: "mrkdwn", text: clip([extraLine, note && `“${mrk(note)}”`, when && `*Suggested:* ${mrk(fmtWhen(a.kind, when))}`, status !== "Accepted" && rec && rec[timeKeyOf(a.kind)] && `*Currently:* ${mrk(fmtWhen(a.kind, rec[timeKeyOf(a.kind)]))}`].filter(Boolean).join("\n") || `${mrk(KINDS[a.kind].label)}`, 2900) } },
          { type: "actions", elements: els },
        ],
      });
      out.told = a.assigned_by;
    } catch (e) { out.toldError = e.message; }
  }
  if (status === "Accepted" && a.kind === "calls" && rec) {
    out.calendar = await addToCalendar(env, origin, rec, actor, a.id).catch(e => ({ error: e.message }));
    const all = (await env.DB.prepare("SELECT status FROM assignments WHERE kind = 'calls' AND record_id = ? AND person != ?").bind(rec.id, rec.organizer || "").all()).results;
    if (/^(requested|scheduled)$/i.test(rec.status || "") && all.length && all.every(x => x.status === "Accepted")) {
      const set = { status: "Confirmed" };
      if (!rec.zoom_url && zoomReady(env)) { try { set.zoom_url = await createZoom(env, rec); } catch (e) { out.zoomError = e.message; } }
      const cols = Object.keys(set);
      await env.DB.prepare(`UPDATE calls SET ${cols.map(c => c + " = ?").join(", ")}, updated_at = ? WHERE id = ?`).bind(...cols.map(c => set[c]), now, rec.id).run();
      await env.DB.prepare(`INSERT INTO call_activity (call_id, "by", at, text) VALUES (?, ?, ?, ?)`).bind(rec.id, actor, now, `Meeting confirmed${set.zoom_url ? " · Zoom link created" : ""}`).run();
      Object.assign(rec, set);
      await calendarSync(env, origin, rec, null).catch(() => {});
    }
  }
  if (status !== "Accepted" && a.kind === "calls" && rec && /^confirmed$/i.test(rec.status || "")) {
    await env.DB.batch([
      env.DB.prepare("UPDATE calls SET status = 'Scheduled', updated_at = ? WHERE id = ?").bind(now, rec.id),
      env.DB.prepare(`INSERT INTO call_activity (call_id, "by", at, text) VALUES (?, ?, ?, ?)`).bind(rec.id, actor, now, `No longer confirmed — ${actor} can't make it`),
    ]);
  }
  return out;
}
async function useSuggestedTime(env, origin, a, actor) {
  const kind = KINDS[a.kind];
  if (!a.suggested_at) throw new Error("There's no suggested time on this one.");
  if (actor !== a.assigned_by && !isAdmin(actor)) throw new Error(`Only ${a.assigned_by} can change this.`);
  const key = timeKeyOf(a.kind), val = a.kind === "calls" ? a.suggested_at : String(a.suggested_at).slice(0, 10);
  const current = await env.DB.prepare(`SELECT * FROM ${kind.table} WHERE id = ?`).bind(a.record_id).first();
  if (!current) throw new Error("That record no longer exists.");
  const now = new Date().toISOString();
  await env.DB.prepare(`UPDATE ${kind.table} SET ${key} = ?, updated_by = ?, updated_at = ? WHERE id = ?`).bind(val, actor, now, a.record_id).run();
  await env.DB.prepare(`INSERT INTO ${kind.act} (${kind.fk}, "by", at, text) VALUES (?, ?, ?, ?)`).bind(a.record_id, actor, now,
    `${key}: ${fmtWhen(a.kind, current[key]) || "—"} → ${fmtWhen(a.kind, val)}`).run();
  await env.DB.prepare("UPDATE assignments SET status = 'Pending', suggested_at = NULL WHERE kind = ? AND record_id = ? AND id = ?").bind(a.kind, a.record_id, a.id).run();
  const row = await env.DB.prepare(`SELECT * FROM ${kind.table} WHERE id = ?`).bind(a.record_id).first();
  await afterSave(env, { origin }, kind, a.kind, row, current, { n: actor });
  return { row, value: val };
}

/* ---------- Google (Gmail send + Calendar) via domain-wide delegation, Zoom, DocuSign ---------- */
const toB64 = (u8) => { let s = ""; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(s); };
const pemDer = (pem) => Uint8Array.from(atob(String(pem).replace(/\\n/g, "\n").replace(/-----[^-]+-----/g, "").replace(/\s+/g, "")), c => c.charCodeAt(0));
const derLen = (n) => { if (n < 128) return [n]; const b = []; while (n) { b.unshift(n & 255); n >>= 8; } return [0x80 | b.length, ...b]; };
function pkcs1to8(p1) {
  const head = [0x02, 0x01, 0x00, 0x30, 0x0d, 0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01, 0x05, 0x00, 0x04, ...derLen(p1.length)];
  const body = new Uint8Array(head.length + p1.length); body.set(head); body.set(p1, head.length);
  const pre = [0x30, ...derLen(body.length)], out = new Uint8Array(pre.length + body.length); out.set(pre); out.set(body, pre.length);
  return out;
}
async function signJwt(pem, claims) {
  let der = pemDer(pem); if (/BEGIN RSA PRIVATE KEY/.test(pem)) der = pkcs1to8(der);
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const input = b64uStr(JSON.stringify({ alg: "RS256", typ: "JWT" })) + "." + b64uStr(JSON.stringify(claims));
  return input + "." + b64u(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, enc.encode(input)));
}
const googleReady = (env) => !!env.GOOGLE_SERVICE_ACCOUNT;
const gTokens = new Map();
async function googleToken(env, who, scope) {
  const k = who + " " + scope, hit = gTokens.get(k);
  if (hit && hit.exp > Date.now() + 60000) return hit.token;
  let sa; try { sa = JSON.parse(env.GOOGLE_SERVICE_ACCOUNT); } catch { throw new Error("The GOOGLE_SERVICE_ACCOUNT secret isn't valid JSON"); }
  const now = Math.floor(Date.now() / 1000);
  const assertion = await signJwt(sa.private_key, { iss: sa.client_email, sub: who, scope, aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 });
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }) });
  const d = await r.json().catch(() => ({}));
  if (!d.access_token) throw new Error(/unauthorized_client|access_denied/.test(d.error || "") ? `Google hasn't allowed the CRM to act for ${who} yet (domain-wide delegation)` : `Google sign-in failed for ${who}: ${d.error_description || d.error || r.status}`);
  gTokens.set(k, { token: d.access_token, exp: Date.now() + (d.expires_in || 3600) * 1000 });
  return d.access_token;
}
const wallPlus = (wall, mins) => new Date((MINS(wall) + mins) * 60000).toISOString().slice(0, 16);
async function gcal(env, who, method, path, body) {
  const t = await googleToken(env, who, "https://www.googleapis.com/auth/calendar.events");
  const r = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events${path}`, { method, headers: { authorization: `Bearer ${t}`, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  if (method === "DELETE") return r.ok || r.status === 410 || r.status === 404;
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Google Calendar: ${(d.error && d.error.message) || r.status}`);
  return d;
}
const calBody = (origin, row) => ({
  summary: row.title || "ChargeSecured call",
  location: row.zoom_url || undefined,
  description: [row.zoom_url && `Join Zoom: ${row.zoom_url}`, row.agenda && `Agenda:\n${row.agenda}`, `Open in the CRM: ${origin}/#calls/${row.id}`].filter(Boolean).join("\n\n"),
  start: { dateTime: String(row.start_at).slice(0, 16) + ":00", timeZone: TZ },
  end: { dateTime: wallPlus(row.start_at, Number(row.duration) || 30) + ":00", timeZone: TZ },
  reminders: { useDefault: true },
});
async function addToCalendar(env, origin, row, person, asgId) {
  if (!googleReady(env)) return { skipped: "Google Calendar isn't connected yet" };
  if (!row.start_at) return { skipped: "the call has no time yet" };
  const ev = await gcal(env, emailOf(person), "POST", "?sendUpdates=none", calBody(origin, row));
  await env.DB.prepare("UPDATE assignments SET gcal_event_id = ? WHERE id = ?").bind(ev.id, asgId).run();
  return { ok: true };
}
async function calendarSync(env, origin, row, current) {
  if (!googleReady(env)) return;
  const { results } = await env.DB.prepare("SELECT * FROM assignments WHERE kind = 'calls' AND record_id = ? AND gcal_event_id IS NOT NULL").bind(row.id).all();
  for (const a of results) {
    try {
      if (/^canceled$/i.test(row.status || "")) { await gcal(env, emailOf(a.person), "DELETE", `/${encodeURIComponent(a.gcal_event_id)}`); continue; }
      await gcal(env, emailOf(a.person), "PATCH", `/${encodeURIComponent(a.gcal_event_id)}?sendUpdates=none`, calBody(origin, row));
    } catch {}
  }
}
const zoomReady = (env) => !!(env.ZOOM_ACCOUNT_ID && env.ZOOM_CLIENT_ID && env.ZOOM_CLIENT_SECRET);
let zoomTok = null;
async function createZoom(env, row) {
  if (!zoomReady(env)) throw new Error("Zoom isn't connected yet");
  if (!zoomTok || zoomTok.exp < Date.now() + 60000) {
    const r = await fetch(`https://zoom.us/oauth/token?grant_type=account_credentials&account_id=${encodeURIComponent(env.ZOOM_ACCOUNT_ID)}`, {
      method: "POST", headers: { authorization: "Basic " + btoa(`${env.ZOOM_CLIENT_ID}:${env.ZOOM_CLIENT_SECRET}`) } });
    const d = await r.json().catch(() => ({}));
    if (!d.access_token) throw new Error(`Zoom sign-in failed: ${d.reason || d.error || r.status}`);
    zoomTok = { token: d.access_token, exp: Date.now() + (d.expires_in || 3600) * 1000 };
  }
  const body = { topic: row.title || "ChargeSecured call", type: 2, start_time: String(row.start_at || "").slice(0, 16) + ":00", timezone: TZ,
    duration: Number(row.duration) || 30, settings: { join_before_host: true, waiting_room: false } };
  for (const host of [row.organizer && member(row.organizer) && member(row.organizer).email, env.ZOOM_HOST, "me"].filter(Boolean)) {
    const r = await fetch(`https://api.zoom.us/v2/users/${encodeURIComponent(host)}/meetings`, { method: "POST", headers: { authorization: `Bearer ${zoomTok.token}`, "content-type": "application/json" }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    if (r.ok && d.join_url) return d.join_url;
    if (r.status !== 404 && d.code !== 1001) throw new Error(`Zoom: ${d.message || r.status}`);
  }
  throw new Error("Zoom couldn't find a host user");
}
ACTIONS.calls.zoom = { create: async (env, url, kind, current, me, now) => {
  if (current.zoom_url) return json({ error: "This call already has a Zoom link." }, 400);
  let link; try { link = await createZoom(env, current); } catch (e) { return json({ error: e.message }, 400); }
  await env.DB.batch([
    env.DB.prepare("UPDATE calls SET zoom_url = ?, updated_by = ?, updated_at = ? WHERE id = ?").bind(link, me.n, now, current.id),
    env.DB.prepare(`INSERT INTO call_activity (call_id, "by", at, text) VALUES (?, ?, ?, ?)`).bind(current.id, me.n, now, "Zoom link created"),
  ]);
  const row = await env.DB.prepare("SELECT * FROM calls WHERE id = ?").bind(current.id).first();
  await calendarSync(env, url.origin, row, current).catch(() => {});
  return json({ row });
} };
{
  const base = HOOKS.calls;
  HOOKS.calls = async (env, url, kind, row, current, me) => {
    const res = await base(env, url, kind, row, current, me);
    const out = res.out || {};
    try {
      if (!current && row.organizer && TEAM_NAMES.includes(row.organizer)) {
        const ids = await recordAssignments(env, "calls", row, [row.organizer], { n: row.organizer });
        await env.DB.prepare("UPDATE assignments SET status = 'Accepted', responded_at = ? WHERE id = ?").bind(new Date().toISOString(), ids[row.organizer]).run();
        if (googleReady(env) && row.start_at) out.calendar = await addToCalendar(env, url.origin, row, row.organizer, ids[row.organizer]).catch(e => ({ error: e.message }));
      } else if (current) {
        const changed = ["start_at", "duration", "title", "zoom_url", "agenda", "status"].some(k => (row[k] || "") !== (current[k] || ""));
        if (changed) await calendarSync(env, url.origin, row, current);
      }
    } catch (e) { out.calendarError = e.message; }
    return { row: res.row, out };
  };
}

/* ---------- DocuSign ---------- */
let dsReady = (env) => !!(String(env.DOCUSIGN_INTEGRATION_KEY || "").trim() && String(env.DOCUSIGN_USER_ID || "").trim() && String(env.DOCUSIGN_PRIVATE_KEY || "").trim());
const dsHost = (env) => /prod/i.test(env.DOCUSIGN_ENV || "") ? "account.docusign.com" : "account-d.docusign.com";
let dsAuth = null;
async function docusignAuth(env, origin) {
  if (dsAuth && dsAuth.exp > Date.now() + 60000) return dsAuth;
  const host = dsHost(env), now = Math.floor(Date.now() / 1000);
  const assertion = await signJwt(env.DOCUSIGN_PRIVATE_KEY, { iss: env.DOCUSIGN_INTEGRATION_KEY, sub: env.DOCUSIGN_USER_ID, aud: host, iat: now, exp: now + 3600, scope: "signature impersonation" });
  const r = await fetch(`https://${host}/oauth/token`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }) });
  const d = await r.json().catch(() => ({}));
  if (d.error === "consent_required") {
    throw new Error(`DocuSign needs a one-time approval. Open https://${host}/oauth/auth?response_type=code&scope=signature%20impersonation&client_id=${env.DOCUSIGN_INTEGRATION_KEY}&redirect_uri=${encodeURIComponent(origin + "/")} while signed in to DocuSign, click Accept, then try again`);
  }
  if (!d.access_token) throw new Error(`DocuSign sign-in failed: ${d.error_description || d.error || r.status}`);
  const u = await (await fetch(`https://${host}/oauth/userinfo`, { headers: { authorization: `Bearer ${d.access_token}` } })).json();
  const acct = (u.accounts || []).find(a => a.account_id === env.DOCUSIGN_ACCOUNT_ID) || (u.accounts || []).find(a => a.is_default) || (u.accounts || [])[0];
  if (!acct) throw new Error("DocuSign: no account found for this user");
  dsAuth = { token: d.access_token, base: acct.base_uri, account: acct.account_id, exp: Date.now() + (d.expires_in || 3600) * 1000 };
  return dsAuth;
}
const dsToken = async (env) => (await sha("docusign:" + secretOf(env))).slice(0, 32);
const contactsOf = (v) => { try { return (JSON.parse(v || "[]") || []).filter(c => c && c.email); } catch { return []; } };
ACTIONS.documents = {
  docusign: { create: async (env, url, kind, current, me, now) => {
    if (!dsReady(env)) {
      const missing = ["DOCUSIGN_INTEGRATION_KEY", "DOCUSIGN_USER_ID", "DOCUSIGN_PRIVATE_KEY"].filter(k => !String(env[k] || "").trim());
      const near = Object.keys(env).filter(k => /docu|sign/i.test(k) && !["DOCUSIGN_INTEGRATION_KEY", "DOCUSIGN_USER_ID", "DOCUSIGN_PRIVATE_KEY", "DOCUSIGN_ACCOUNT_ID", "DOCUSIGN_ENV", "SLACK_SIGNING_SECRET"].includes(k));
      return json({ error: `DocuSign isn't connected yet. Missing on this Worker: ${missing.join(", ")}.${near.length ? ` Found similar names that don't match exactly: ${near.join(", ")}.` : ""}` }, 400);
    }
    const to = contactsOf(current.recipients);
    if (!to.length) return json({ error: "Add who it goes to (name and email) under “Send to” first." }, 400);
    let auth; try { auth = await docusignAuth(env, url.origin); } catch (e) { return json({ error: e.message }, 400); }
    const notify = { url: `${url.origin}/api/v2/hooks/docusign?t=${await dsToken(env)}`, loggingEnabled: "true", requireAcknowledgment: "true", deliveryMode: "SIM",
      events: ["envelope-sent", "envelope-delivered", "envelope-completed", "envelope-declined", "envelope-voided"],
      eventData: { version: "restv2.1", format: "json", includes: ["recipients"] } };
    const subject = clip(`Please sign: ${current.title}`, 100);
    const tmpl = String(current.docusign_template || "").trim();
    let body;
    if (tmpl) {
      body = { templateId: tmpl, emailSubject: subject, status: "sent", eventNotification: notify,
        templateRoles: [{ email: to[0].email, name: to[0].name || to[0].email, roleName: env.DOCUSIGN_ROLE || "Signer" }] };
    } else {
      const files = parseFiles(current.files);
      if (!files.length) return json({ error: "Upload the document (PDF) under “File”, or add a DocuSign template ID." }, 400);
      const documents = [];
      for (const [i, f] of files.entries()) {
        const data = await readFile(env, f.id);
        if (!data) return json({ error: `${f.name} couldn't be found in storage.` }, 400);
        documents.push({ documentBase64: toB64(data.bytes), name: f.name, fileExtension: (f.name.split(".").pop() || "pdf").toLowerCase(), documentId: String(i + 1) });
      }
      body = { emailSubject: subject, status: "sent", eventNotification: notify, documents,
        recipients: { signers: to.map((c, i) => ({ email: c.email, name: c.name || c.email, recipientId: String(i + 1), routingOrder: "1",
          tabs: { signHereTabs: [{ anchorString: `/sig${i + 1}/`, anchorIgnoreIfNotPresent: "true", anchorUnits: "pixels", anchorXOffset: "0", anchorYOffset: "0" }] } })) } };
    }
    const r = await fetch(`${auth.base}/restapi/v2.1/accounts/${auth.account}/envelopes`, { method: "POST", headers: { authorization: `Bearer ${auth.token}`, "content-type": "application/json" }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || !d.envelopeId) return json({ error: `DocuSign: ${d.message || d.errorCode || r.status}` }, 400);
    await env.DB.batch([
      env.DB.prepare("UPDATE documents SET envelope_id = ?, status = 'Sent for signature', sent_at = ?, updated_by = ?, updated_at = ? WHERE id = ?").bind(d.envelopeId, now, me.n, now, current.id),
      env.DB.prepare(`INSERT INTO document_activity (document_id, "by", at, text) VALUES (?, ?, ?, ?)`).bind(current.id, me.n, now, `Sent for signature through DocuSign to ${to.map(c => c.name || c.email).join(", ")}`),
    ]);
    return json({ row: await env.DB.prepare("SELECT * FROM documents WHERE id = ?").bind(current.id).first() });
  } },
  ds_refresh: { create: async (env, url, kind, current, me, now) => {
    if (!current.envelope_id) return json({ error: "This document hasn't been sent through DocuSign yet." }, 400);
    if (!dsReady(env)) return json({ error: "DocuSign isn't connected yet." }, 400);
    let auth; try { auth = await docusignAuth(env, url.origin); } catch (e) { return json({ error: e.message }, 400); }
    const d = await (await fetch(`${auth.base}/restapi/v2.1/accounts/${auth.account}/envelopes/${current.envelope_id}`, { headers: { authorization: `Bearer ${auth.token}` } })).json().catch(() => ({}));
    await applyEnvelopeStatus(env, url.origin, current.envelope_id, d.status, me.n);
    return json({ row: await env.DB.prepare("SELECT * FROM documents WHERE id = ?").bind(current.id).first() });
  } },
};
const DS_STATUS = { sent: "Sent for signature", delivered: "Viewed", completed: "Signed", declined: "Declined", voided: "Voided" };
async function applyEnvelopeStatus(env, origin, envelopeId, dsStatus, by) {
  const status = DS_STATUS[String(dsStatus || "").replace(/^envelope-/, "")];
  if (!status) return;
  const { results } = await env.DB.prepare("SELECT * FROM documents WHERE envelope_id = ?").bind(envelopeId).all();
  const now = new Date().toISOString();
  for (const doc of results) {
    if (doc.status === status) continue;
    await env.DB.batch([
      env.DB.prepare(`UPDATE documents SET status = ?, ${status === "Signed" ? "signed_at = ?," : ""} updated_by = ?, updated_at = ? WHERE id = ?`)
        .bind(...(status === "Signed" ? [status, now, by, now, doc.id] : [status, by, now, doc.id])),
      env.DB.prepare(`INSERT INTO document_activity (document_id, "by", at, text) VALUES (?, ?, ?, ?)`).bind(doc.id, by, now, `DocuSign: ${status.toLowerCase()}`),
    ]);
    if ((status === "Signed" || status === "Declined") && env.SLACK_BOT_TOKEN) {
      const who = contactsOf(doc.recipients).map(c => c.name || c.email).join(", ");
      const text = status === "Signed" ? `✍️ *Signed: ${mrk(doc.title)}*${who ? ` by ${mrk(who)}` : ""}` : `⚠️ *Declined: ${mrk(doc.title)}*${who ? ` by ${mrk(who)}` : ""}`;
      if (doc.owner && TEAM_NAMES.includes(doc.owner)) { try { await slackApi(env, "chat.postMessage", { channel: await slackUserId(env, doc.owner), text: text.replace(/\*/g, ""), blocks: [{ type: "section", text: { type: "mrkdwn", text } }, { type: "actions", elements: [{ type: "button", text: { type: "plain_text", text: "Open in CRM" }, url: `${origin}/#documents/${doc.id}` }] }] }); } catch {} }
      if (status === "Signed") await postUpdate(env, { origin }, text, "documents", doc.id).catch(() => {});
    }
    if (status === "Signed") {
      try { const files = await signedCopyFromDocuSign(env, origin, doc); await fileSignedAgreement(env, origin, { ...doc, status }, "DocuSign", files); } catch {}
    }
  }
}
async function docusignEvents(req, env, url) {
  if (url.searchParams.get("t") !== await dsToken(env)) return new Response("forbidden", { status: 403 });
  const body = await req.json().catch(() => ({}));
  const id = (body.data && body.data.envelopeId) || body.envelopeId;
  if (id) await applyEnvelopeStatus(env, url.origin, id, body.event || (body.data && body.data.envelopeSummary && body.data.envelopeSummary.status), "DocuSign");
  return new Response("ok");
}

/* ---------- Files: R2 if bound, otherwise in the database ---------- */
const MAX_FILE = 15 * 1024 * 1024, CHUNK = 700 * 1024;
const parseFiles = (v) => { try { return (JSON.parse(v || "[]") || []).filter(f => f && f.id); } catch { return []; } };
async function saveFile(env, name, type, bytes, me) {
  await ensureV6(env);
  if (bytes.length > MAX_FILE) throw new Error("Files can be up to 15 MB.");
  const now = new Date().toISOString();
  if (env.FILES) {
    const key = `crm/${crypto.randomUUID()}/${name.replace(/[^\w.\- ]+/g, "_")}`;
    await env.FILES.put(key, bytes, { httpMetadata: { contentType: type } });
    const r = await env.DB.prepare("INSERT INTO files (name, type, size, storage, r2_key, uploaded_by, created_at) VALUES (?, ?, ?, 'r2', ?, ?, ?)").bind(name, type, bytes.length, key, me.n, now).run();
    return r.meta.last_row_id;
  }
  const r = await env.DB.prepare("INSERT INTO files (name, type, size, storage, uploaded_by, created_at) VALUES (?, ?, ?, 'd1', ?, ?)").bind(name, type, bytes.length, me.n, now).run();
  const id = r.meta.last_row_id, stmts = [];
  for (let i = 0, seq = 0; i < bytes.length; i += CHUNK, seq++) stmts.push(env.DB.prepare("INSERT INTO file_chunks (file_id, seq, data) VALUES (?, ?, ?)").bind(id, seq, toB64(bytes.subarray(i, i + CHUNK))));
  for (let i = 0; i < stmts.length; i += 20) await env.DB.batch(stmts.slice(i, i + 20));
  return id;
}
async function readFile(env, id) {
  const f = await env.DB.prepare("SELECT * FROM files WHERE id = ?").bind(id).first();
  if (!f) return null;
  if (f.storage === "r2") {
    if (!env.FILES) return null;
    const o = await env.FILES.get(f.r2_key); if (!o) return null;
    return { name: f.name, type: f.type, bytes: new Uint8Array(await o.arrayBuffer()) };
  }
  const { results } = await env.DB.prepare("SELECT data FROM file_chunks WHERE file_id = ? ORDER BY seq").bind(id).all();
  const parts = results.map(r => Uint8Array.from(atob(r.data), c => c.charCodeAt(0)));
  const out = new Uint8Array(parts.reduce((a, p) => a + p.length, 0)); let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return { name: f.name, type: f.type, bytes: out };
}

/* ---------- Email from the case lead's own Gmail ---------- */
const mimeWord = (s) => /^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${toB64(enc.encode(s))}?=`;
const addr = (name, email) => name ? `"${mimeWord(String(name).replace(/["\\]/g, ""))}" <${email}>` : `<${email}>`;
const wrap76 = (s) => s.replace(/.{1,76}/g, "$&\r\n");
async function sendEmail(env, me, body) {
  let from = member(body.from);
  if (!from) throw new Error("Pick who the email comes from.");
  from = { ...from, email: from.email || emailOf(from.name) };
  const to = (body.to || []).filter(t => t && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(t.email || "").trim())).map(t => ({ name: String(t.name || "").trim(), email: String(t.email).trim() }));
  if (!to.length) throw new Error("Add at least one recipient with an email address.");
  if (!googleReady(env)) { const e = new Error("Google isn't connected yet, so the CRM can't send from Gmail."); e.fallback = true; throw e; }
  const boundary = "cs_" + crypto.randomUUID().replace(/-/g, "");
  const parts = [
    `From: ${addr(from.full_name || from.name, from.email)}`, `To: ${to.map(t => addr(t.name, t.email)).join(", ")}`,
    ...(body.cc_me ? [`Cc: ${addr(me.n, emailOf(me.n))}`] : []),
    `Subject: ${mimeWord(String(body.subject || "").slice(0, 300))}`, "MIME-Version: 1.0", `Content-Type: multipart/mixed; boundary="${boundary}"`, "",
    `--${boundary}`, 'Content-Type: text/plain; charset="UTF-8"', "Content-Transfer-Encoding: base64", "", wrap76(toB64(enc.encode(String(body.body || "")))),
  ];
  let total = 0;
  for (const id of (body.files || []).slice(0, 10)) {
    const f = await readFile(env, id); if (!f) continue;
    total += f.bytes.length; if (total > 20 * 1024 * 1024) throw new Error("Attachments can add up to 20 MB.");
    parts.push(`--${boundary}`, `Content-Type: ${f.type || "application/octet-stream"}; name="${mimeWord(f.name)}"`, `Content-Disposition: attachment; filename="${mimeWord(f.name)}"`, "Content-Transfer-Encoding: base64", "", wrap76(toB64(f.bytes)));
  }
  parts.push(`--${boundary}--`, "");
  const token = await googleToken(env, from.email, "https://www.googleapis.com/auth/gmail.send");
  const r = await fetch("https://gmail.googleapis.com/upload/gmail/v1/users/me/messages/send?uploadType=media", { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "message/rfc822" }, body: parts.join("\r\n") });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Gmail: ${(d.error && d.error.message) || r.status}`);
  return { to, from };
}

/* ---------- Slack buttons ---------- */
async function verifySlack(env, req, raw) {
  if (!env.SLACK_SIGNING_SECRET) return false;
  const ts = req.headers.get("x-slack-request-timestamp") || "", sig = req.headers.get("x-slack-signature") || "";
  if (Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false;
  const key = await crypto.subtle.importKey("raw", enc.encode(env.SLACK_SIGNING_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(`v0:${ts}:${raw}`)));
  return safeEq("v0=" + [...mac].map(b => b.toString(16).padStart(2, "0")).join(""), sig);
}
async function nameForSlackUser(env, uid) {
  for (const n of TEAM_NAMES) { if (n === "AI Agent") continue; try { if (await slackUserId(env, n) === uid) return n; } catch {} }
  return null;
}
function etToUnix(wall) {
  const guess = MINS(wall) * 60;
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(guess * 1000)).map(x => [x.type, x.value]));
  const shown = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute) / 1000;
  return guess + (guess - shown);
}
function unixToEt(sec) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(sec * 1000)).map(x => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${String(+p.hour % 24).padStart(2, "0")}:${p.minute}`;
}
async function slackInteract(req, env, url) {
  const raw = await req.text();
  if (!(await verifySlack(env, req, raw))) return new Response("invalid signature", { status: 401 });
  await loadTeam(env);
  const payload = JSON.parse(new URLSearchParams(raw).get("payload") || "{}");
  const origin = String(env.CRM_URL || url.origin).replace(/\/$/, "");
  const who = await nameForSlackUser(env, payload.user && payload.user.id);
  const say = (response_url, text) => response_url && fetch(response_url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ response_type: "ephemeral", replace_original: false, text }) }).catch(() => {});
  if (payload.type === "block_actions") {
    const act = (payload.actions || [])[0] || {};
    if (/^exp_/.test(act.action_id || "")) { await exportSlackAction(env, origin, payload, who, act); return new Response(""); }
    const a = await env.DB.prepare("SELECT * FROM assignments WHERE id = ?").bind(Number(act.value)).first();
    if (!a || !who) { await say(payload.response_url, "I couldn't match that to the CRM. Open it in the CRM instead."); return new Response(""); }
    try {
      if (act.action_id === "asg_accept") {
        await respondAssignment(env, origin, a, who, "Accepted");
        const blocks = (payload.message && payload.message.blocks || []).filter(b => b.block_id !== "asg" && b.type !== "context");
        blocks.push({ type: "context", elements: [{ type: "mrkdwn", text: `✅ *You accepted.*${a.kind === "calls" && googleReady(env) ? " It's on your Google Calendar." : ""}` }] });
        await fetch(payload.response_url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ replace_original: true, text: "Accepted", blocks }) });
      } else if (act.action_id === "asg_decline" || act.action_id === "asg_suggest") {
        const timed = a.kind === "calls", suggest = act.action_id === "asg_suggest";
        const kind = KINDS[a.kind], rec = await env.DB.prepare(`SELECT * FROM ${kind.table} WHERE id = ?`).bind(a.record_id).first();
        const cur = rec && rec[timeKeyOf(a.kind)];
        const picker = timed
          ? { type: "datetimepicker", action_id: "when", ...(cur ? { initial_date_time: etToUnix(cur) } : {}) }
          : { type: "datepicker", action_id: "when", ...(cur ? { initial_date: String(cur).slice(0, 10) } : {}) };
        await slackApi(env, "views.open", { trigger_id: payload.trigger_id, view: {
          type: "modal", callback_id: "asg_modal", private_metadata: JSON.stringify({ id: a.id, mode: suggest ? "suggest" : "decline", ru: payload.response_url }),
          title: { type: "plain_text", text: suggest ? (timed ? "Suggest a new time" : "New deadline") : "Can't make it" },
          submit: { type: "plain_text", text: "Send" }, close: { type: "plain_text", text: "Cancel" },
          blocks: [
            { type: "section", text: { type: "mrkdwn", text: `*${mrk(rec ? rec[kind.title] || "Untitled" : "This item")}*\n${a.assigned_by ? `${mrk(a.assigned_by)} will get your answer on Slack.` : ""}` } },
            { type: "input", block_id: "when", optional: !suggest, label: { type: "plain_text", text: timed ? "A time that works for you" : "A deadline that works" }, element: picker },
            { type: "input", block_id: "note", optional: true, label: { type: "plain_text", text: "Note" }, element: { type: "plain_text_input", action_id: "note", multiline: true } },
          ],
        } });
      } else if (act.action_id === "asg_usetime") {
        const r = await useSuggestedTime(env, origin, a, who);
        await say(payload.response_url, `Done — changed to ${fmtWhen(a.kind, r.value)}. Everyone on it has been told.`);
      }
    } catch (e) { await say(payload.response_url, e.message); }
    return new Response("");
  }
  if (payload.type === "view_submission" && payload.view && payload.view.callback_id === "asg_modal") {
    const meta = JSON.parse(payload.view.private_metadata || "{}"), v = payload.view.state.values;
    const w = v.when && v.when.when;
    const when = w ? (w.selected_date_time ? unixToEt(w.selected_date_time) : w.selected_date || null) : null;
    const note = v.note && v.note.note && v.note.note.value || "";
    const a = await env.DB.prepare("SELECT * FROM assignments WHERE id = ?").bind(Number(meta.id)).first();
    if (!a || !who) return json({ response_action: "errors", errors: { note: "I couldn't match that to the CRM." } });
    try {
      await respondAssignment(env, origin, a, who, meta.mode === "suggest" ? "Suggested" : "Unavailable", when, note);
      await say(meta.ru, `Got it — ${a.assigned_by || "the organizer"} has been told${when ? ` and offered ${fmtWhen(a.kind, when)}` : ""}.`);
    } catch (e) { return json({ response_action: "errors", errors: { note: e.message } }); }
    return new Response("");
  }
  return new Response("");
}

/* ---------- App routes (signed in) ---------- */
async function v6Routes(req, env, url, me) {
  const p = url.pathname.split("/").filter(Boolean).slice(3); // after /api/v2/x/
  await ensureV6(env);
  try {
    if (p[0] === "export") return exportRoutes(req, env, url, me, p);
    if (p[0] === "docusign-check") { if (!isOwnerMe(me) && !isApprover(me)) return json({ error: "Only Harrison or Jared can run this check." }, 403); return json(await docusignCheck(env, url.origin)); }
    if (p[0] === "status") return json({ slack: !!env.SLACK_BOT_TOKEN, buttons: !!env.SLACK_SIGNING_SECRET, google: googleReady(env), zoom: zoomReady(env), docusign: dsReady(env), files: env.FILES ? "r2" : "database", admin: isAdmin(me.n) });
    if (p[0] === "ping" && req.method === "POST") {
      const now = Math.floor(Date.now() / 1000);
      await env.DB.prepare(`INSERT INTO usage (person, day, seconds, last_at) VALUES (?, ?, 60, ?)
        ON CONFLICT(person, day) DO UPDATE SET seconds = seconds + CASE WHEN ? - last_at >= 50 THEN 60 ELSE 0 END,
        last_at = CASE WHEN ? - last_at >= 50 THEN ? ELSE last_at END`).bind(me.n, todayET(), now, now, now, now).run();
      return json({ ok: true });
    }
    if (p[0] === "report") {
      if (!isAdmin(me.n)) return json({ error: "Only directory admins can see the team report." }, 403);
      if (req.method === "POST") {
        if (!env.SLACK_BOT_TOKEN) return json({ error: SLACK_NOT_CONNECTED }, 400);
        const b = await req.json().catch(() => ({}));
        const r = await sendWeeklyReport(env, url.origin, Number(b.week) || 0, me.n);
        return json({ ok: true, sentTo: r.sent, failed: r.failed });
      }
      return json(await teamReport(env, Number(url.searchParams.get("week")) || 0));
    }
    if (p[0] === "assign" && req.method === "GET") {
      const { results } = await env.DB.prepare("SELECT * FROM assignments WHERE assigned_at > ? ORDER BY id DESC LIMIT 800").bind(new Date(Date.now() - 120 * 864e5).toISOString()).all();
      return json({ items: results });
    }
    if (p[0] === "assign" && req.method === "POST") {
      const b = await req.json();
      const a = await env.DB.prepare("SELECT * FROM assignments WHERE id = ?").bind(Number(b.id)).first();
      if (!a) return json({ error: "That assignment no longer exists." }, 404);
      if (b.action === "use_time") { const r = await useSuggestedTime(env, url.origin, a, me.n); return json({ ok: true, row: r.row }); }
      const status = { accept: "Accepted", unavailable: "Unavailable", suggest: "Suggested" }[b.status];
      if (!status) return json({ error: "Pick accept, unavailable or suggest." }, 400);
      if (status === "Suggested" && !b.when) return json({ error: "Pick the new time first." }, 400);
      const out = await respondAssignment(env, url.origin, a, me.n, status, b.when || null, String(b.note || "").slice(0, 1000));
      return json({ ok: true, ...out });
    }
    if (p[0] === "files" && req.method === "POST") {
      const name = decodeURIComponent(req.headers.get("x-file-name") || "file").slice(0, 200);
      const bytes = new Uint8Array(await req.arrayBuffer());
      const id = await saveFile(env, name, req.headers.get("content-type") || "application/octet-stream", bytes, me);
      return json({ id, name, size: bytes.length, type: req.headers.get("content-type") || "" });
    }
    if (p[0] === "password" && req.method === "POST") { await ensureTeamAccess(env); return changePassword(env, me, await req.json().catch(() => ({}))); }
    if (p[0] === "team") return teamRoutes(req, env, me, p);
    if (p[0] === "files" && p[1] && req.method === "GET") {
      const denied = await fileAccess(env, me, Number(p[1]));
      if (denied) return json({ error: denied }, 403);
      const f = await readFile(env, Number(p[1]));
      if (!f) return json({ error: "File not found." }, 404);
      return new Response(f.bytes, { headers: { "content-type": f.type || "application/octet-stream", "content-disposition": `${url.searchParams.get("dl") ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(f.name)}`, "cache-control": "private, max-age=300" } });
    }
    if (p[0] === "email" && req.method === "POST") {
      const b = await req.json();
      const kind = KINDS[b.kind];
      const rec = kind && b.id ? await env.DB.prepare(`SELECT * FROM ${kind.table} WHERE id = ?`).bind(Number(b.id)).first() : null;
      let sent;
      try { sent = await sendEmail(env, me, b); } catch (e) { return json({ error: e.message, fallback: !!e.fallback }, 400); }
      const now = new Date().toISOString();
      if (rec) {
        const line = `Emailed ${sent.to.map(t => t.name || t.email).join(", ")} from ${sent.from.name}: “${String(b.subject || "").slice(0, 120)}”${(b.files || []).length ? ` with ${(b.files || []).length} attachment${b.files.length > 1 ? "s" : ""}` : ""}`;
        await env.DB.prepare(`INSERT INTO ${kind.act} (${kind.fk}, "by", at, text) VALUES (?, ?, ?, ?)`).bind(rec.id, me.n, now, line).run();
        if (b.kind === "documents" && /^to send$/i.test(rec.status || "")) await env.DB.prepare("UPDATE documents SET status = 'Emailed', sent_at = ?, updated_by = ?, updated_at = ? WHERE id = ?").bind(now, me.n, now, rec.id).run();
        if (b.kind === "calls" && /^yes$/i.test(String(b.mark_materials || ""))) await env.DB.prepare("UPDATE calls SET materials_sent = 'Yes', updated_by = ?, updated_at = ? WHERE id = ?").bind(me.n, now, rec.id).run();
      }
      return json({ ok: true, to: sent.to.length, from: sent.from.name });
    }
  } catch (e) { return json({ error: e.message || String(e) }, 500); }
  return json({ error: "Not found" }, 404);
}

/* ---------- iPhone app: manifest + icons ---------- */
const ICONS = { "icon-180.png": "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", "icon-192.png": "iVBORw0KGgoAAAANSUhEUgAAAMAAAADACAIAAADdvvtQAAAme0lEQVR42u19Z3cbV5pm3Vu5kHMGMykq2ZZzbnvc7p60s/th/+N+2Nlzps/2tme6222329lyksRMgiAIgMipCoVKt/bDBUpFkJYoWXaT9H2ODw8tAiBY9eB5431fEMjcoAgIHheQXAICQiACQiACQiACQiACAkIgAkIgAkIgAkIgAgJCIAJCIAJCIAJCIAICQiACQiACQiACQiACAkIgAkIgAkIgAkIgAkIgAgJCIAJCIAJCIAJCIAICQiACQiACQiACQiACAkIgAkIgAkIgAkIgAgJCIAJCIAJCIAJCIAJCIAICQiACQiCCiweGXIKTAGNQAADbtm2bQgiRy0II9CDGOF/tCaa1GkL8U+crASHQlOqMv0FomiIQQvxTigKEPb90AoEJFzBOlRxRFLweiYa0YRqyPNR0/aSNc57+S9akX7QCTZHAEZtwKDA3k8tmUoLAd3v9/eJhsVQeDtUpucJPPylXhECXMdqE0JEK534734ii4Pd6JUnkec7v887kMldWFudmsgLP15utja3d7Z1CvdkeDoeKovZl2SET9rJPVTVCoMvn3wDbtqdUBwAQ8PvyufTSwmw6lQwF/cGAP51MzM5kk4kYhLDZas/mszevXWm2Ou1O96je2N0rrm/tyrIyZdEwNQEAEALbBr+QwI257LwBAFAQQACAaVkOaRiaphmaY1mfzzs/m3/mqavPPXMzlYx7PZIg8F6Px+/38hxHURTPc36fb342P1RVZai22p2Nzd1wKLixvTsYKJqu65puWhamC4SQhhBCaCGLoqBDqUusSb8IBbIpfCMpAIAkiQG/LxwKej2SJInxaOTKysJzz9y4eX1VEsWJvbt/y1mGCQUDoWDAtm2bsi3LWpyficci336/dlCu9HoDWVG6vX6z1cF2zaZsC1luupzqaRECnd9cjpMAtCw0dc8kSVxZnL9xbWV1ZTEcDvIc5/FIiVgkk076fd6zhGwsw+SzGZZhZvPZVrsz0nRlOCzsl7765s699a12pztluGgaQgAxsRA6PcNECHTO9MamKMp2fGcIAUMzLMd6PdL8bP6l559+7eXnn7qx6vV6xo8BkKah+77ato2QbVM2RVGAAtitcXMik04mk3H8FGShQrEUi4Y9HvHu2lan27NMy7IsC43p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", "icon-512.png": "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" };
const MANIFEST = JSON.stringify({
  name: "ChargeSecured CRM", short_name: "ChargeSecured", start_url: "/", scope: "/", display: "standalone",
  background_color: "#0F1B2D", theme_color: "#0F1B2D",
  icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any maskable" }],
});
function appFile(path) {
  if (path === "/manifest.webmanifest") return new Response(MANIFEST, { headers: { "content-type": "application/manifest+json", "cache-control": "public, max-age=3600" } });
  const name = path === "/apple-touch-icon.png" || path === "/apple-touch-icon-precomposed.png" ? "icon-180.png" : path.slice(1);
  if (ICONS[name]) return new Response(Uint8Array.from(atob(ICONS[name]), c => c.charCodeAt(0)), { headers: { "content-type": "image/png", "cache-control": "public, max-age=86400" } });
  return null;
}

/* ---------- Team activity: time on the CRM, leads added and closed, calls ---------- */
const reportTo = (env) => String(env.SLACK_REPORT_TO || "Harrison,Cortland").split(",").map(s => s.trim()).filter(Boolean);
const dur = (s) => { const m = Math.round((s || 0) / 60); return m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`; };
async function teamReport(env, week) {
  await ensureV6(env);
  const base = ymdTZ(new Date(Date.now() + week * 7 * 864e5));
  const P = periodRange("week", base);
  const inP = (v) => { const k = dayKeyS(v); return !!k && k >= P.a && k <= P.b; };
  const q = async (sql, ...b) => (await env.DB.prepare(sql).bind(...b).all()).results;
  const [usage, merch, calls, moves] = await Promise.all([
    q("SELECT person, SUM(seconds) AS s, COUNT(*) AS days FROM usage WHERE day BETWEEN ? AND ? GROUP BY person", P.a, P.b),
    q("SELECT id, merchant, added_by, entered_by, rep, account_manager, lifecycle, created_at, activated_at FROM merchants"),
    q("SELECT id, title, organizer, team, status, start_at FROM calls WHERE start_at >= ? AND start_at < ?", P.a, P.b + "T99"),
    q(`SELECT merchant_id, "by" AS by FROM activity WHERE text = 'Moved to Active Clients' AND at >= ?`, P.a),
  ]);
  const people = TEAM.filter(t => t.name !== "AI Agent").map(t => t.name);
  const row = (n) => ({ name: n, seconds: 0, days: 0, added: 0, closed: 0, closedNames: [], calls: [] });
  const by = Object.fromEntries(people.map(n => [n, row(n)]));
  const get = (n) => by[n] || (by[n] = row(n));
  for (const u of usage) { const r = get(u.person); r.seconds = u.s || 0; r.days = u.days || 0; }
  let aiAdded = 0;
  const movedBy = Object.fromEntries(moves.map(m => [m.merchant_id, m.by]));
  for (const m of merch) {
    if (inP(m.created_at)) { const who = m.added_by || m.entered_by; if (who === "AI Agent") aiAdded++; else if (who) get(who).added++; }
    if (m.lifecycle === "active" && inP(m.activated_at)) {
      const who = (m.rep && m.rep !== "AI Agent" && m.rep) || movedBy[m.id] || m.account_manager;
      if (who) { get(who).closed++; get(who).closedNames.push(m.merchant); }
    }
  }
  for (const c of calls) {
    if (/^(canceled|rescheduled)$/i.test(c.status || "")) continue;
    for (const n of new Set([c.organizer, ...parseTeam(c.team)].filter(Boolean))) if (n !== "AI Agent") get(n).calls.push({ id: c.id, title: c.title, start_at: c.start_at, status: c.status });
  }
  const rows = Object.values(by).sort((a, b) => b.seconds - a.seconds || b.added - a.added || a.name.localeCompare(b.name));
  const shipped = await shippedIn(env, P.a, P.b).catch(() => null);
  return { range: P, week, rows, aiAdded, shipped };
}
function reportMessage(rep, origin, by) {
  const day = (s) => new Date(String(s).slice(0, 10) + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" });
  const lines = rep.rows.map(r => {
    const facts = [`${dur(r.seconds)} on the CRM${r.days ? ` (${r.days} day${r.days === 1 ? "" : "s"})` : ""}`, `${r.added} lead${r.added === 1 ? "" : "s"} added`,
      `${r.closed} closed${r.closedNames.length ? ` (${r.closedNames.slice(0, 3).map(mrk).join(", ")}${r.closedNames.length > 3 ? "…" : ""})` : ""}`,
      `${r.calls.length} call${r.calls.length === 1 ? "" : "s"}`];
    const callList = r.calls.slice(0, 6).map(c => `${day(c.start_at)} <${origin}/#calls/${c.id}|${mrk(String(c.title || "Call").replace(/[|<>]/g, " "))}>`).join(", ");
    return `*${mrk(fullName(r.name))}* — ${facts.join(" · ")}${callList ? `\n      ${callList}${r.calls.length > 6 ? ` +${r.calls.length - 6} more` : ""}` : ""}`;
  });
  const chunks = []; let cur = "";
  for (const l of lines) { if ((cur + "\n" + l).length > 2800) { chunks.push(cur); cur = l; } else cur = cur ? cur + "\n" + l : l; }
  if (cur) chunks.push(cur);
  const tot = rep.rows.reduce((a, r) => ({ s: a.s + r.seconds, add: a.add + r.added, cl: a.cl + r.closed }), { s: 0, add: 0, cl: 0 });
  return {
    text: `Team activity: ${rep.range.label}`,
    blocks: [
      { type: "header", text: { type: "plain_text", text: clip(`📈 Team activity · ${rep.range.label}`, 150), emoji: true } },
      { type: "context", elements: [{ type: "mrkdwn", text: mrk(`${dur(tot.s)} on the CRM in total · ${tot.add} lead${tot.add === 1 ? "" : "s"} added by the team${rep.aiAdded ? ` + ${rep.aiAdded} by the AI Agent` : ""} · ${tot.cl} closed`) }] },
      ...chunks.slice(0, 40).map(t => ({ type: "section", text: { type: "mrkdwn", text: t } })),
      ...(rep.shipped && (rep.shipped.bugs.length + rep.shipped.feats.length + rep.shipped.dev.length + rep.shipped.prods.length) ? [{ type: "section", text: { type: "mrkdwn", text: clip(`*What shipped*\n${[
        rep.shipped.prods.length && `🚀 Launched: ${rep.shipped.prods.map(x => mrk(x.title)).join(", ")}`,
        rep.shipped.feats.length && `✨ Features shipped: ${rep.shipped.feats.map(x => mrk(x.title)).join(", ")}`,
        rep.shipped.bugs.length && `🛠️ ${rep.shipped.bugs.length} bug${rep.shipped.bugs.length === 1 ? "" : "s"} fixed`,
        rep.shipped.dev.length && `✅ ${rep.shipped.dev.length} dev task${rep.shipped.dev.length === 1 ? "" : "s"} done (${rep.shipped.points} points)`,
      ].filter(Boolean).join("\n")}`, 2900) } }] : []),
      { type: "context", elements: [{ type: "mrkdwn", text: mrk(`Time counts only while someone is actively using the CRM.${by ? ` Sent by ${by}.` : ""}`) }] },
      { type: "actions", elements: [{ type: "button", style: "primary", text: { type: "plain_text", text: "Open the team report" }, url: `${origin}/#report` }] },
    ],
  };
}
const fullName = (n) => (member(n) && member(n).full_name) || n;
async function sendWeeklyReport(env, origin, week, by) {
  const msg = reportMessage(await teamReport(env, week), origin, by);
  return dmTeam(env, reportTo(env).filter(n => TEAM_NAMES.includes(n)), msg);
}
async function weeklyReportOnce(env, origin) {
  await ensureV6(env);
  const lastWeek = periodRange("week", ymdTZ(new Date(Date.now() - 7 * 864e5)));
  const key = `weekly-report:${lastWeek.a}`;
  const done = await env.DB.prepare("SELECT 1 FROM crm_meta WHERE key = ?").bind(key).first();
  if (done) return;
  await env.DB.prepare("INSERT OR IGNORE INTO crm_meta (key, value, at) VALUES (?, 'sent', ?)").bind(key, new Date().toISOString()).run();
  await sendWeeklyReport(env, origin, -1, null);
}
/* ============================================================================
 * V7 — Products (what we can offer and at what stage), Dev Board (engineering tasks for Ven's team),
 * Updates (what's been fixed, built and launched), and addressable fees on merchants and clients.
 * ========================================================================== */

/* ---------- Addressable fees ---------- */
{
  const fees = [
    F("fee_rate", "Our fee (% of card volume)", "number"),
    F("addressable_fees", "Addressable fees ($ / year — leave blank to estimate)", "money"),
  ];
  for (const k of ["merchants", "clients"]) {
    const kd = KINDS[k];
    kd.sections = kd.sections.map(s => (s[0] === "Economics"
      ? [s[0], [...s[1].filter(f => !["fee_rate", "addressable_fees", "fees_collected"].includes(f.k)), ...fees, ...(k === "clients" ? [F("fees_collected", "Fees collected to date ($)", "money")] : [])]]
      : s));
    finishKind(kd);
  }
}

/* ---------- Products: what we can offer ---------- */
const PRODUCT_STAGES = ["Idea", "Planned", "In development", "Beta", "Live", "Sunset"];
KINDS.products = finishKind({
  table: "products", act: "product_activity", fk: "product_id", title: "name",
  singular: "product", label: "Products", sub: "What we can offer today, and what's coming", what: "product",
  slackHeader: "You're on this product", stageKey: "stage", stages: PRODUCT_STAGES, stageLabel: "Stage",
  ownerKey: "owner", ownerLabel: "Product owner", dueKey: "target_date", notify: ["team", "owner"], extraCols: ["launched_at"],
  actions: [{ id: "devtask", label: "Create dev task", client: true }],
  sections: [
    ["Product", [
      F("name", "Product or capability", "text", { req: true, w: 2 }),
      F("stage", "Stage", "select", { o: PRODUCT_STAGES }),
      F("can_offer", "Can sales offer it now?", "select", { o: ["Yes", "With approval", "No"] }),
      F("category", "Category", "select", { o: ["Chargeback prevention", "Dispute management", "Alerts", "Analytics & reporting", "Integrations", "Payments", "Other"] }),
      F("owner", "Product owner", "select", { o: TEAM_NAMES }),
      F("summary", "What it does (how we'd describe it to a client)", "textarea", { w: 2 }),
      F("for_who", "Who it's for", "text", { w: 2 }),
    ]],
    ["Offer", [
      F("pricing", "Pricing", "textarea", { w: 2 }),
      F("limitations", "Limits and caveats sales should know", "textarea", { w: 2 }),
      F("clients_using", "Clients using it", "requests", { w: 2 }),
      F("files", "One-pager, deck or demo video", "files", { w: 2 }),
    ]],
    ["Timeline", [
      F("target_date", "Target launch", "date"), F("launch_date", "Launched", "date"),
      { ...TEAM_FIELD, l: "Team building it" },
    ]],
    LINKS_SECTION, NOTES_SECTION,
  ],
});

/* ---------- Dev Board: engineering tasks ---------- */
const DEV_STAGES = ["Backlog", "To do", "In progress", "In review", "QA", "Blocked", "Done"];
KINDS.devtasks = finishKind({
  table: "dev_tasks", act: "dev_task_activity", fk: "dev_task_id", title: "title",
  singular: "dev task", label: "Dev Board", sub: "Engineering work: sprints, reviews and releases", what: "dev task",
  slackHeader: "Dev task for you", stageKey: "status", stages: DEV_STAGES, stageLabel: "Status",
  ownerKey: "reviewer", ownerLabel: "Reviewer", dueKey: "due_date", notify: ["team", "reviewer"],
  extraCols: ["started_at", "done_at"],
  actions: [
    { id: "dev_start", label: "Start ▶", primary: true, done: "Moved to In progress" },
    { id: "dev_review", label: "Ready for review", done: "Sent for review" },
    { id: "dev_done", label: "Mark done ✓", done: "Marked done" },
    { id: "pickup", label: "Pick up this task", done: "You picked up this task" },
  ],
  sections: [
    ["Task", [
      F("title", "What needs to be built or fixed", "text", { req: true, w: 2 }),
      F("type", "Type", "select", { o: ["Feature", "Bug", "Improvement", "Chore", "Research"] }),
      F("status", "Status", "select", { o: DEV_STAGES }),
      F("priority", "Priority", "select", { o: ["Urgent", "High", "Medium", "Low"] }),
      F("points", "Size (points)", "select", { o: ["1", "2", "3", "5", "8", "13"] }),
      F("sprint", "Sprint", "suggest", { src: "sprints" }), F("due_date", "Deadline", "date"),
      F("estimate_hours", "Estimate (hours)", "number"), F("actual_hours", "Actual (hours)", "number"),
    ]],
    ["Who", [{ ...TEAM_FIELD, l: "Assigned developers" }, F("reviewer", "Code reviewer", "select", { o: TEAM_NAMES })]],
    ["Spec", [
      F("description", "Description", "textarea", { w: 2 }),
      F("acceptance", "Acceptance criteria (how we know it's done)", "textarea", { w: 2 }),
      F("checklist", "Checklist", "checklist", { w: 2 }),
    ]],
    ["Code & release", [
      F("branch", "Branch", "text"), F("pr_url", "Pull request", "url"),
      F("environment", "Deployed to", "select", { o: ["Not deployed", "Dev", "Staging", "Production"] }),
      F("blocked_reason", "Blocked by", "text"),
      F("files", "Screenshots or files", "files", { w: 2 }),
    ]],
    LINKS_SECTION, NOTES_SECTION,
  ],
});
ACTIONS.devtasks = {
  dev_start: { set: (r, me) => ({ status: "In progress", ...(parseTeam(r.team).length ? {} : { team: normMulti("team", [me.n]) }) }) },
  dev_review: { set: () => ({ status: "In review" }) },
  dev_done: { set: () => ({ status: "Done" }) },
  pickup: { set: (r, me) => ({ team: normMulti("team", [...parseTeam(r.team), me.n]), status: /^(backlog|to do)$/i.test(r.status || "Backlog") ? "In progress" : r.status }) },
};
HOOKS.devtasks = async (env, url, kind, row, current, me) => {
  const out = {}, now = new Date().toISOString(), set = {};
  const was = current ? String(current.status || "") : "", is = String(row.status || "");
  if (is === "In progress" && !row.started_at) set.started_at = now;
  if (is === "Done" && !row.done_at) set.done_at = now;
  if (is !== "Done" && row.done_at) set.done_at = null;
  const cols = Object.keys(set);
  if (cols.length) { await env.DB.prepare(`UPDATE dev_tasks SET ${cols.map(c => c + " = ?").join(", ")} WHERE id = ?`).bind(...cols.map(c => set[c]), row.id).run(); Object.assign(row, set); }
  if (is === "In review" && was !== "In review" && row.reviewer && row.reviewer !== me.n && TEAM_NAMES.includes(row.reviewer) && env.SLACK_BOT_TOKEN) {
    try {
      await slackApi(env, "chat.postMessage", {
        channel: await slackUserId(env, row.reviewer), text: `Ready for review: ${row.title}`,
        blocks: [
          { type: "header", text: { type: "plain_text", text: clip(`👀 Ready for review: ${row.title}`, 150), emoji: true } },
          { type: "section", text: { type: "mrkdwn", text: clip([`From *${mrk(me.n)}*`, row.pr_url && `<${row.pr_url}|Open the pull request>`, row.acceptance && `*Acceptance criteria*\n${mrk(row.acceptance)}`].filter(Boolean).join("\n"), 2900) } },
          { type: "actions", elements: [{ type: "button", style: "primary", text: { type: "plain_text", text: "Open in CRM" }, url: `${url.origin}/#devtasks/${row.id}` }] },
        ],
      });
      out.reviewer = row.reviewer;
    } catch {}
  }
  return { row, out };
};
HOOKS.products = async (env, url, kind, row, current, me) => {
  const out = {};
  if (row.stage === "Live" && (!current || current.stage !== "Live")) {
    const day = todayET();
    if (!row.launch_date) { await env.DB.prepare("UPDATE products SET launch_date = ?, can_offer = COALESCE(NULLIF(can_offer, ''), 'Yes') WHERE id = ?").bind(day, row.id).run(); row.launch_date = day; if (!row.can_offer) row.can_offer = "Yes"; }
    await env.DB.prepare("UPDATE products SET launched_at = ? WHERE id = ?").bind(new Date().toISOString(), row.id).run();
    out.updates = await postUpdate(env, url, `🚀 *Now live: ${mrk(row.name)}*${row.summary ? `\n${mrk(clip(String(row.summary), 400))}` : ""}\nSales can offer it ${/approval/i.test(row.can_offer || "") ? "with approval" : "now"}.`, "products", row.id);
  }
  return { row, out };
};

/* ---------- Updates: what's been fixed, built and launched ---------- */
const UPDATE_TYPES = ["New", "Improved", "Fixed", "Launched"];
KINDS.updates = finishKind({
  table: "product_updates", act: "update_activity", fk: "update_id", title: "title",
  singular: "update", label: "Updates", sub: "What's been fixed, built and launched", what: "update",
  stageKey: "type", stages: UPDATE_TYPES, stageLabel: "Type", noTeam: true, extraCols: ["posted_at"],
  actions: [{ id: "post_update", label: "Post to Slack", primary: true, done: "Posted to Slack" }],
  sections: [
    ["Update", [
      F("title", "What changed", "text", { req: true, w: 2 }),
      F("type", "Type", "select", { o: UPDATE_TYPES }), F("date", "Date", "date"),
      F("product", "Product", "suggest", { src: "products" }), F("audience", "Who should hear about it", "select", { o: ["Team only", "Clients too"] }),
      F("summary", "Details", "textarea", { w: 2 }),
    ]],
    LINKS_SECTION,
  ],
});
ACTIONS.updates = {
  post_update: { create: async (env, url, kind, current, me, now) => {
    const icon = { New: "✨", Improved: "⚡", Fixed: "🛠️", Launched: "🚀" }[current.type] || "📣";
    const r = await postUpdate(env, url, `${icon} *${mrk(current.type || "Update")}: ${mrk(current.title)}*${current.product ? ` · ${mrk(current.product)}` : ""}${current.summary ? `\n${mrk(clip(String(current.summary), 1500))}` : ""}`, "updates", current.id);
    if (!r.ok) return json({ error: `Not posted: ${r.error}` }, 400);
    await env.DB.batch([
      env.DB.prepare("UPDATE product_updates SET posted_at = ? WHERE id = ?").bind(now, current.id),
      env.DB.prepare(`INSERT INTO update_activity (update_id, "by", at, text) VALUES (?, ?, ?, ?)`).bind(current.id, me.n, now, `Posted to ${r.name} on Slack`),
    ]);
    return json({ row: await env.DB.prepare("SELECT * FROM product_updates WHERE id = ?").bind(current.id).first() });
  } },
};

/* ---------- Dev tasks from bugs, features and products ---------- */
for (const k of ["issues", "features"]) KINDS[k].actions = [...(KINDS[k].actions || []), { id: "devtask", label: "Create dev task", client: true }];

/* ---------- What shipped, in the weekly report ---------- */
async function shippedIn(env, a, b) {
  const q = async (sql) => (await env.DB.prepare(sql).bind(a, b + "T99").all()).results;
  const [bugs, feats, dev, prods] = await Promise.all([
    q("SELECT title FROM issues WHERE resolved_at >= ? AND resolved_at < ?"),
    q("SELECT name AS title FROM features WHERE shipped_date >= ? AND shipped_date < ?"),
    q("SELECT title, points FROM dev_tasks WHERE done_at >= ? AND done_at < ?"),
    q("SELECT name AS title FROM products WHERE launch_date >= ? AND launch_date < ?"),
  ].map(p => p.catch(() => [])));
  return { bugs, feats, dev, prods, points: dev.reduce((s, d) => s + (Number(d.points) || 0), 0) };
}
/* ============================================================================
 * V8 — Document Library: the company's official files, pulled into emails, signature documents,
 * email-template packages and products with "From library".
 * ========================================================================== */
const LIB_CATEGORIES = ["Sales deck", "One-pager", "Pricing", "Contract template", "Legal", "Compliance & security", "Case study", "Onboarding", "Investor materials", "Brand assets", "Other"];
KINDS.library = finishKind({
  table: "doc_library", act: "library_activity", fk: "library_id", title: "name",
  singular: "library document", label: "Document Library", sub: "Official decks, contracts and one-pagers to pull from", what: "library document",
  stageKey: "status", stages: ["Draft", "Approved", "Retired"], stageLabel: "Status",
  ownerKey: "owner", ownerLabel: "Owner", dueKey: "review_date", noTeam: true,
  actions: [{ id: "email", label: "Email this", client: true }],
  sections: [
    ["Document", [
      F("name", "Document name", "text", { req: true, w: 2 }),
      F("category", "Category", "select", { o: LIB_CATEGORIES }), F("status", "Status", "select", { o: ["Draft", "Approved", "Retired"] }),
      F("owner", "Owner (keeps it current)", "select", { o: TEAM_NAMES }), F("version", "Version", "text"),
      F("review_date", "Review by", "date"), F("doc_type", "Signing type (for contracts)", "select", { o: DOC_TYPES }),
      F("description", "What it is and when to use it", "textarea", { w: 2 }),
    ]],
    ["Files", [F("files", "Files", "files", { w: 2 })]],
    ["Signing", [F("docusign_template", "DocuSign template ID (optional)", "text", { w: 2 })]],
    LINKS_SECTION,
  ],
});
/* ============================================================================
 * V9 — International clients, yearly revenue shown up front, and "Mark as investor lead".
 * ========================================================================== */
const CURRENCIES = ["USD", "EUR", "GBP", "CAD", "AUD", "MXN", "BRL", "JPY", "CNY", "INR", "AED", "SAR", "SGD", "HKD", "CHF", "SEK", "NOK", "DKK", "ZAR", "ILS", "KRW", "Other"];
const TIMEZONES = ["US Eastern", "US Central", "US Mountain", "US Pacific", "Alaska", "Hawaii", "UK / Ireland (GMT)", "Central Europe (CET)", "Eastern Europe (EET)",
  "Gulf (GST)", "India (IST)", "Singapore / Hong Kong", "China (CST)", "Japan / Korea", "Australia Eastern", "New Zealand", "Brazil (BRT)", "Mexico City", "Other"];
const INTL = [
  F("country", "Country", "suggest", { src: "countries" }),
  F("postal_code", "Postal / ZIP code", "text"),
  F("address", "Street address", "text", { w: 2 }),
  F("currency", "Local currency", "select", { o: CURRENCIES }),
  F("timezone", "Time zone", "select", { o: TIMEZONES }),
  F("language", "Language", "text"),
  F("tax_id", "VAT / tax ID", "text"),
  F("registration_no", "Company registration number", "text"),
  F("cross_border", "Cross-border sales (%)", "number"),
];
const relabel = (kd, map) => {
  kd.sections = kd.sections.map(([t, fs]) => [t, fs.map(f => (map[f.k] ? { ...f, l: map[f.k] } : f))]);
};
for (const k of ["merchants", "clients"]) {
  const kd = KINDS[k];
  relabel(kd, { state: "State / province / region", revenue: "Yearly revenue (USD)", volume: "Monthly card volume (USD)", contact_phone: "Phone (include country code if outside the US)" });
  kd.sections = kd.sections.map(([t, fs]) => {
    if (t === "Business" || t === "Client") return [t, [...fs.filter(f => !INTL.some(x => x.k === f.k)), ...INTL]];
    if (t === "Economics") return [t, [...fs.filter(f => f.k !== "revenue_local"), F("revenue_local", "Yearly revenue in their currency", "money")]];
    if (t === "Pipeline" || t === "Relationship") return [t, [...fs.filter(f => f.k !== "investor_lead"), F("investor_lead", "Investor lead", "select", { o: YESNO })]];
    return [t, fs];
  });
  kd.actions = [...(kd.actions || []).filter(a => a.id !== "to_investor"), { id: "to_investor", label: "Mark as investor lead", done: "Added to the Investor Pipeline" }];
  finishKind(kd);
}
relabel(KINDS.integrations, { revenue: "Yearly revenue (USD)" }); finishKind(KINDS.integrations);
relabel(KINDS.active_integrations, { revenue: "Yearly revenue (USD)" }); finishKind(KINDS.active_integrations);
for (const k of ["investors", "backers"]) {
  const kd = KINDS[k];
  kd.sections = kd.sections.map(([t, fs], i) => (i === 0 ? [t, [...fs.filter(f => !["country", "timezone", "currency"].includes(f.k)),
    F("country", "Country", "suggest", { src: "countries" }), F("timezone", "Time zone", "select", { o: TIMEZONES }), F("currency", "Invests in", "select", { o: CURRENCIES })]] : [t, fs]));
  finishKind(kd);
}

/* ---------- Mark as investor lead: one tap puts them in the Investor Pipeline, linked both ways ---------- */
async function toInvestorLead(env, url, kind, current, me, now) {
  const kindKey = current.lifecycle === "active" ? "clients" : "merchants";
  const biz = current.merchant || "Untitled";
  const name = String(current.contact_name || "").trim() || biz;
  const email = String(current.contact_email || "").trim();
  const ex = email ? await env.DB.prepare("SELECT * FROM investors WHERE lower(email) = lower(?)").bind(email).first()
    : await env.DB.prepare("SELECT * FROM investors WHERE lower(name) = lower(?)").bind(name).first();
  let inv = ex, created = false;
  const backLink = { k: kindKey, id: current.id, name: biz };
  if (!inv) {
    const rec = {
      name, email: email || null, phone: current.contact_phone || null, industry: current.industry || null,
      source: `${kindKey === "clients" ? "Client" : "Merchant lead"}: ${biz}${current.contact_title ? ` (${current.contact_title})` : ""}`,
      nationality: null, country: current.country || null, interest: current.interest || null, first_contact: todayET(),
      next_steps: `Intro investor conversation — came from ${biz}`, team: normMulti("team", [me.n]),
      links: normMulti("links", [backLink]), notes: null,
      added_by: me.n, created_at: now, updated_by: me.n, updated_at: now,
    };
    const cols = Object.keys(rec);
    const r = await env.DB.prepare(`INSERT INTO investors (${cols.join(",")}) VALUES (${cols.map(() => "?").join(",")})`).bind(...cols.map(c => rec[c])).run();
    inv = await env.DB.prepare("SELECT * FROM investors WHERE id = ?").bind(r.meta.last_row_id).first();
    created = true;
  } else {
    await env.DB.prepare("UPDATE investors SET links = ?, updated_by = ?, updated_at = ? WHERE id = ?")
      .bind(normMulti("links", [...(() => { try { return JSON.parse(inv.links || "[]"); } catch { return []; } })(), backLink]), me.n, now, inv.id).run();
  }
  const invKind = inv.lifecycle === "active" ? "backers" : "investors";
  const links = normMulti("links", [...(() => { try { return JSON.parse(current.links || "[]"); } catch { return []; } })(), { k: invKind, id: inv.id, name: inv.name }]);
  await env.DB.batch([
    env.DB.prepare("UPDATE merchants SET investor_lead = 'Yes', links = ?, updated_by = ?, updated_at = ? WHERE id = ?").bind(links, me.n, now, current.id),
    env.DB.prepare(`INSERT INTO activity (merchant_id, "by", at, text) VALUES (?, ?, ?, ?)`).bind(current.id, me.n, now, created ? `Marked as an investor lead — added ${name} to the Investor Pipeline` : `Marked as an investor lead — linked to ${inv.name}, already in the Investor Pipeline`),
    env.DB.prepare(`INSERT INTO investor_activity (investor_id, "by", at, text) VALUES (?, ?, ?, ?)`).bind(inv.id, me.n, now, created ? `Added as an investor lead from ${biz}` : `Linked to ${biz}`),
  ]);
  const row = await env.DB.prepare("SELECT * FROM investors WHERE id = ?").bind(inv.id).first();
  const after = created ? await afterSave(env, url, KINDS.investors, "investors", row, null, me) : { row, slack: null };
  return json({ created: { kind: invKind, row: after.row }, existing: !created, slack: after.slack });
}
ACTIONS.merchants = { ...ACTIONS.merchants, to_investor: { create: toInvestorLead } };
ACTIONS.clients = { ...ACTIONS.clients, to_investor: { create: toInvestorLead } };
/* ============================================================================
 * V10 — Unlimited contacts on every relationship record.
 * The main contact stays (emails, investor leads and the AI Agent use it); "Other contacts" has no limit.
 * ========================================================================== */
{
  const more = () => F("contacts", "Other contacts (add as many as you need)", "contacts", { w: 2 });
  const addTo = (k, sectionTitle, after) => {
    const kd = KINDS[k]; if (!kd || kd.fields.some(f => f.k === "contacts")) return;
    let placed = false;
    kd.sections = kd.sections.map(([t, fs]) => { if (t === sectionTitle) { placed = true; return [t, [...fs, more()]]; } return [t, fs]; });
    if (!placed) { const i = Math.min(after, kd.sections.length); kd.sections.splice(i, 0, ["Contacts", [more()]]); }
    finishKind(kd);
  };
  for (const k of ["merchants", "clients"]) {
    const kd = KINDS[k];
    kd.sections = kd.sections.map(([t, fs]) => [t, fs.map(f => ({ contact_name: { ...f, l: "Main contact name" }, contact_title: { ...f, l: "Main contact title" },
      contact_email: { ...f, l: "Main contact email" }, contact_phone: { ...f, l: "Main contact phone (country code if outside the US)" } })[f.k] || f)]);
    addTo(k, "Contact", 2);
  }
  addTo("investors", "Contacts", 1); addTo("backers", "Contacts", 1); addTo("advisors", "Contacts", 1);
  addTo("onboarding", "Contacts", 1); addTo("support", "Request", 1); addTo("competitors", "Contacts", 2);
}
/* ============================================================================
 * V11 — Dated call notes (unlimited) on merchants, clients, integrations and investors.
 * Each note: date (required), who was on the call from their side (from the record's contacts),
 * our team members on it, pasted notes and/or uploaded files. Newest first.
 * ========================================================================== */
const CALLNOTE_KINDS = ["merchants", "clients", "integrations", "active_integrations", "investors", "backers"];
for (const k of CALLNOTE_KINDS) {
  const kd = KINDS[k]; if (!kd || kd.fields.some(f => f.k === "call_notes")) continue;
  const sec = ["Call notes", [F("call_notes", "Call notes, by date", "callnotes", { w: 2 })]];
  const at = kd.sections.findIndex(([t]) => /^contacts?$/i.test(t));
  kd.sections.splice(at >= 0 ? at + 1 : 1, 0, sec);
  finishKind(kd);
}
// Keep "Last contact" current from the newest dated note.
for (const k of CALLNOTE_KINDS) {
  const prev = HOOKS[k];
  HOOKS[k] = async (env, url, kind, row, current, me) => {
    const res = prev ? await prev(env, url, kind, row, current, me) : { row, out: {} };
    const r = res.row || row;
    let notes = []; try { notes = JSON.parse(r.call_notes || "[]"); } catch {}
    const latest = notes.map(n => String(n.date || "")).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort().pop();
    if (latest && kind.fields.some(f => f.k === "last_contact") && (!r.last_contact || latest > String(r.last_contact).slice(0, 10)) && latest <= todayET()) {
      await env.DB.prepare(`UPDATE ${kind.table} SET last_contact = ? WHERE id = ?`).bind(latest, r.id).run();
      r.last_contact = latest;
    }
    return { row: r, out: res.out || {} };
  };
}
/* ============================================================================
 * V12 — "Expressed Interest" stage in the Merchant Pipeline (after Contacted).
 * ========================================================================== */
if (!STAGES.includes("Expressed Interest")) STAGES.splice(Math.max(0, STAGES.indexOf("Contacted") + 1), 0, "Expressed Interest");
/* ============================================================================
 * V13 — Legal sign-off and access control.
 *  - Document Library: anything in the Legal category is locked until Jared approves it.
 *  - Signed Agreements: a separate repository of executed contracts (DocuSign files them automatically).
 *  - Certifications & Compliance: what we hold or were asked for, by state, each approved by Jared.
 *  - Only Harrison can grant or remove admin access. Only admins can open, download or export files.
 *  - Personal passwords (replacing the shared team passcode for anyone who sets one).
 *  - Subscription clients.
 * ========================================================================== */
const OWNER_EMAIL = "harrison@chargesecured.com";
const isOwnerMe = (me) => String((me && me.e) || "").toLowerCase() === OWNER_EMAIL || (me && me.n) === "Harrison";
const legalApprovers = () => {
  const l = TEAM.filter(t => (t.expertise || []).includes("Legal")).map(t => t.name);
  if (member("Jared") && !l.includes("Jared")) l.push("Jared");
  return l;
};
const isApprover = (me) => legalApprovers().includes(me.n);
const LEGAL_PENDING = "Pending Jared's approval";
const APPROVAL = [LEGAL_PENDING, "Approved", "Sent back"];
const US_STATE_NAMES = ["All states", "Not state-specific", "Alabama", "Alaska", "Arizona", "Arkansas", "California", "Colorado", "Connecticut", "Delaware", "District of Columbia", "Florida", "Georgia", "Hawaii", "Idaho", "Illinois", "Indiana", "Iowa", "Kansas", "Kentucky", "Louisiana", "Maine", "Maryland", "Massachusetts", "Michigan", "Minnesota", "Mississippi", "Missouri", "Montana", "Nebraska", "Nevada", "New Hampshire", "New Jersey", "New Mexico", "New York", "North Carolina", "North Dakota", "Ohio", "Oklahoma", "Oregon", "Pennsylvania", "Rhode Island", "South Carolina", "South Dakota", "Tennessee", "Texas", "Utah", "Vermont", "Virginia", "Washington", "West Virginia", "Wisconsin", "Wyoming", "Puerto Rico"];
const parseJ = (v) => { try { const a = JSON.parse(v || "[]"); return Array.isArray(a) ? a : []; } catch { return []; } };

/* ---------- Approval workflow shared by the library (Legal) and compliance ---------- */
const needsApproval = (kindKey, r) => kindKey === "compliance" || (kindKey === "library" && /^legal$/i.test(r.category || ""));
const canSeeLocked = (me, r) => isApprover(me) || (r && (r.added_by === me.n || r.owner === me.n));
function lockScrub(kindKey) {
  return (row, me) => {
    if (!row || !needsApproval(kindKey, row) || row.approval === "Approved" || canSeeLocked(me, row)) return row;
    return { ...row, files: parseJ(row.files).length ? "[]" : row.files, _locked: 1 };
  };
}
function approvalHook(kindKey, watch) {
  return async (env, url, kind, row, current, me) => {
    const out = {};
    if (!needsApproval(kindKey, row)) {
      if (row.approval) { await env.DB.prepare(`UPDATE ${kind.table} SET approval = NULL, approved_by = NULL, approved_at = NULL WHERE id = ?`).bind(row.id).run(); row.approval = null; }
      return { row, out };
    }
    const changed = !current || watch.some(k => String(row[k] || "") !== String(current[k] || "")) || (kindKey === "library" && !/^legal$/i.test(current.category || ""));
    const justApproved = row.approval === "Approved" && current && current.approval !== "Approved";
    if (justApproved && !isApprover(me)) {
      await env.DB.prepare(`UPDATE ${kind.table} SET approval = ? WHERE id = ?`).bind(LEGAL_PENDING, row.id).run(); row.approval = LEGAL_PENDING;
    } else if (changed && !(row.approval === "Approved" && isApprover(me))) {
      if (row.approval !== LEGAL_PENDING || (kindKey === "library" && row.status === "Approved")) {
        const draft = kindKey === "library" && row.status === "Approved";
        await env.DB.prepare(`UPDATE ${kind.table} SET approval = ?, approved_by = NULL, approved_at = NULL${draft ? ", status = 'Draft'" : ""} WHERE id = ?`).bind(LEGAL_PENDING, row.id).run();
        row.approval = LEGAL_PENDING; row.approved_by = null; row.approved_at = null; if (draft) row.status = "Draft";
      }
      const who = legalApprovers().filter(n => n !== me.n);
      if (who.length && env.SLACK_BOT_TOKEN) {
        const r = await dmTeam(env, who, {
          text: `Needs your approval: ${row[kind.title]}`,
          blocks: [
            { type: "header", text: { type: "plain_text", text: clip(`⚖️ Needs your approval: ${row[kind.title] || "Untitled"}`, 150), emoji: true } },
            { type: "section", text: { type: "mrkdwn", text: clip(`${mrk(kind.label)} · from *${mrk(me.n)}*${row.state ? ` · ${mrk(row.state)}` : ""}${row.status ? ` · ${mrk(row.status)}` : ""}\nIt stays locked for everyone else until you approve it.`, 2900) } },
            { type: "actions", elements: [{ type: "button", style: "primary", text: { type: "plain_text", text: "Review in CRM" }, url: `${url.origin}/#${kindKey}/${row.id}` }] },
          ],
        });
        if (r.sent.length) out.approvalAsked = r.sent;
      }
    }
    return { row, out };
  };
}
const approvalActions = (kindKey, label) => ({
  approve: { allowed: (me) => isApprover(me), denied: "Only Jared (legal) can approve this.",
    set: (r, me) => ({ approval: "Approved", approved_by: me.n, approved_at: new Date().toISOString(), ...(kindKey === "library" ? { status: "Approved" } : {}) }), notifyOwner: "approved" },
  send_back: { allowed: (me) => isApprover(me), denied: "Only Jared (legal) can send this back.",
    set: () => ({ approval: "Sent back", approved_by: null, approved_at: null }), notifyOwner: "sent back" },
});
async function tellOwnerOfApproval(env, url, kind, kindKey, row, me, verb) {
  const to = [...new Set([row.owner, row.added_by].filter(n => n && n !== me.n && TEAM_NAMES.includes(n)))];
  if (!to.length || !env.SLACK_BOT_TOKEN) return;
  await dmTeam(env, to, {
    text: `${me.n} ${verb} ${row[kind.title]}`,
    blocks: [
      { type: "section", text: { type: "mrkdwn", text: `${verb === "approved" ? "✅" : "↩️"} *${mrk(me.n)} ${verb}:* ${mrk(row[kind.title] || "Untitled")}\n_${mrk(kind.label)}_${verb === "approved" ? " — it's now available to the team." : " — take a look at the notes and resubmit."}` } },
      { type: "actions", elements: [{ type: "button", text: { type: "plain_text", text: "Open in CRM" }, url: `${url.origin}/#${kindKey}/${row.id}` }] },
    ],
  }).catch(() => {});
}

/* ---------- Document Library: Legal needs Jared ---------- */
{
  const k = KINDS.library;
  k.sections = k.sections.map(([t, fs], i) => (i === 0 ? [t, [...fs.filter(f => f.k !== "approval"), F("approval", "Legal approval (Legal documents only)", "approval", { o: APPROVAL })]] : [t, fs]));
  k.extraCols = [...(k.extraCols || []), "approved_by", "approved_at"];
  k.actions = [...(k.actions || []).filter(a => !["approve", "send_back"].includes(a.id)),
    { id: "approve", label: "Approve (legal) ✓", primary: true, done: "Approved — it's now available to the team" },
    { id: "send_back", label: "Send back", confirm: "Send {name} back without approving it?", done: "Sent back" }];
  k.scrub = lockScrub("library");
  finishKind(k);
  HOOKS.library = approvalHook("library", ["files", "category", "name", "version", "docusign_template", "description"]);
  ACTIONS.library = { ...(ACTIONS.library || {}), ...approvalActions("library") };
}

/* ---------- Certifications & Compliance ---------- */
KINDS.compliance = finishKind({
  table: "compliance", act: "compliance_activity", fk: "compliance_id", title: "name",
  singular: "certification", label: "Certifications & Compliance", sub: "What we hold, what's been asked for, and Jared's sign-off", what: "certification",
  slackHeader: "You own this certification", stageKey: "status", stages: ["Requested", "In progress", "Have it", "Expired", "Not needed"], stageLabel: "Status",
  ownerKey: "owner", ownerLabel: "Owner", dueKey: "expires_on", notify: ["owner", "team"], extraCols: ["approved_by", "approved_at"],
  actions: [
    { id: "approve", label: "Approve ✓", primary: true, done: "Approved" },
    { id: "send_back", label: "Send back", confirm: "Send {name} back without approving it?", done: "Sent back" },
  ],
  sections: [
    ["Certification", [
      F("name", "Certification, license or requirement", "text", { req: true, w: 2 }),
      F("cert_type", "Type", "select", { o: ["Security certification", "Privacy & data protection", "State license or registration", "Payments & card networks", "Insurance", "Corporate filing", "Other"] }),
      F("status", "Status", "select", { o: ["Requested", "In progress", "Have it", "Expired", "Not needed"] }),
      F("approval", "Jared's approval", "approval", { o: APPROVAL }), F("owner", "Owner", "select", { o: TEAM_NAMES }),
    ]],
    ["Where it applies", [
      F("state", "State", "select", { o: US_STATE_NAMES }), F("country", "Country", "suggest", { src: "countries" }),
      F("issuer", "Issued by / regulator", "text"), F("license_no", "Certificate or license number", "text"),
    ]],
    ["Dates", [F("requested_on", "Requested on", "date"), F("issued_on", "Issued on", "date"), F("expires_on", "Expires / renews", "date")]],
    ["Who asked", [F("requested_by", "Requested by (clients or partners)", "requests", { w: 2 }), F("reason", "Why it's needed", "textarea", { w: 2 })]],
    ["Evidence", [F("files", "Certificate or proof (locked until Jared approves)", "files", { w: 2 })]],
    ["Team", [TEAM_FIELD]],
    LINKS_SECTION, NOTES_SECTION,
  ],
});
KINDS.compliance.scrub = lockScrub("compliance");
HOOKS.compliance = approvalHook("compliance", ["status", "state", "country", "files", "issued_on", "expires_on", "license_no", "name"]);
ACTIONS.compliance = approvalActions("compliance");

/* ---------- Signed Agreements: separate from the library ---------- */
const AGREEMENT_TYPES = ["LOI", "NDA", "MSA", "Order form", "Subscription agreement", "SAFE", "Advisor agreement", "Employment / offer letter", "Vendor / partner", "Lease", "Other"];
KINDS.agreements = finishKind({
  table: "agreements", act: "agreement_activity", fk: "agreement_id", title: "title",
  singular: "signed agreement", label: "Signed Agreements", sub: "Every executed contract, kept apart from the library", what: "signed agreement",
  stageKey: "status", stages: ["Active", "Expired", "Terminated", "Superseded"], stageLabel: "Status", ownerKey: "owner", ownerLabel: "Owner",
  dueKey: "renewal_date", noTeam: true, extraCols: ["envelope_id", "source_document_id"],
  sections: [
    ["Agreement", [
      F("title", "Agreement", "text", { req: true, w: 2 }),
      F("agreement_type", "Type", "select", { o: AGREEMENT_TYPES }), F("status", "Status", "select", { o: ["Active", "Expired", "Terminated", "Superseded"] }),
      F("counterparty", "Signed with (company or person)", "text", { w: 2 }),
      F("signed_on", "Signed on", "date"), F("effective_on", "Effective", "date"),
      F("renewal_date", "Expires / renews", "date"), F("value", "Contract value ($)", "money"),
      F("owner", "Owner", "select", { o: TEAM_NAMES }), F("our_signer", "Signed for ChargeSecured", "select", { o: TEAM_NAMES }),
    ]],
    ["Signers", [F("signers", "Who signed (their side)", "contacts", { w: 2 })]],
    ["Signed copy", [F("files", "Signed copy (PDF)", "files", { w: 2 })]],
    LINKS_SECTION, NOTES_SECTION,
  ],
});
const AG_TYPE = { LOI: "LOI", NDA: "NDA", MSA: "MSA", "Order form": "Order form" };
async function fileSignedAgreement(env, origin, doc, by, files) {
  if (doc.envelope_id) {
    const ex = await env.DB.prepare("SELECT id FROM agreements WHERE envelope_id = ?").bind(doc.envelope_id).first();
    if (ex) return ex.id;
  }
  const ex2 = await env.DB.prepare("SELECT id FROM agreements WHERE source_document_id = ?").bind(doc.id).first();
  if (ex2) return ex2.id;
  const now = new Date().toISOString(), links = parseJ(doc.links), who = parseJ(doc.recipients);
  const rec = {
    title: doc.title || "Signed agreement", agreement_type: AG_TYPE[doc.doc_type] || "Other", status: "Active",
    counterparty: (links[0] && links[0].name) || who.map(c => c.name || c.email).join(", ") || null,
    signed_on: todayET(), owner: doc.owner || null, signers: doc.recipients || null,
    files: files || doc.files || null, links: doc.links || null, envelope_id: doc.envelope_id || null, source_document_id: doc.id,
    added_by: by, created_at: now, updated_by: by, updated_at: now,
  };
  const cols = Object.keys(rec);
  const r = await env.DB.prepare(`INSERT INTO agreements (${cols.join(",")}) VALUES (${cols.map(() => "?").join(",")})`).bind(...cols.map(c => rec[c])).run();
  const id = r.meta.last_row_id;
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO agreement_activity (agreement_id, "by", at, text) VALUES (?, ?, ?, ?)`).bind(id, by, now, `Filed from Documents: ${doc.title}`),
    env.DB.prepare(`INSERT INTO document_activity (document_id, "by", at, text) VALUES (?, ?, ?, ?)`).bind(doc.id, by, now, "Filed in Signed Agreements"),
  ]);
  return id;
}
async function signedCopyFromDocuSign(env, origin, doc) {
  if (!doc.envelope_id || !dsReady(env)) return null;
  try {
    const auth = await docusignAuth(env, origin);
    const r = await fetch(`${auth.base}/restapi/v2.1/accounts/${auth.account}/envelopes/${doc.envelope_id}/documents/combined`, { headers: { authorization: `Bearer ${auth.token}` } });
    if (!r.ok) return null;
    const bytes = new Uint8Array(await r.arrayBuffer());
    const name = `Signed - ${String(doc.title || "agreement").replace(/[^\w .\-]+/g, "").slice(0, 80)}.pdf`;
    const id = await saveFile(env, name, "application/pdf", bytes, { n: "DocuSign" });
    return JSON.stringify([{ id, name, size: bytes.length, type: "application/pdf" }]);
  } catch { return null; }
}
ACTIONS.documents = {
  ...ACTIONS.documents,
  file_agreement: { create: async (env, url, kind, current, me) => {
    const files = await signedCopyFromDocuSign(env, url.origin, current);
    const id = await fileSignedAgreement(env, url.origin, current, me.n, files);
    const row = await env.DB.prepare("SELECT * FROM agreements WHERE id = ?").bind(id).first();
    return json({ created: { kind: "agreements", row } });
  } },
};
KINDS.documents.actions = [...KINDS.documents.actions.filter(a => a.id !== "file_agreement"), { id: "file_agreement", label: "File in Signed Agreements", done: "Filed in Signed Agreements" }];

/* ---------- Directory: only Harrison grants admin; passwords never leave the server ---------- */
KINDS.directory.guard = (me, changes, current) => {
  const before = String((current && current.role) || "Member"), after = "role" in changes ? String(changes.role || "Member") : before;
  if (after !== before && (after === "Admin" || before === "Admin") && !isOwnerMe(me)) return "Only Harrison can give or remove admin access.";
  return null;
};
KINDS.directory.scrub = (row) => { if (!row) return row; const { password_hash, ...rest } = row; return rest; };
KINDS.directory.extraCols = [...(KINDS.directory.extraCols || []).filter(c => c !== "password_hash"), "password_hash"];

/* ---------- Personal passwords ---------- */
const PW_ITER = 100000;
const b64uBytes = (u8) => b64u(u8);
const bytesB64u = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
async function pbkdf2(pw, salt, iter) {
  const key = await crypto.subtle.importKey("raw", enc.encode(pw), "PBKDF2", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: iter }, key, 256));
}
async function hashPw(pw) { const salt = crypto.getRandomValues(new Uint8Array(16)); return `pbkdf2$${PW_ITER}$${b64uBytes(salt)}$${b64uBytes(await pbkdf2(pw, salt, PW_ITER))}`; }
async function verifyPw(pw, stored) {
  const [alg, iter, salt, hash] = String(stored || "").split("$");
  if (alg !== "pbkdf2" || !salt || !hash) return false;
  return safeEq(b64uBytes(await pbkdf2(pw, bytesB64u(salt), Number(iter) || PW_ITER)), hash);
}
async function personalHash(env, email) {
  try { const r = await env.DB.prepare("SELECT password_hash FROM directory WHERE lower(email) = lower(?) AND password_hash IS NOT NULL AND password_hash != ''").bind(email).first(); return r ? r.password_hash : null; }
  catch { return null; }
}
async function changePassword(env, me, body) {
  const cur = String(body.current || ""), next = String(body.next || "");
  if (next.length < 10) return json({ error: "Use at least 10 characters for your new password." }, 400);
  const row = await env.DB.prepare("SELECT id, must_change FROM directory WHERE lower(email) = lower(?)").bind(me.e).first().catch(() => null);
  // Right after signing in with a temporary password, the session itself is the proof; no need to type it again.
  const firstTime = !!(body.first && row && /^yes$/i.test(row.must_change || ""));
  if (!firstTime) {
    const ph = await personalHash(env, me.e);
    const ok = ph ? await verifyPw(cur, ph) : (env.TEAM_PASSCODE && safeEq(await sha(cur), await sha(env.TEAM_PASSCODE)));
    if (!ok) return json({ error: "Your current password isn't right." }, 401);
  }
  if (!row) return json({ error: "Your email isn't in the Company Directory yet. Ask an admin to add it." }, 400);
  await env.DB.batch([
    env.DB.prepare("UPDATE directory SET password_hash = ?, must_change = 'No' WHERE id = ?").bind(await hashPw(next), row.id),
    env.DB.prepare(`INSERT INTO directory_activity (directory_id, "by", at, text) VALUES (?, ?, ?, ?)`).bind(row.id, me.n, new Date().toISOString(), "Changed their password"),
  ]);
  return json({ ok: true });
}

/* ---------- File access: admins only, and locked approvals stay locked ---------- */
async function fileAccess(env, me, id) {
  const like = `%"id":${Number(id)},%`;
  let reviewable = false;
  for (const [kindKey, table] of [["library", "doc_library"], ["compliance", "compliance"]]) {
    const { results } = await env.DB.prepare(`SELECT * FROM ${table} WHERE files LIKE ?`).bind(like).all().catch(() => ({ results: [] }));
    for (const r of results) {
      if (needsApproval(kindKey, r) && isApprover(me)) reviewable = true;   // Jared can open what he's asked to approve
      if (needsApproval(kindKey, r) && r.approval !== "Approved" && !canSeeLocked(me, r)) return "This file is waiting for Jared's approval.";
    }
  }
  if (!isAdmin(me.n) && !reviewable) return "Only CRM admins can open or download files.";
  return null;
}

/* ---------- Subscription clients ---------- */
for (const k of ["merchants", "clients"]) {
  const kd = KINDS[k];
  kd.sections = kd.sections.map(([t, fs]) => (t === "Economics" ? [t, [...fs.filter(f => !["subscription", "subscription_plan", "billing_cycle", "mrr"].includes(f.k)),
    F("subscription", "Subscription client", "select", { o: YESNO }), F("subscription_plan", "Subscription plan", "text"),
    F("billing_cycle", "Billed", "select", { o: ["Monthly", "Quarterly", "Annually"] }), F("mrr", "Subscription per month ($)", "money")]] : [t, fs]));
  finishKind(kd);
}
/* ============================================================================
 * V14 — Exports need Harrison's approval.
 * Harrison exports instantly. Anyone else requests an export; Harrison approves or denies on Slack or in
 * the CRM. An approved export downloads once, within 24 hours, built on the server from the exact records
 * requested. Every request is kept as an audit trail.
 * ========================================================================== */
const EXPORT_HOURS = 24;
async function ensureExports(env) {
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS export_requests (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT, ids TEXT, label TEXT,
    reason TEXT, row_count INTEGER, requested_by TEXT, requested_at TEXT, status TEXT, decided_by TEXT, decided_at TEXT, note TEXT,
    expires_at TEXT, used_at TEXT)`).run();
}
const ownerName = () => (TEAM.find(t => String(t.email || "").toLowerCase() === OWNER_EMAIL) || {}).name || "Harrison";
function csvFor(kindKey, rows) {
  const kind = KINDS[kindKey];
  const cols = [...kind.fields.map(f => [f.k, f.l, f]), ["added_by", "Added by"], ["created_at", "Created"], ["updated_by", "Updated by"], ["updated_at", "Updated"]];
  const cell = (v) => { let s = String(v ?? ""); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const val = (r, k, f) => (f && MULTI_TYPES.has(f.t) ? describeMulti(f.t, r[k]) : r[k]);
  return "\ufeff" + [cols.map(c => cell(c[1])).join(","), ...rows.map(r => cols.map(([k, , f]) => cell(val(r, k, f))).join(","))].join("\r\n");
}
async function exportRows(env, me, kindKey, ids) {
  const kind = KINDS[kindKey];
  const { results } = await env.DB.prepare(`SELECT * FROM ${kind.table} WHERE id IN (SELECT value FROM json_each(?))${kind.where ? " AND " + kind.where : ""}`).bind(JSON.stringify(ids)).all();
  return results.map(r => (kind.scrub ? kind.scrub(r, me) : r));
}
function exportMessage(x, origin) {
  return {
    text: `${x.requested_by} wants to export ${x.label}`,
    blocks: [
      { type: "header", text: { type: "plain_text", text: clip(`📤 Export request from ${x.requested_by}`, 150), emoji: true } },
      { type: "section", text: { type: "mrkdwn", text: clip(`*${mrk(x.label)}*\n${x.row_count} record${x.row_count === 1 ? "" : "s"}\n*Why:* ${mrk(x.reason || "—")}`, 2900) } },
      { type: "actions", block_id: "exp", elements: [
        { type: "button", style: "primary", action_id: "exp_approve", value: String(x.id), text: { type: "plain_text", text: "Approve" } },
        { type: "button", style: "danger", action_id: "exp_deny", value: String(x.id), text: { type: "plain_text", text: "Deny" } },
        { type: "button", text: { type: "plain_text", text: "Open in CRM" }, url: `${origin}/#overview` },
      ] },
    ],
  };
}
async function decideExport(env, origin, id, approve, who, note) {
  await ensureExports(env);
  const x = await env.DB.prepare("SELECT * FROM export_requests WHERE id = ?").bind(id).first();
  if (!x) throw new Error("That export request no longer exists.");
  if (x.status !== "Pending") throw new Error(`This request was already ${String(x.status).toLowerCase()}.`);
  const now = new Date(), expires = new Date(now.getTime() + EXPORT_HOURS * 3600000).toISOString();
  await env.DB.prepare("UPDATE export_requests SET status = ?, decided_by = ?, decided_at = ?, note = ?, expires_at = ? WHERE id = ?")
    .bind(approve ? "Approved" : "Denied", who, now.toISOString(), note || null, approve ? expires : null, id).run();
  if (env.SLACK_BOT_TOKEN && TEAM_NAMES.includes(x.requested_by)) {
    await dmTeam(env, [x.requested_by], approve ? {
      text: `Your export was approved: ${x.label}`,
      blocks: [
        { type: "section", text: { type: "mrkdwn", text: `✅ *${mrk(who)} approved your export:* ${mrk(x.label)}\nIt downloads once and the link works for ${EXPORT_HOURS} hours.` } },
        { type: "actions", elements: [{ type: "button", style: "primary", text: { type: "plain_text", text: "Download in the CRM" }, url: `${origin}/#export/${id}` }] },
      ],
    } : { text: `Your export wasn't approved: ${x.label}`, blocks: [{ type: "section", text: { type: "mrkdwn", text: `🚫 *${mrk(who)} didn't approve your export:* ${mrk(x.label)}${note ? `\n“${mrk(note)}”` : ""}` } }] }).catch(() => {});
  }
  return { ...x, status: approve ? "Approved" : "Denied" };
}
async function exportRoutes(req, env, url, me, p) {
  await ensureExports(env);
  const owner = isOwnerMe(me), now = new Date().toISOString();
  if (!p[1] && req.method === "GET") {
    const { results } = await env.DB.prepare(`SELECT id, kind, label, reason, row_count, requested_by, requested_at, status, decided_by, decided_at, note, expires_at, used_at
      FROM export_requests WHERE requested_at > ? ${owner ? "" : "AND requested_by = ?"} ORDER BY id DESC LIMIT 200`).bind(...[new Date(Date.now() - 30 * 864e5).toISOString(), ...(owner ? [] : [me.n])]).all();
    return json({ items: results });
  }
  if (!p[1] && req.method === "POST") {
    const b = await req.json().catch(() => ({}));
    if (!KINDS[b.kind]) return json({ error: "That tab can't be exported." }, 400);
    const ids = [...new Set((Array.isArray(b.ids) ? b.ids : []).map(Number).filter(Number.isFinite))].slice(0, 20000);
    if (!ids.length) return json({ error: "There's nothing in this view to export." }, 400);
    const reason = String(b.reason || "").trim().slice(0, 1000);
    if (!owner && reason.length < 3) return json({ error: "Say briefly why you need the export." }, 400);
    const label = String(b.label || KINDS[b.kind].label).slice(0, 300);
    const r = await env.DB.prepare(`INSERT INTO export_requests (kind, ids, label, reason, row_count, requested_by, requested_at, status, decided_by, decided_at, expires_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).bind(b.kind, JSON.stringify(ids), label, reason || null, ids.length, me.n, now,
      owner ? "Approved" : "Pending", owner ? me.n : null, owner ? now : null, owner ? new Date(Date.now() + 3600000).toISOString() : null).run();
    const x = { id: r.meta.last_row_id, kind: b.kind, label, reason, row_count: ids.length, requested_by: me.n, status: owner ? "Approved" : "Pending" };
    if (!owner && env.SLACK_BOT_TOKEN) await dmTeam(env, [ownerName()], exportMessage(x, url.origin)).catch(() => {});
    return json({ ok: true, ...x });
  }
  const id = Number(p[1]);
  if (p[2] === "decide" && req.method === "POST") {
    if (!owner) return json({ error: "Only Harrison can approve exports." }, 403);
    const b = await req.json().catch(() => ({}));
    try { return json({ ok: true, item: await decideExport(env, url.origin, id, !!b.approve, me.n, String(b.note || "").slice(0, 500)) }); }
    catch (e) { return json({ error: e.message }, 400); }
  }
  if (p[2] === "download" && req.method === "GET") {
    const x = await env.DB.prepare("SELECT * FROM export_requests WHERE id = ?").bind(id).first();
    if (!x) return json({ error: "That export doesn't exist." }, 404);
    if (x.requested_by !== me.n && !owner) return json({ error: "This export belongs to someone else." }, 403);
    if (x.status === "Pending") return json({ error: "Harrison hasn't approved this export yet." }, 403);
    if (x.status === "Denied") return json({ error: "Harrison didn't approve this export." }, 403);
    if (x.used_at) return json({ error: "This export was already downloaded. Request a new one if you need it again." }, 410);
    if (x.expires_at && x.expires_at < now) return json({ error: "This export link expired. Request a new one." }, 410);
    const claim = await env.DB.prepare("UPDATE export_requests SET used_at = ?, status = 'Downloaded' WHERE id = ? AND used_at IS NULL").bind(now, id).run();
    if (!claim.meta.changes) return json({ error: "This export was already downloaded." }, 410);
    const rows = await exportRows(env, me, x.kind, JSON.parse(x.ids || "[]"));
    const name = `chargesecured-${x.kind}-${todayET()}.csv`;
    return new Response(csvFor(x.kind, rows), { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${name}"`, "cache-control": "no-store" } });
  }
  return json({ error: "Not found" }, 404);
}
async function exportSlackAction(env, origin, payload, who, act) {
  const say = (text, replace) => payload.response_url && fetch(payload.response_url, { method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify(replace ? { replace_original: true, text, blocks: [...(payload.message && payload.message.blocks || []).filter(b => b.block_id !== "exp"), { type: "context", elements: [{ type: "mrkdwn", text }] }] } : { response_type: "ephemeral", replace_original: false, text }) }).catch(() => {});
  if (who !== ownerName()) return say("Only Harrison can approve exports.");
  try {
    const x = await decideExport(env, origin, Number(act.value), act.action_id === "exp_approve", who, "");
    await say(act.action_id === "exp_approve" ? `✅ *Approved.* ${x.requested_by} can download it once in the next ${EXPORT_HOURS} hours.` : `🚫 *Denied.* ${x.requested_by} has been told.`, true);
  } catch (e) { await say(e.message); }
}
/* ============================================================================
 * V15 — Jared is the admin for all documents.
 *  - Jared (anyone with Legal expertise) can open and download every file.
 *  - Signed Agreements are visible and downloadable only by Jared and Harrison. Members who get something
 *    signed see that it was filed, not the agreement.
 *  - Jared can remove approval from any Document Library item: it's suspended and hidden from everyone
 *    except Jared and Harrison until he reinstates it.
 * ========================================================================== */
const docAdmin = (me) => isApprover(me);
const canSeeRestricted = (me) => docAdmin(me) || isOwnerMe(me);

/* ---------- Signed Agreements: Jared and Harrison only ---------- */
KINDS.agreements.canRead = (me) => canSeeRestricted(me);
KINDS.agreements.readDenied = "Signed agreements are only visible to Jared.";
KINDS.agreements.canWrite = (me) => canSeeRestricted(me);
KINDS.agreements.denied = "Only Jared can change signed agreements.";
{
  const base = fileSignedAgreement;
  fileSignedAgreement = async (env, origin, doc, by, files) => {
    const before = doc.envelope_id ? await env.DB.prepare("SELECT id FROM agreements WHERE envelope_id = ?").bind(doc.envelope_id).first() : null;
    const id = await base(env, origin, doc, by, files);
    if (!before && env.SLACK_BOT_TOKEN) {
      const to = [...new Set([...legalApprovers()])].filter(n => TEAM_NAMES.includes(n));
      await dmTeam(env, to, {
        text: `Signed agreement filed: ${doc.title}`,
        blocks: [
          { type: "section", text: { type: "mrkdwn", text: `✍️ *Signed agreement filed:* ${mrk(doc.title || "Agreement")}\nFrom ${mrk(doc.owner || by || "the team")}${files ? " · signed copy attached" : ""}. Only you (and Harrison) can see it.` } },
          { type: "actions", elements: [{ type: "button", style: "primary", text: { type: "plain_text", text: "Open in CRM" }, url: `${origin}/#agreements/${id}` }] },
        ],
      }).catch(() => {});
    }
    return id;
  };
}
// Members filing a signed document: it goes to Jared, and they don't get taken into the private tab.
ACTIONS.documents.file_agreement = { create: async (env, url, kind, current, me) => {
  const files = await signedCopyFromDocuSign(env, url.origin, current);
  const id = await fileSignedAgreement(env, url.origin, current, me.n, files);
  if (!canSeeRestricted(me)) return json({ row: await env.DB.prepare("SELECT * FROM documents WHERE id = ?").bind(current.id).first(), filedPrivately: true });
  return json({ created: { kind: "agreements", row: await env.DB.prepare("SELECT * FROM agreements WHERE id = ?").bind(id).first() } });
} };
// Marking a document Signed by hand files it too.
{
  const prev = HOOKS.documents;
  HOOKS.documents = async (env, url, kind, row, current, me) => {
    const res = prev ? await prev(env, url, kind, row, current, me) : { row, out: {} };
    const r = res.row || row;
    if (/^signed$/i.test(r.status || "") && (!current || !/^signed$/i.test(current.status || ""))) {
      try { await fileSignedAgreement(env, url.origin, r, me.n, await signedCopyFromDocuSign(env, url.origin, r)); (res.out = res.out || {}).filed = true; } catch {}
    }
    return { row: r, out: res.out || {} };
  };
}

/* ---------- Library: Jared can suspend (remove approval) and reinstate any document ---------- */
const SUSPENDED = "Suspended";
{
  const k = KINDS.library;
  k.sections = k.sections.map(([t, fs]) => [t, fs.map(f => {
    if (f.k === "status") return { ...f, o: [...new Set([...f.o, SUSPENDED])] };
    if (f.k === "approval") return { ...f, l: "Jared's approval", o: [...new Set([...f.o, SUSPENDED])] };
    return f;
  })]);
  k.stages = [...new Set([...(k.stages || []), SUSPENDED])];
  k.visible = (r, me) => r.approval !== SUSPENDED || canSeeRestricted(me);
  k.actions = [...k.actions.filter(a => !["approve", "send_back", "suspend"].includes(a.id)),
    { id: "approve", label: "Approve ✓", primary: true, done: "Approved — it's available to the team" },
    { id: "send_back", label: "Send back", confirm: "Send {name} back without approving it?", done: "Sent back" },
    { id: "suspend", label: "Remove approval (suspend)", confirm: "Suspend {name}? It disappears from the library for everyone except you and Harrison.", done: "Suspended — hidden from the library" }];
  finishKind(k);
  ACTIONS.library.approve = { ...ACTIONS.library.approve, allowed: (me) => docAdmin(me), denied: "Only Jared can approve documents." };
  ACTIONS.library.suspend = { allowed: (me) => docAdmin(me), denied: "Only Jared can suspend documents.",
    set: () => ({ approval: SUSPENDED, status: SUSPENDED, approved_by: null, approved_at: null }), notifyOwner: "suspended" };
}
{
  // Keep a suspension in place even on documents that don't normally need approval.
  const prev = HOOKS.library;
  HOOKS.library = async (env, url, kind, row, current, me) => {
    if (row.approval === SUSPENDED || (current && current.approval === SUSPENDED && !docAdmin(me))) {
      if (current && current.approval === SUSPENDED && row.approval !== SUSPENDED && !docAdmin(me)) {
        await env.DB.prepare("UPDATE doc_library SET approval = ?, status = ? WHERE id = ?").bind(SUSPENDED, SUSPENDED, row.id).run();
        row.approval = SUSPENDED; row.status = SUSPENDED;
      }
      return { row, out: {} };
    }
    return prev(env, url, kind, row, current, me);
  };
}
{
  const base = tellOwnerOfApproval;
  tellOwnerOfApproval = async (env, url, kind, kindKey, row, me, verb) => {
    if (verb !== "suspended") return base(env, url, kind, kindKey, row, me, verb);
    const to = [...new Set([row.owner, row.added_by].filter(n => n && n !== me.n && TEAM_NAMES.includes(n)))];
    if (!to.length || !env.SLACK_BOT_TOKEN) return;
    await dmTeam(env, to, { text: `${me.n} suspended ${row[kind.title]}`, blocks: [{ type: "section", text: { type: "mrkdwn", text: `⛔ *${mrk(me.n)} removed approval from:* ${mrk(row[kind.title] || "Untitled")}\nIt's hidden from the Document Library until he reinstates it.` } }] }).catch(() => {});
  };
}

/* ---------- Files: Jared can open everything; agreements and suspended docs stay private ---------- */
{
  const base = fileAccess;
  fileAccess = async (env, me, id) => {
    const like = `%"id":${Number(id)},%`;
    const ag = await env.DB.prepare("SELECT id FROM agreements WHERE files LIKE ?").bind(like).first().catch(() => null);
    if (ag && !canSeeRestricted(me)) return "Signed agreements are only available to Jared.";
    const sus = await env.DB.prepare("SELECT id FROM doc_library WHERE files LIKE ? AND approval = ?").bind(like, SUSPENDED).first().catch(() => null);
    if (sus && !canSeeRestricted(me)) return "This document has been suspended.";
    if (docAdmin(me) || (ag && canSeeRestricted(me))) return null;
    return base(env, me, id);
  };
}
/* ============================================================================
 * V16 — DocuSign sign-in that finds the right environment by itself.
 * Values are trimmed (pasted keys often carry a stray space or line break), both the demo and live
 * environments are tried, and errors say exactly what's missing or unrecognized.
 * ========================================================================== */
const dsVal = (env, k) => String(env[k] || "").trim().replace(/^["']|["']$/g, "");
dsReady = (env) => !!(dsVal(env, "DOCUSIGN_INTEGRATION_KEY") && dsVal(env, "DOCUSIGN_USER_ID") && dsVal(env, "DOCUSIGN_PRIVATE_KEY"));
const dsMissing = (env) => ["DOCUSIGN_INTEGRATION_KEY", "DOCUSIGN_USER_ID", "DOCUSIGN_PRIVATE_KEY"].filter(k => !dsVal(env, k));
let dsHostFound = null;
docusignAuth = async (env, origin) => {
  if (dsAuth && dsAuth.exp > Date.now() + 60000) return dsAuth;
  const missing = dsMissing(env);
  if (missing.length) throw new Error(`DocuSign is missing ${missing.join(", ")} on the ccidentify-crm Worker`);
  const key = dsVal(env, "DOCUSIGN_INTEGRATION_KEY"), user = dsVal(env, "DOCUSIGN_USER_ID");
  const pem = dsVal(env, "DOCUSIGN_PRIVATE_KEY").replace(/\\n/g, "\n");
  const preferred = /prod|live/i.test(dsVal(env, "DOCUSIGN_ENV")) ? "account.docusign.com" : "account-d.docusign.com";
  const hosts = [...new Set([dsHostFound, preferred, preferred === "account.docusign.com" ? "account-d.docusign.com" : "account.docusign.com"].filter(Boolean))];
  const seen = [];
  for (const host of hosts) {
    const now = Math.floor(Date.now() / 1000);
    let assertion;
    try { assertion = await signJwt(pem, { iss: key, sub: user, aud: host, iat: now, exp: now + 3600, scope: "signature impersonation" }); }
    catch { throw new Error("DOCUSIGN_PRIVATE_KEY isn't a valid RSA private key. Paste the whole key from Generate RSA, including the BEGIN and END lines"); }
    const r = await fetch(`https://${host}/oauth/token`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }) });
    const d = await r.json().catch(() => ({}));
    const where = host === "account.docusign.com" ? "live" : "demo";
    if (d.error === "issuer_not_found" || d.error === "invalid_client" || /issuer_not_found|invalid_client/i.test(d.error_description || "")) { seen.push(where); continue; }
    if (/user_not_found/i.test(d.error_description || "")) throw new Error(`DocuSign doesn't know that User ID in the ${where} account. DOCUSIGN_USER_ID must be "User ID" (not "API Account ID") from the Apps and Keys page of the account where the app lives`);
    if (/no_valid_keys_or_signatures/i.test(d.error_description || "")) throw new Error(`The private key doesn't match the app's RSA key (${where}). Generate a new RSA key in DocuSign and paste it into DOCUSIGN_PRIVATE_KEY`);
    if (d.error === "consent_required") {
      throw new Error(`DocuSign needs a one-time approval. Open https://${host}/oauth/auth?response_type=code&scope=signature%20impersonation&client_id=${key}&redirect_uri=${encodeURIComponent(origin + "/")} while signed in to DocuSign, click Accept, then try again`);
    }
    const desc = String(d.error_description || "");
    if (/no_valid_keys_or_signatures/i.test(desc) || /signature/i.test(desc)) {
      throw new Error(`DocuSign found the app (${where} environment) but the private key doesn't match it. Put the RSA private key currently listed on the app into DOCUSIGN_PRIVATE_KEY (generate a new one if unsure)`);
    }
    if (d.error === "user_not_found" || /user/i.test(desc)) {
      throw new Error(`DocuSign found the app (${where} environment) but not the user. DOCUSIGN_USER_ID must be the "User ID" from that same account's Apps and Keys page`);
    }
    if (d.error === "invalid_grant") throw new Error(`DocuSign found the app (${where} environment) but refused the sign-in: ${desc || d.error}`);
    if (!d.access_token) throw new Error(`DocuSign sign-in failed (${where}): ${d.error_description || d.error || r.status}`);
    const u = await (await fetch(`https://${host}/oauth/userinfo`, { headers: { authorization: `Bearer ${d.access_token}` } })).json();
    const want = dsVal(env, "DOCUSIGN_ACCOUNT_ID");
    const acct = (u.accounts || []).find(a => a.account_id === want) || (u.accounts || []).find(a => a.is_default) || (u.accounts || [])[0];
    if (!acct) throw new Error("DocuSign signed in but found no account for this user");
    dsHostFound = host;
    dsAuth = { token: d.access_token, base: acct.base_uri, account: acct.account_id, exp: Date.now() + (d.expires_in || 3600) * 1000, env: where };
    return dsAuth;
  }
  throw new Error(`DocuSign doesn't recognize the Integration Key in the ${seen.join(" or the ")} environment. DOCUSIGN_INTEGRATION_KEY must be the app's "Integration Key" (it looks like 1a2b3c4d-5e6f-7a8b-9c0d-1e2f3a4b5c6d). If the app was made on your live account, it needs DocuSign's Go-Live review first`);
};
/* ============================================================================
 * V17 — DocuSign self-check (Harrison only): /api/v2/x/docusign-check
 * Shows which DocuSign values look right and what DocuSign itself says, without revealing any secret.
 * ========================================================================== */
const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function dsExplain(d, where) {
  const e = d.error || "", desc = d.error_description || "";
  if (e === "user_not_found" || /user/i.test(desc) && /not.?found/i.test(desc)) return `DocuSign doesn't know that User ID in the ${where} account. Copy "User ID" (not "API Account ID") from the Apps and Keys page of the account where the app lives`;
  if (/issuer_not_found|invalid_client/i.test(desc) || /issuer_not_found|invalid_client/i.test(e)) return `DocuSign doesn't recognize the Integration Key in the ${where} environment. Copy "Integration Key" from the top of the app's page in Apps and Keys into DOCUSIGN_INTEGRATION_KEY`;
  if (/no_valid_keys_or_signatures/i.test(desc) || /no_valid_keys_or_signatures/i.test(e)) return `The private key doesn't match the app's RSA key. Paste the newest key from Generate RSA into DOCUSIGN_PRIVATE_KEY (delete the old keys in DocuSign if unsure)`;
  if (e === "invalid_grant") return `DocuSign rejected the sign-in (${desc || e}). Usually the User ID or the private key — run the DocuSign check`;
  return `DocuSign sign-in failed (${where}): ${desc || e}`;
}
// Replace the user/key branch with the precise explanation.
{
  const base = docusignAuth;
  docusignAuth = async (env, origin) => {
    try { return await base(env, origin); }
    catch (err) {
      if (!/found the app .* but not the user/.test(err.message)) throw err;
      const host = dsHostFound || (/prod|live/i.test(dsVal(env, "DOCUSIGN_ENV")) ? "account.docusign.com" : "account-d.docusign.com");
      const r = await dsTryHost(env, host); throw new Error(dsExplain(r.body, r.where) + ". Details: ccidentify.com/api/v2/x/docusign-check");
    }
  };
}
async function dsTryHost(env, host) {
  const now = Math.floor(Date.now() / 1000), where = host === "account.docusign.com" ? "live" : "demo";
  let assertion;
  try { assertion = await signJwt(dsVal(env, "DOCUSIGN_PRIVATE_KEY").replace(/\\n/g, "\n"), { iss: dsVal(env, "DOCUSIGN_INTEGRATION_KEY"), sub: dsVal(env, "DOCUSIGN_USER_ID"), aud: host, iat: now, exp: now + 3600, scope: "signature impersonation" }); }
  catch (e) { return { where, host, body: { error: "bad_private_key", error_description: "the private key couldn't be read" } }; }
  const r = await fetch(`https://${host}/oauth/token`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }) });
  return { where, host, status: r.status, body: await r.json().catch(() => ({ error: "http_" + r.status })) };
}
async function docusignCheck(env, origin) {
  const v = (k) => dsVal(env, k), pem = v("DOCUSIGN_PRIVATE_KEY").replace(/\\n/g, "\n");
  let keyReadable = false; try { await signJwt(pem, { t: 1 }); keyReadable = true; } catch {}
  const out = {
    integration_key: { present: !!v("DOCUSIGN_INTEGRATION_KEY"), looks_right: GUID.test(v("DOCUSIGN_INTEGRATION_KEY")) },
    user_id: { present: !!v("DOCUSIGN_USER_ID"), looks_right: GUID.test(v("DOCUSIGN_USER_ID")), same_as_account_id: !!v("DOCUSIGN_USER_ID") && v("DOCUSIGN_USER_ID") === v("DOCUSIGN_ACCOUNT_ID"), same_as_integration_key: !!v("DOCUSIGN_USER_ID") && v("DOCUSIGN_USER_ID") === v("DOCUSIGN_INTEGRATION_KEY") },
    account_id: { present: !!v("DOCUSIGN_ACCOUNT_ID"), looks_right: GUID.test(v("DOCUSIGN_ACCOUNT_ID")) },
    private_key: { present: !!pem, kind: /BEGIN RSA PRIVATE KEY/.test(pem) ? "RSA private key" : /BEGIN PRIVATE KEY/.test(pem) ? "PKCS8 private key" : /BEGIN PUBLIC KEY/.test(pem) ? "PUBLIC key (wrong — use the private one)" : "not a PEM key", readable: keyReadable },
    docusign_env_setting: v("DOCUSIGN_ENV") || "(not set)",
    docusign_says: {},
  };
  for (const host of ["account-d.docusign.com", "account.docusign.com"]) {
    const r = await dsTryHost(env, host);
    out.docusign_says[r.where] = r.body.access_token ? "signed in ✓" : r.body.error === "consent_required" ? "app and user OK — needs the one-time approval (consent)" : `${r.body.error || "error"}${r.body.error_description ? ": " + r.body.error_description : ""}`;
    if (r.body.error === "consent_required") out.consent_link = `https://${host}/oauth/auth?response_type=code&scope=signature%20impersonation&client_id=${v("DOCUSIGN_INTEGRATION_KEY")}&redirect_uri=${encodeURIComponent(origin + "/")}`;
  }
  const tips = [];
  if (!out.integration_key.looks_right) tips.push("DOCUSIGN_INTEGRATION_KEY should be the app's Integration Key (8-4-4-4-12 letters/numbers).");
  if (!out.user_id.looks_right) tips.push("DOCUSIGN_USER_ID should be the long 'User ID' code under My Account Information (not your email, not the short account number).");
  if (out.user_id.same_as_account_id) tips.push("DOCUSIGN_USER_ID is the same as DOCUSIGN_ACCOUNT_ID — you've pasted the API Account ID into both. Use 'User ID' for DOCUSIGN_USER_ID.");
  if (out.user_id.same_as_integration_key) tips.push("DOCUSIGN_USER_ID is the same as the Integration Key — use 'User ID' from My Account Information.");
  if (!out.private_key.readable) tips.push(`DOCUSIGN_PRIVATE_KEY can't be read (${out.private_key.kind}). Paste the whole private key from Generate RSA, BEGIN and END lines included.`);
  for (const [where, said] of Object.entries(out.docusign_says)) {
    if (/no_valid_keys_or_signatures/.test(said)) tips.push(`${where}: the private key doesn't match the app — paste the newest key from Generate RSA.`);
    if (/user_not_found/.test(said)) tips.push(`${where}: DocuSign doesn't know that User ID in this environment.`);
    if (/issuer_not_found|invalid_client/.test(said)) tips.push(`${where}: DocuSign doesn't recognize the Integration Key here.`);
  }
  out.what_to_fix = tips.length ? tips : ["Everything looks right." + (out.consent_link ? " Open consent_link while signed in to DocuSign and click Accept." : "")];
  return out;
}
/* ---------- Team access: Harrison adds people and resets passwords ----------
 * New members get a temporary password shown once to Harrison; they pick their own at first sign-in.
 * A member whose Active is "No" can't sign in, even with the team passcode. */
let teamAccessReady = false;
async function ensureTeamAccess(env) {
  if (teamAccessReady) return;
  await ensureV6(env);
  const { results } = await env.DB.prepare("PRAGMA table_info(directory)").all();
  const have = new Set(results.map(c => c.name));
  for (const c of ["password_hash", "must_change"]) {
    if (!have.has(c)) { try { await env.DB.prepare(`ALTER TABLE directory ADD COLUMN ${c} TEXT`).run(); } catch {} }
  }
  teamAccessReady = true;
}
const TEMP_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
function tempPassword() {
  const b = crypto.getRandomValues(new Uint8Array(12));
  const s = Array.from(b, x => TEMP_ALPHABET[x % TEMP_ALPHABET.length]).join("");
  return `${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8, 12)}`;
}
function teamEmailOk(env, email) {
  const allow = (env.TEAM_EMAILS || "").split(",").map(s => s.trim().toLowerCase()).filter(Boolean);
  const domain = (env.ALLOWED_DOMAIN || "chargesecured.com").toLowerCase();
  return /^[^@\s]+@[^@\s]+$/.test(email) && (allow.length ? allow.includes(email) : email.endsWith("@" + domain));
}
async function directoryRowByEmail(env, email) {
  try { return await env.DB.prepare("SELECT * FROM directory WHERE lower(email) = lower(?) ORDER BY id LIMIT 1").bind(email).first(); }
  catch { return null; }
}
const memberView = (r, lastSeen) => ({
  id: r.id, name: r.name || "", full_name: r.full_name || "", title: r.title || "", email: r.email || "",
  role: r.role || "Member", active: !/^no$/i.test(r.active || ""), color: r.color || "",
  signin: /^no$/i.test(r.active || "") ? "off" : !r.email ? "no_email" : !r.password_hash ? "passcode" : /^yes$/i.test(r.must_change || "") ? "temporary" : "own",
  last_seen: lastSeen || null,
});
async function teamRoutes(req, env, me, p) {
  if (!isOwnerMe(me)) return json({ error: "Only Harrison can manage team access." }, 403);
  await ensureTeamAccess(env);
  const now = new Date().toISOString();
  const log = (id, text) => env.DB.prepare(`INSERT INTO directory_activity (directory_id, "by", at, text) VALUES (?, ?, ?, ?)`).bind(id, me.n, now, text);
  const done = async () => { teamLoadedAt = 0; await loadTeam(env, true); };

  if (!p[1] && req.method === "GET") {
    const { results } = await env.DB.prepare("SELECT * FROM directory ORDER BY lower(name)").all();
    const seen = await env.DB.prepare("SELECT person, MAX(day) AS day FROM usage GROUP BY person").all().catch(() => ({ results: [] }));
    const last = Object.fromEntries((seen.results || []).map(x => [x.person, x.day]));
    return json({ items: results.filter(r => r.name).map(r => memberView(r, last[r.name])) });
  }

  if (!p[1] && req.method === "POST") {
    const b = await req.json().catch(() => ({}));
    const name = String(b.name || "").trim().slice(0, 40), email = String(b.email || "").trim().toLowerCase();
    const full = String(b.full_name || "").trim().slice(0, 120), title = String(b.title || "").trim().slice(0, 120);
    const role = b.role === "Admin" ? "Admin" : "Member";
    if (!name) return json({ error: "Add the name they'll go by in the CRM." }, 400);
    if (!teamEmailOk(env, email)) return json({ error: `Use their @${(env.ALLOWED_DOMAIN || "chargesecured.com").toLowerCase()} work email.` }, 400);
    const { results } = await env.DB.prepare("SELECT id, name, email FROM directory").all();
    if (results.some(r => String(r.email || "").toLowerCase() === email)) return json({ error: "Someone in the directory already has that email. Use Reset password instead." }, 409);
    if (results.some(r => String(r.name || "").toLowerCase() === name.toLowerCase())) return json({ error: `Someone already goes by "${name}" in the CRM. Add a last initial so it's clear who's who.` }, 409);
    const temp = tempPassword(), color = PALETTE[results.length % PALETTE.length];
    const ins = await env.DB.prepare(`INSERT INTO directory (name, full_name, title, email, role, active, color, password_hash, must_change, added_by, created_at, updated_by, updated_at)
      VALUES (?, ?, ?, ?, ?, 'Yes', ?, ?, 'Yes', ?, ?, ?, ?)`).bind(name, full || null, title || null, email, role, color, await hashPw(temp), me.n, now, me.n, now).run();
    const id = ins.meta.last_row_id;
    await log(id, `Added ${name} with a temporary password`).run();
    await done();
    const row = await env.DB.prepare("SELECT * FROM directory WHERE id = ?").bind(id).first();
    return json({ member: memberView(row), temp_password: temp });
  }

  const id = Number(p[1]);
  const row = id ? await env.DB.prepare("SELECT * FROM directory WHERE id = ?").bind(id).first() : null;
  if (!row) return json({ error: "That team member is no longer in the directory." }, 404);

  if (p[2] === "reset" && req.method === "POST") {
    const b = await req.json().catch(() => ({}));
    let email = String(row.email || "").trim().toLowerCase();
    if (!email) {
      email = String(b.email || "").trim().toLowerCase();
      if (!teamEmailOk(env, email)) return json({ error: `Add ${row.name}'s @${(env.ALLOWED_DOMAIN || "chargesecured.com").toLowerCase()} work email.` }, 400);
      const taken = await env.DB.prepare("SELECT id FROM directory WHERE lower(email) = ? AND id != ?").bind(email, id).first();
      if (taken) return json({ error: "Someone else in the directory already has that email." }, 409);
    }
    const temp = tempPassword();
    await env.DB.batch([
      env.DB.prepare("UPDATE directory SET email = ?, password_hash = ?, must_change = 'Yes', updated_by = ?, updated_at = ? WHERE id = ?").bind(email, await hashPw(temp), me.n, now, id),
      log(id, "Password reset to a temporary one"),
    ]);
    if (!row.email) await done();
    const fresh = await env.DB.prepare("SELECT * FROM directory WHERE id = ?").bind(id).first();
    return json({ member: memberView(fresh), temp_password: temp });
  }

  if (p[2] === "active" && req.method === "POST") {
    const b = await req.json().catch(() => ({}));
    const on = !!b.active;
    if (!on && (row.name === me.n || String(row.email || "").toLowerCase() === String(me.e).toLowerCase())) return json({ error: "You can't turn off your own access." }, 400);
    await env.DB.batch([
      env.DB.prepare("UPDATE directory SET active = ?, updated_by = ?, updated_at = ? WHERE id = ?").bind(on ? "Yes" : "No", me.n, now, id),
      log(id, on ? "Access turned back on" : "Access turned off"),
    ]);
    await done();
    const fresh = await env.DB.prepare("SELECT * FROM directory WHERE id = ?").bind(id).first();
    return json({ member: memberView(fresh) });
  }
  return json({ error: "Not found" }, 404);
}

/* Browser side of Team access. Injected into the app's main script, so it shares its helpers (S, api, modal, toast, esc, $). */
function teamAccessClient() {
  document.head.insertAdjacentHTML("beforeend", `<style>
.ta-box{width:min(760px,100%)}
.ta-head{display:flex;align-items:flex-start;gap:12px}
.ta-head .btn{margin-left:auto}
.ta-list{border:1px solid var(--line);border-radius:8px;max-height:min(56vh,520px);overflow-y:auto}
.ta-row{display:grid;grid-template-columns:minmax(0,1fr) 168px 236px;gap:12px;align-items:center;padding:10px 14px;border-bottom:1px solid var(--line)}
.ta-row:last-child{border-bottom:0}
.ta-who{display:flex;align-items:center;gap:10px;min-width:0}
.ta-who b{font-weight:500;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ta-who small{display:block;color:var(--muted);font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ta-who small.ta-email{white-space:normal;overflow-wrap:anywhere}
.ta-who .av{width:28px;height:28px;font-size:11px}
.ta-row.off .ta-who{opacity:.55}
.ta-state{font-size:12.5px;color:var(--muted);line-height:1.35}
.ta-state b{display:inline-flex;align-items:center;gap:6px;font-weight:500;color:var(--text)}
.ta-state b::before{content:"";width:6px;height:6px;border-radius:50%;background:var(--faint)}
.ta-state[data-s="own"] b::before{background:var(--green)}
.ta-state[data-s="temporary"] b::before{background:var(--amber)}
.ta-state[data-s="off"] b::before{background:var(--red)}
.ta-acts{display:flex;gap:6px;justify-content:flex-end}
.ta-cred{border:1px solid var(--line);border-radius:8px;background:var(--sunk);padding:14px 16px;display:grid;grid-template-columns:auto 1fr;gap:8px 16px;font-size:13.5px}
.ta-cred span{color:var(--muted)}
.ta-cred code{font:500 15px/1.3 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.04em}
.ta-note{font-size:12.5px;color:var(--muted);margin:0}
.btn.ta-arm{background:var(--red);border-color:var(--red);color:#fff}
.ta-search{height:34px}
.ta-group{padding:7px 14px;font-size:12px;font-weight:600;color:var(--text);background:var(--sunk);border-bottom:1px solid var(--line);position:sticky;top:0;z-index:1;display:flex;gap:8px;align-items:baseline}
.ta-group small{font-weight:400;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.ta-row.flash{animation:taflash 2.6s ease-out}
@keyframes taflash{0%,35%{background:var(--blue-soft)}100%{background:transparent}}
.ta-err{color:var(--red);font-size:12px;font-weight:400}
.ta-err:empty{display:none}
.modal-box label.bad .input{border-color:var(--red)}
.ta-pw{position:relative;display:block}
.ta-pw .input{padding-right:64px}
.ta-show{position:absolute;right:4px;top:50%;transform:translateY(-50%);height:28px;padding:0 10px;font-size:12.5px}
.ta-checks{display:flex;gap:16px;font-size:12.5px;color:var(--muted);margin-top:-2px}
.ta-checks span::before{content:"";display:inline-block;width:7px;height:7px;border-radius:50%;border:1.5px solid var(--faint);margin-right:6px;vertical-align:1px}
.ta-checks span.ok{color:var(--green)}
.ta-checks span.ok::before{background:var(--green);border-color:var(--green)}
@media (max-width:640px){.ta-row{grid-template-columns:1fr;gap:6px}.ta-acts{justify-content:flex-start}.ta-group small{display:none}}
</style>`);
  const SIGNIN = {
    own: ["Own password", "Signs in with their own password"],
    temporary: ["Temporary password", "Will pick their own at next sign-in"],
    passcode: ["Team passcode", "No personal password yet"],
    no_email: ["Team passcode", "No work email on file"],
    off: ["Turned off", "Can't sign in"],
  };
  const seenLabel = (d) => d ? `Last active ${fmtDate(d)}` : "Not active yet";
  const welcome = (m, pw) => `Hi ${m.name}, you're set up on the ChargeSecured CRM.\n\nSign in at ${location.origin}\nEmail: ${m.email}\nTemporary password: ${pw}\n\nYou'll be asked to choose your own password right after you sign in.`;
  const copy = async (text, done) => { try { await navigator.clipboard.writeText(text); toast(done); } catch { toast("Couldn't copy. Select the text and copy it.", true); } };

  function showCredentials(m, pw, isNew) {
    modal(`<h2>${isNew ? `${esc(m.name)} is set up` : `New password for ${esc(m.name)}`}</h2>
      <p class="m-sub">Share these with ${esc(m.name)}. This password is shown only once; they'll choose their own when they sign in.</p>
      <div class="ta-cred"><span>Sign in at</span><b>${esc(location.host)}</b><span>Email</span><b>${esc(m.email)}</b><span>Password</span><code data-pw>${esc(pw)}</code></div>
      <div class="m-foot">${isNew ? `<button class="btn ghost" data-another style="margin-right:auto">Add another</button>` : ""}<button class="btn ghost" data-done>Done</button><button class="btn" data-copy-pw>Copy password</button><button class="btn primary" data-copy-msg>Copy welcome message</button></div>`, (box) => {
      $("[data-copy-pw]", box).onclick = () => copy(pw, "Password copied");
      $("[data-copy-msg]", box).onclick = (e) => { copy(welcome(m, pw), "Welcome message copied. Paste it in Slack or a text."); e.currentTarget.textContent = "Copied"; };
      $("[data-done]", box).onclick = () => openTeamAccess(m.id);
      const another = $("[data-another]", box);
      if (another) another.onclick = () => openAddMember();
    });
  }
  // Field errors show under the field, not in a toast.
  const fieldErr = (box, k, msg) => {
    const input = $(`[data-k="${k}"]`, box), label = input.closest("label");
    let el = $(".ta-err", label);
    if (!el) { label.insertAdjacentHTML("beforeend", `<span class="ta-err"></span>`); el = $(".ta-err", label); }
    el.textContent = msg || ""; label.classList.toggle("bad", !!msg);
    if (msg) input.focus();
    return !!msg;
  };
  const clearErrs = (box) => $$(".ta-err", box).forEach(e => { e.textContent = ""; e.closest("label").classList.remove("bad"); });
  const emailProblem = (email, people, selfId) => {
    const domain = String(S.me.email).split("@")[1] || "chargesecured.com";
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return "Enter a full email address.";
    if (!email.endsWith("@" + domain)) return `Use their @${domain} work email.`;
    const dupe = people.find(p => p.id !== selfId && p.email && p.email.toLowerCase() === email);
    if (dupe) return `${dupe.name} already uses this email.`;
    return "";
  };
  let PEOPLE = [];

  function openAddMember() {
    modal(`<h2>Add a team member</h2><p class="m-sub">They'll get a temporary password to sign in with, and show up everywhere the team is listed.</p>
      <div class="m-grid">
        <label>Full name<input class="input" data-k="full_name" placeholder="Alex Rivera" autocomplete="off" autofocus></label>
        <label><span>Title <span class="faint">(optional)</span></span><input class="input" data-k="title" placeholder="Account Executive" autocomplete="off"></label>
        <label>Work email<input class="input" type="email" data-k="email" placeholder="alex@chargesecured.com" autocomplete="off"></label>
        <label>Shown in the CRM as<input class="input" data-k="name" placeholder="Alex" autocomplete="off"></label>
        <label class="m-w2">Access<select class="input" data-k="role"><option value="Member">Member: works in the CRM</option><option value="Admin">Admin: also edits the Company Directory and opens files</option></select></label>
      </div>
      <div class="m-foot"><button class="btn ghost" data-back>Back</button><button class="btn primary" data-save>Add and create password</button></div>`, (box) => {
      const v = (k) => $(`[data-k="${k}"]`, box).value.trim();
      const email = $('[data-k="email"]', box), name = $('[data-k="name"]', box), full = $('[data-k="full_name"]', box);
      // Fill the short name and email from the full name until Harrison edits them himself.
      const domain = (String(S.me.email).split("@")[1] || "chargesecured.com");
      full.addEventListener("input", () => {
        const first = full.value.trim().split(/\s+/)[0] || "";
        if (!name.dataset.touched) name.value = first;
        if (!email.dataset.touched) email.value = first ? `${first.toLowerCase().replace(/[^a-z0-9.-]/g, "")}@${domain}` : "";
      });
      name.addEventListener("input", () => { name.dataset.touched = "1"; });
      email.addEventListener("input", () => { email.dataset.touched = "1"; });
      $("[data-back]", box).onclick = () => openTeamAccess();
      const save = $("[data-save]", box);
      box.addEventListener("input", (e) => { const l = e.target.closest("label.bad"); if (l) { l.classList.remove("bad"); $(".ta-err", l).textContent = ""; } });
      save.onclick = async () => {
        clearErrs(box);
        const short = v("name") || v("full_name").split(/\s+/)[0], mail = v("email").toLowerCase();
        if (!v("full_name") && !short) return fieldErr(box, "full_name", "Add their name.");
        if (fieldErr(box, "email", emailProblem(mail, PEOPLE))) return;
        const same = PEOPLE.find(p => p.name.toLowerCase() === short.toLowerCase());
        if (same) { const ini = (v("full_name").split(/\s+/)[1] || "").charAt(0).toUpperCase(); return fieldErr(box, "name", `${same.name} is taken. Add a last initial${ini ? `, like ${short} ${ini}` : ""}.`); }
        save.disabled = true; save.textContent = "Adding…";
        try {
          const r = await api("POST", "/api/v2/x/team", { name: short, full_name: v("full_name"), email: mail, title: v("title"), role: v("role") });
          PEOPLE.push(r.member);
          showCredentials(r.member, r.temp_password, true);
          if (typeof refresh === "function") refresh(true);
        } catch (e) {
          const msg = (e && e.message) || "";
          if (/email/i.test(msg)) fieldErr(box, "email", msg); else if (/goes by/i.test(msg)) fieldErr(box, "name", msg); else fail(e);
          save.disabled = false; save.textContent = "Add and create password";
        }
      };
      box.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.tagName === "INPUT") save.click(); });
    });
  }

  function setUpSignIn(m) {
    modal(`<h2>Set up sign-in for ${esc(m.name)}</h2><p class="m-sub">Add their work email and they'll get a temporary password.</p>
      <label class="m-w2">Work email<input class="input" type="email" data-k="email" value="${esc(m.name.toLowerCase().replace(/[^a-z0-9.-]/g, ""))}@${esc(String(S.me.email).split("@")[1] || "chargesecured.com")}" autocomplete="off"></label>
      <div class="m-foot"><button class="btn ghost" data-back>Back</button><button class="btn primary" data-save>Create password</button></div>`, (box) => {
      $("[data-back]", box).onclick = () => openTeamAccess();
      const save = $("[data-save]", box);
      const input = $('[data-k="email"]', box);
      setTimeout(() => { input.focus(); input.setSelectionRange(0, input.value.indexOf("@")); }, 30);
      save.onclick = async () => {
        clearErrs(box);
        const mail = input.value.trim().toLowerCase();
        if (fieldErr(box, "email", emailProblem(mail, PEOPLE, m.id))) return;
        save.disabled = true;
        try { const r = await api("POST", `/api/v2/x/team/${m.id}/reset`, { email: mail }); showCredentials(r.member, r.temp_password, true); }
        catch (e) { if (/email/i.test((e && e.message) || "")) fieldErr(box, "email", e.message); else fail(e); save.disabled = false; }
      };
      box.addEventListener("keydown", (e) => { if (e.key === "Enter") save.click(); });
    });
  }
  // Risky buttons ask once more in place ("Click to confirm") instead of a browser pop-up.
  function armed(btn, label) {
    if (btn.dataset.armed) return true;
    const was = btn.textContent;
    btn.dataset.armed = "1"; btn.textContent = label; btn.classList.add("ta-arm");
    setTimeout(() => { if (btn.isConnected) { delete btn.dataset.armed; btn.textContent = was; btn.classList.remove("ta-arm"); } }, 3500);
    return false;
  }
  async function resetPassword(m, btn) {
    if (!m.email) return setUpSignIn(m);
    if (m.signin !== "passcode" && !armed(btn, "Confirm reset")) return;
    try { const r = await api("POST", `/api/v2/x/team/${m.id}/reset`); showCredentials(r.member, r.temp_password, false); }
    catch (e) { fail(e); }
  }
  async function setActive(m, on, btn) {
    if (!on && !armed(btn, "Confirm turn off")) return;
    try { await api("POST", `/api/v2/x/team/${m.id}/active`, { active: on }); toast(on ? `${m.name} can sign in again` : `${m.name}'s access is off`); openTeamAccess(m.id); if (typeof refresh === "function") refresh(true); }
    catch (e) { fail(e); }
  }

  const isMe = (m) => m.name === S.me.name || (m.email && m.email.toLowerCase() === String(S.me.email).toLowerCase());
  async function openTeamAccess(flashId) {
    let items;
    try { items = (await api("GET", "/api/v2/x/team")).items; } catch (e) { return fail(e); }
    PEOPLE = items;
    const on = items.filter(m => m.active), off = items.filter(m => !m.active);
    // People who still need something from Harrison come first.
    const GROUPS = [
      ["Not set up yet", "Still on the team passcode. Give them their own password.", m => m.active && (m.signin === "passcode" || m.signin === "no_email")],
      ["Waiting for first sign-in", "They'll choose their own password when they sign in.", m => m.signin === "temporary"],
      ["Set up", "Signing in with their own password.", m => m.signin === "own"],
      ["Turned off", "Can't sign in.", m => !m.active],
    ];
    const row = (m) => {
      const [label, hint] = SIGNIN[m.signin] || SIGNIN.passcode;
      const acts = !m.active ? `<button class="btn sm" data-on="${m.id}">Turn on</button>`
        : isMe(m) && typeof openPassword === "function" ? `<button class="btn sm" data-mine>Change my password</button>`
        : `<button class="btn sm" data-reset="${m.id}">${m.signin === "no_email" ? "Set up sign-in" : m.signin === "passcode" ? "Create password" : "Reset password"}</button>${isMe(m) ? "" : `<button class="btn sm ghost" data-off="${m.id}">Turn off</button>`}`;
      return `<div class="ta-row${m.active ? "" : " off"}${m.id === flashId ? " flash" : ""}" data-id="${m.id}">
        <div class="ta-who">${av(m.name)}<span style="min-width:0"><b>${esc(m.full_name || m.name)}${m.role === "Admin" ? ` <small style="display:inline;color:var(--blue)">Admin</small>` : ""}</b>${m.title ? `<small>${esc(m.title)}</small>` : ""}<small class="ta-email" title="${esc(m.email || "")}">${esc(m.email || "No email yet")}</small></span></div>
        <div class="ta-state" data-s="${m.signin}"><b>${label}</b><br>${esc(m.active ? seenLabel(m.last_seen) : hint)}</div>
        <div class="ta-acts">${acts}</div></div>`;
    };
    modal(`<div class="ta-head"><div><h2>Team access</h2><p class="m-sub" style="margin-top:4px">${items.filter(m => m.signin === "own").length} of ${on.length} set up with their own password${off.length ? ` · ${off.length} turned off` : ""}</p></div><button class="btn primary" data-add autofocus>Add member</button></div>
      ${items.length > 8 ? `<input class="input ta-search" type="search" placeholder="Find a person" data-find>` : ""}
      <div class="ta-list">${GROUPS.map(([h, hint, test]) => { const g = items.filter(test); return g.length ? `<div class="ta-sec"><div class="ta-group">${h} · ${g.length}<small>${hint}</small></div>${g.map(row).join("")}</div>` : ""; }).join("") || `<div class="ta-row"><span class="muted">No one in the directory yet. Click Add member to start.</span></div>`}</div>
      <p class="ta-note">Passwords are stored encrypted, so no one can see them. Reset gives a new temporary password and the old one stops working.</p>
      <div class="m-foot"><button class="btn" data-close>Close</button></div>`, (box) => {
      box.classList.add("ta-box");
      const byId = (id) => items.find(m => m.id === Number(id));
      $("[data-close]", box).onclick = closeModal;
      $("[data-add]", box).onclick = openAddMember;
      const find = $("[data-find]", box);
      if (find) find.addEventListener("input", () => { const q = find.value.trim().toLowerCase(); $$(".ta-sec", box).forEach(sec => { let any = false; $$(".ta-row", sec).forEach(r => { r.hidden = !!q && !r.textContent.toLowerCase().includes(q); any = any || !r.hidden; }); sec.hidden = !any; }); });
      if (flashId) { const f = $(`.ta-row[data-id="${flashId}"]`, box); if (f) f.scrollIntoView({ block: "nearest" }); }
      box.addEventListener("click", (e) => {
        const r = e.target.closest("[data-reset]"), o = e.target.closest("[data-off]"), n = e.target.closest("[data-on]");
        if (r) resetPassword(byId(r.dataset.reset), r);
        if (o) setActive(byId(o.dataset.off), false, o);
        if (n) setActive(byId(n.dataset.on), true, n);
        if (e.target.closest("[data-mine]")) openPassword();
      });
    });
  }

  function openFirstPassword() {
    modal(`<h2>Choose your password</h2><p class="m-sub">You signed in with a temporary password. Pick your own now; use at least 10 characters.</p>
      <label class="m-w2">New password<span class="ta-pw"><input class="input" type="password" data-k="new" autocomplete="new-password" autofocus><button type="button" class="btn ghost ta-show" data-show>Show</button></span></label>
      <label class="m-w2">New password again<input class="input" type="password" data-k="new2" autocomplete="new-password"></label>
      <div class="ta-checks"><span data-c="len">10 or more characters</span><span data-c="match">Both match</span></div>
      <div class="m-foot"><button class="btn primary" data-save disabled>Save password</button></div>`, (box) => {
      const v = (k) => $(`[data-k="${k}"]`, box).value;
      const save = $("[data-save]", box);
      const check = () => {
        const len = v("new").length >= 10, match = len && v("new") === v("new2");
        $('[data-c="len"]', box).classList.toggle("ok", len); $('[data-c="match"]', box).classList.toggle("ok", match);
        save.disabled = !match;
      };
      box.addEventListener("input", check);
      $("[data-show]", box).onclick = (e) => {
        const show = $('[data-k="new"]', box).type === "password";
        $$('input[data-k^="new"]', box).forEach(i => { i.type = show ? "text" : "password"; });
        e.currentTarget.textContent = show ? "Hide" : "Show";
      };
      save.onclick = async () => {
        if (v("new").length < 10) return toast("Use at least 10 characters.", true);
        if (v("new") !== v("new2")) return toast("The passwords don't match.", true);
        save.disabled = true;
        try { await api("POST", "/api/v2/x/password", { first: true, next: v("new") }); S.me.must_change = false; closeModal(); toast("Password saved. Use it next time you sign in."); }
        catch (e) { fail(e); save.disabled = false; }
      };
      box.addEventListener("keydown", (e) => { if (e.key === "Enter") save.click(); });
    });
  }

  const baseShell = renderShell;
  renderShell = function () {
    baseShell.apply(this, arguments);
    if (S.me && S.me.owner) {
      const anchor = $('.rail [data-act="export"]');
      if (anchor && !$(".rail [data-team-access]")) {
        anchor.insertAdjacentHTML("afterend", `<button class="nav" data-team-access><span>Team access</span></button>`);
        $(".rail [data-team-access]").onclick = () => { $(".rail").classList.remove("open"); openTeamAccess(); };
      }
    }
    if (S.me && S.me.must_change && !S.firstPwShown) { S.firstPwShown = true; setTimeout(openFirstPassword, 60); }
  };
}
{
  // Sign-in copy: people now have their own passwords; the team passcode still works for anyone without one.
  for (const [a, b] of [
    ["Use your ChargeSecured work email and the team passcode.", "Use your ChargeSecured work email and password."],
    ['<label for="pc">Team passcode</label>', '<label for="pc">Password</label>'],
    ["Enter the team passcode.", "Enter your password."],
  ]) if (PAGE_V.split(a).length === 2) PAGE_V = PAGE_V.replace(a, () => b);
  const anchor = "\nboot();\n})();";
  if (PAGE_V.split(anchor).length === 2) PAGE_V = PAGE_V.replace(anchor, () => `\n(${teamAccessClient.toString()})();${anchor}`);
}

export default {
  async scheduled(controller, env, ctx) { ctx.waitUntil(dailyDigest(env)); },
  async fetch(req, env) {
    const url = new URL(req.url);
    try {
      const appF = appFile(url.pathname); if (appF) return appF;
      if (env.DB) await loadTeam(env).catch(() => {});
      if (url.pathname === "/" || url.pathname === "/index.html") {
        const kinds = clientKinds();
        const config = JSON.stringify({ team: TEAM, stages: STAGES, kinds, int: INT_CFG }).replace(/</g, "\\u003c");
        return new Response(PAGE_V.replace("/*__CONFIG__*/null", () => config), {
          headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", ...SECURITY_HEADERS },
        });
      }
      if (url.pathname === "/favicon.ico") return new Response(null, { status: 204 });
      if (!url.pathname.startsWith("/api/v2/")) return new Response("Not found", { status: 404 });
      if (!env.DB) return json({ error: "Database binding missing. Bind the CRM's D1 database as DB." }, 500);

      if (url.pathname === "/api/v2/hooks/slack" && req.method === "POST") return await slackInteract(req, env, url);
      if (url.pathname === "/api/v2/hooks/docusign" && req.method === "POST") return await docusignEvents(req, env, url);
      // Mutations must be same-origin JSON with the app's header (blocks cross-site form posts).
      if (req.method !== "GET" && req.headers.get("x-cs") !== "1") return json({ error: "Forbidden" }, 403);

      if (url.pathname === "/api/v2/login" && req.method === "POST") return login(req, env);
      if (url.pathname === "/api/v2/logout" && req.method === "POST")
        return json({ ok: true }, 200, { "set-cookie": `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0` });

      const me = await readSession(req, env);
      if (!me) return json({ error: "Your session ended. Sign in again." }, 401);
      const meRow = TEAM.some(t => t.name === me.n) ? null : await directoryRowByEmail(env, me.e);
      if (meRow && /^no$/i.test(meRow.active || "")) return json({ error: "Your access to the CRM is turned off." }, 401, { "set-cookie": `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0` });
      if (url.pathname === "/api/v2/me") { const p = member(me.n) || {}; const row = await directoryRowByEmail(env, me.e); return json({ email: me.e, name: me.n, admin: isAdmin(me.n), owner: isOwnerMe(me), approver: isApprover(me), full_name: p.full_name || "", title: p.title || "", must_change: !!(row && /^yes$/i.test(row.must_change || "")) }); }
      if (url.pathname.startsWith("/api/v2/x/")) return await v6Routes(req, env, url, me);
      if (url.pathname.startsWith("/api/v2/advisors")) await ensureAdvisorTables(env);
      await ensureIntegrationTables(env);
      if (url.pathname.startsWith("/api/v2/slack/")) return await slackRoutes(req, env, url, me);
      return await api(req, env, url, me);
    } catch (err) {
      return json({ error: "Something failed on the server: " + (err && err.message ? err.message : String(err)) }, 500);
    }
  },
};
