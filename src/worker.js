// ============================================================================
// Feature Worker: household-allowance-kiosk (v1.0.0)
// Monochrome, zero-JS e-ink Kindle kiosk & read-only YAML/JSON export
// backed by Cloudflare D1 (campaign='household-allowance').
// ============================================================================

const SERVICE_INFO = { name: "mcp-plugin-allowance-kiosk", version: "1.1.0" };
const CAMPAIGN = "household-allowance";

const esc = (s = "") =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

function fmtDollars(cents) {
  const n = Number(cents) || 0;
  const sign = n < 0 ? "-" : "";
  return sign + "$" + (Math.abs(n) / 100).toFixed(2);
}

function parseSheet(raw) {
  try {
    const obj = typeof raw === "string" ? JSON.parse(raw) : (raw || {});
    return obj && typeof obj === "object" ? obj : {};
  } catch {
    return {};
  }
}

async function listAllowanceAccounts(env) {
  const res = await env.OAF_DB.prepare(
    "SELECT id, name, sheet, version, updated_at FROM oaf_entities WHERE campaign = ? AND kind = 'character' ORDER BY name ASC"
  ).bind(CAMPAIGN).all();
  return (res.results || []).map((r) => {
    const sheet = parseSheet(r.sheet);
    return {
      id: r.id,
      name: r.name,
      version: r.version,
      updated_at: r.updated_at,
      balance_cents: Number(sheet.balance_cents) || 0,
      weeds_buckets_total: Number(sheet.weeds_buckets_total) || 0,
      weeds_rate_cents: Number(sheet.chore_rates?.weeds_5gal_bucket_cents) || 50,
      redemptions_pending: Array.isArray(sheet.redemptions_pending) ? sheet.redemptions_pending : [],
      ledger: Array.isArray(sheet.ledger) ? sheet.ledger : [],
      sheet,
    };
  });
}

function renderKioskHtml(accounts, flashMsg = "", flashErr = "") {
  const nowUtc = new Date().toISOString().slice(0, 16).replace("T", " ") + " UTC";
  const cards = accounts.map((a) => {
    const pendingHtml = a.redemptions_pending.length
      ? "<ul>" + a.redemptions_pending.map((p) =>
          "<li><strong>" + esc(p.item || p.note || "Redemption") + "</strong> — " +
          esc(fmtDollars(p.amount_cents)) + " <em>(waiting for parent)</em></li>"
        ).join("") + "</ul>"
      : "<p class=\"muted\">No pending requests.</p>";

    const recent = a.ledger.slice(-5).reverse();
    const ledgerHtml = recent.length
      ? "<table><thead><tr><th>Date</th><th>Task</th><th>Change</th></tr></thead><tbody>" +
        recent.map((e) => {
          const d = Number(e.amount_cents ?? e.delta_cents ?? 0);
          const sign = d > 0 ? "+" : "";
          return "<tr><td>" + esc(String(e.date || e.timestamp || "").slice(0, 10)) +
            "</td><td>" + esc(e.task || e.note || e.type || "Entry") +
            "</td><td>" + esc(sign + fmtDollars(d)) + "</td></tr>";
        }).join("") +
        "</tbody></table>"
      : "<p class=\"muted\">No transactions yet.</p>";

    const bucketsToZero = a.balance_cents < 0
      ? "<p class=\"note\">" + Math.ceil(Math.abs(a.balance_cents) / a.weeds_rate_cents) +
        " weed buckets to reach $0.00.</p>"
      : "";

    const canRequest = a.balance_cents > 0;
    const formHtml = canRequest
      ? "<form method=\"POST\" action=\"/allowance/redeem-request\">" +
          "<input type=\"hidden\" name=\"kid_id\" value=\"" + esc(a.id) + "\" />" +
          "<label>What for: <input type=\"text\" name=\"item\" maxlength=\"80\" required placeholder=\"Book, treat, toy...\" /></label> " +
          "<label>Amount ($): <input type=\"number\" name=\"amount_dollars\" step=\"0.50\" min=\"0.50\" max=\"" + (a.balance_cents / 100).toFixed(2) + "\" required placeholder=\"5.00\" /></label> " +
          "<button type=\"submit\">Request Redemption</button>" +
        "</form>"
      : "<p class=\"muted\">Earn a positive balance to request a redemption.</p>";

    return [
      "<section class=\"card\">",
      "  <div class=\"row\">",
      "    <h2>" + esc(a.name) + "</h2>",
      "    <div class=\"bal\">" + esc(fmtDollars(a.balance_cents)) + "</div>",
      "  </div>",
      "  <p class=\"meta\">5-gal weed buckets: <strong>" + a.weeds_buckets_total + "</strong> · Rate: " + esc(fmtDollars(a.weeds_rate_cents)) + " / bucket</p>",
      bucketsToZero,
      "  <h3>Pending Requests</h3>",
      pendingHtml,
      "  <h3>Request a Redemption</h3>",
      formHtml,
      "  <h3>Recent History</h3>",
      ledgerHtml,
      "</section>",
    ].join("\n");
  }).join("\n");

  const banner = flashErr
    ? "<div class=\"banner err\">" + esc(flashErr) + "</div>"
    : flashMsg
      ? "<div class=\"banner ok\">" + esc(flashMsg) + "</div>"
      : "";

  return [
    "<!doctype html>",
    "<html lang=\"en\"><head>",
    "<meta charset=\"utf-8\" />",
    "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\" />",
    "<title>Household Allowance Kiosk</title>",
    "<style>",
    "body{margin:0;padding:16px;font-family:Georgia,serif;background:#fff;color:#000;max-width:720px;margin-inline:auto;line-height:1.4;}",
    "header{border-bottom:3px solid #000;padding-bottom:8px;margin-bottom:14px;display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;}",
    "h1{margin:0;font-size:24px;}h2{margin:0;font-size:22px;}h3{margin:12px 0 4px;font-size:15px;text-transform:uppercase;letter-spacing:.04em;}",
    ".card{border:2px solid #000;padding:12px 14px;margin-bottom:16px;}",
    ".row{display:flex;justify-content:space-between;align-items:baseline;border-bottom:1px solid #000;padding-bottom:6px;margin-bottom:8px;}",
    ".bal{font-size:28px;font-weight:700;font-family:monospace;}",
    ".meta{margin:4px 0 6px;font-size:14px;}.note{margin:4px 0 8px;font-size:14px;font-weight:700;}",
    ".muted{margin:4px 0;font-size:13px;font-style:italic;}",
    ".banner{border:2px solid #000;padding:8px 10px;margin-bottom:14px;font-weight:700;}",
    ".banner.err{background:#000;color:#fff;}",
    "table{width:100%;border-collapse:collapse;font-size:13px;margin-top:4px;}",
    "th,td{border:1px solid #000;padding:4px 6px;text-align:left;}",
    "form{margin:6px 0 8px;font-size:14px;}",
    "input{border:1px solid #000;padding:4px 6px;font-size:14px;background:#fff;color:#000;margin-right:6px;}",
    "button{border:2px solid #000;background:#000;color:#fff;padding:5px 10px;font-size:14px;font-weight:700;cursor:pointer;}",
    "footer{font-size:12px;border-top:1px solid #000;padding-top:6px;margin-top:12px;display:flex;justify-content:space-between;}",
    "a{color:#000;}",
    "</style></head><body>",
    "<header><h1>Allowance Tracker</h1><span><a href=\"/allowance/kiosk\">Refresh</a></span></header>",
    banner,
    cards || "<p>No allowance accounts found.</p>",
    "<footer><span>Updated " + esc(nowUtc) + "</span><span><a href=\"/allowance/ledger.yaml\">YAML Export</a></span></footer>",
    "</body></html>",
  ].join("\n");
}

function renderYamlExport(accounts) {
  const lines = [
    "campaign: " + CAMPAIGN,
    "exported_at: \"" + new Date().toISOString() + "\"",
    "accounts:",
  ];
  for (const a of accounts) {
    lines.push("  - id: " + a.id);
    lines.push("    name: " + a.name);
    lines.push("    balance_cents: " + a.balance_cents);
    lines.push("    weeds_buckets_total: " + a.weeds_buckets_total);
    lines.push("    weeds_rate_cents: " + a.weeds_rate_cents);
    lines.push("    version: " + a.version);
    lines.push("    updated_at: \"" + a.updated_at + "\"");
    if (a.redemptions_pending.length === 0) {
      lines.push("    redemptions_pending: []");
    } else {
      lines.push("    redemptions_pending:");
      for (const p of a.redemptions_pending) {
        lines.push("      - id: \"" + String(p.id || "") + "\"");
        lines.push("        item: " + JSON.stringify(String(p.item || "")));
        lines.push("        amount_cents: " + (Number(p.amount_cents) || 0));
        lines.push("        requested_at: \"" + String(p.requested_at || "") + "\"");
        lines.push("        status: " + String(p.status || "pending"));
      }
    }
  }
  return lines.join("\n") + "\n";
}

async function handleRedeemRequest(request, env) {
  const ct = (request.headers.get("content-type") || "").toLowerCase();
  const isJson = ct.includes("application/json");
  let kidId = "";
  let item = "";
  let amountCents = 0;

  if (isJson) {
    const body = await request.json();
    kidId = String(body.kid_id || body.id || "").trim();
    item = String(body.item || body.note || "").trim().slice(0, 120);
    if (body.amount_cents !== undefined) amountCents = Math.round(Number(body.amount_cents));
    else if (body.amount_dollars !== undefined) amountCents = Math.round(Number(body.amount_dollars) * 100);
  } else {
    const form = await request.formData();
    kidId = String(form.get("kid_id") || "").trim();
    item = String(form.get("item") || "").trim().slice(0, 120);
    amountCents = Math.round(Number(form.get("amount_dollars")) * 100);
  }

  const respondErr = (msg, status = 400) => {
    if (isJson) return new Response(JSON.stringify({ error: msg }), { status, headers: { "Content-Type": "application/json" } });
    return new Response(null, { status: 303, headers: { Location: "/allowance/kiosk?err=" + encodeURIComponent(msg) } });
  };

  if (!kidId) return respondErr("Missing kid_id.");
  if (!kidId.startsWith("allowance-")) kidId = "allowance-" + kidId.toLowerCase();
  if (!item) return respondErr("Please enter what the redemption is for.");
  if (!Number.isFinite(amountCents) || amountCents <= 0 || amountCents > 50000) {
    return respondErr("Amount must be between $0.01 and $500.00.");
  }

  const row = await env.OAF_DB.prepare(
    "SELECT id, name, sheet, version FROM oaf_entities WHERE id = ? AND campaign = ?"
  ).bind(kidId, CAMPAIGN).first();
  if (!row) return respondErr("Account not found: " + kidId, 404);

  const sheet = parseSheet(row.sheet);
  const balance = Number(sheet.balance_cents) || 0;
  if (balance < amountCents) {
    return respondErr("Request (" + fmtDollars(amountCents) + ") exceeds current balance (" + fmtDollars(balance) + ").");
  }

  const pending = Array.isArray(sheet.redemptions_pending) ? sheet.redemptions_pending : [];
  if (pending.length >= 20) return respondErr("Too many pending requests; ask a parent to review first.");

  const now = new Date().toISOString();
  const reqObj = {
    id: "req-" + crypto.randomUUID().slice(0, 8),
    requested_at: now,
    item,
    amount_cents: amountCents,
    status: "pending",
    source: "kiosk",
  };
  pending.push(reqObj);
  sheet.redemptions_pending = pending;
  const nextVersion = (Number(row.version) || 1) + 1;

  await env.OAF_DB.batch([
    env.OAF_DB.prepare(
      "UPDATE oaf_entities SET sheet = ?, version = ?, updated_at = ? WHERE id = ?"
    ).bind(JSON.stringify(sheet), nextVersion, now, row.id),
    env.OAF_DB.prepare(
      "INSERT INTO oaf_history (entity_id, version, summary, ops, created_at) VALUES (?, ?, ?, ?, ?)"
    ).bind(
      row.id,
      nextVersion,
      "Kiosk redemption request: " + item + " (" + fmtDollars(amountCents) + ")",
      JSON.stringify([{ op: "push", path: "$.redemptions_pending", value: reqObj }]),
      now
    ),
  ]);

  if (isJson) {
    return new Response(JSON.stringify({ status: "queued", id: row.id, version: nextVersion, request: reqObj }, null, 2), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }
  return new Response(null, {
    status: 303,
    headers: { Location: "/allowance/kiosk?msg=" + encodeURIComponent("Requested " + fmtDollars(amountCents) + " for " + item + " (waiting for parent approval).") },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname } = url;

    if (pathname === "/health" || pathname === "/allowance/health") {
      const accounts = await listAllowanceAccounts(env);
      return new Response(JSON.stringify({
        status: "ok",
        service: SERVICE_INFO,
        campaign: CAMPAIGN,
        bindings: { d1: Boolean(env.OAF_DB) },
        accounts: accounts.map((a) => ({
          id: a.id,
          name: a.name,
          balance_cents: a.balance_cents,
          weeds_buckets_total: a.weeds_buckets_total,
          pending_count: a.redemptions_pending.length,
        })),
      }, null, 2), { headers: { "Content-Type": "application/json" } });
    }

    if (pathname === "/" || pathname === "/allowance/kiosk" || pathname === "/allowance/kiosk/" || pathname === "/allowance" || pathname === "/allowance/") {
      const accounts = await listAllowanceAccounts(env);
      const msg = url.searchParams.get("msg") || "";
      const err = url.searchParams.get("err") || "";
      return new Response(renderKioskHtml(accounts, msg, err), {
        headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
      });
    }

    if (pathname === "/allowance/redeem-request" && request.method === "POST") {
      return handleRedeemRequest(request, env);
    }

    if (pathname === "/allowance/ledger.yaml") {
      const accounts = await listAllowanceAccounts(env);
      return new Response(renderYamlExport(accounts), {
        headers: { "Content-Type": "text/yaml; charset=utf-8", "Cache-Control": "no-store" },
      });
    }

    if (pathname === "/allowance/state.json") {
      const accounts = await listAllowanceAccounts(env);
      return new Response(JSON.stringify({ campaign: CAMPAIGN, accounts }, null, 2), {
        headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
      });
    }

    return new Response("Not Found", { status: 404 });
  },
};
