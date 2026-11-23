#!/usr/bin/env node
// intaj-invoice-mcp: a tiny MCP server (stdio, zero dependencies) with one tool, create_invoice_link.
// It builds a link to the free Intaj invoice maker (https://intaj.shop/tools/invoice-generator/) whose #inv= fragment
// carries the invoice draft. The server makes NO network calls; the browser never sends the #fragment to a server,
// so the client data only exists in the link and on the device that opens it. MIT, Intaj Studio.
import { createInterface } from "node:readline";

export const VERSION = "0.1.0";
const SITE = "https://intaj.shop";
const SITE_LANGS = ["en", "es", "pt", "ar", "fr", "de", "ja", "ko", "it"]; // localized invoice-maker pages
const DOC_LANGS = ["en", "es", "pt", "ar", "fr", "de", "ja", "it", "nl", "tr", "pl", "id", "sv", "ru", "ko", "zh", "hi"];
const MAX_HASH = 8192;
const NUM = /^\d{1,9}(\.\d{1,3})?$/, RATE = /^\d{1,2}(\.\d{1,2})?$/;

const TOOL = {
  name: "create_invoice_link",
  title: "Create an invoice link",
  description:
    "Build a link that opens the free Intaj invoice maker with this invoice or quote already filled in (client, lines, " +
    "currency, tax rate, due days, notes). The user reviews it in the browser, adds their own business details, and " +
    "downloads a PDF. No account. The data travels only inside the link's #fragment, which browsers never send to a " +
    "server. Amounts are net prices (tax is added on top). Give the link to the user; do not claim the invoice was sent.",
  inputSchema: {
    type: "object",
    properties: {
      type: { type: "string", enum: ["invoice", "quote"], description: "Document type (default invoice)." },
      client: {
        type: "object",
        properties: {
          name: { type: "string", maxLength: 120 },
          email: { type: "string", maxLength: 120 },
          address: { type: "string", maxLength: 400, description: "Multi-line address, lines separated by \\n." },
        },
        additionalProperties: false,
      },
      currency: { type: "string", pattern: "^[A-Za-z]{3}$", description: "ISO 4217 code, e.g. USD, EUR, GBP." },
      lines: {
        type: "array", maxItems: 50,
        items: {
          type: "object",
          properties: {
            description: { type: "string", maxLength: 300 },
            quantity: { type: "number", minimum: 0 },
            unit_price: { type: "number", minimum: 0, description: "Net price per unit, in the invoice currency." },
            tax_rate: { type: "number", minimum: 0, maximum: 99.99, description: "Tax percent for this line, e.g. 19." },
          },
          required: ["description"],
          additionalProperties: false,
        },
      },
      tax_name: { type: "string", maxLength: 40, description: "Label of the tax, e.g. VAT, USt, TVA, IVA, GST." },
      due_days: { type: "integer", minimum: 0, maximum: 365, description: "Payment due in N days from today." },
      notes: { type: "string", maxLength: 1000, description: "Payment terms or a thank-you line shown on the invoice." },
      document_language: { type: "string", enum: DOC_LANGS, description: "Language printed on the invoice (default en)." },
      site_language: { type: "string", enum: SITE_LANGS, description: "Language of the invoice-maker page (default: document_language if available, else en)." },
      country: { type: "string", pattern: "^[A-Za-z]{2}$", description: "Seller country (ISO 3166-1 alpha-2) to preset tax-ID labels." },
    },
    additionalProperties: false,
  },
  annotations: { readOnlyHint: true, openWorldHint: false, idempotentHint: true },
};

const clip = (v, n) => (typeof v === "string" ? v.slice(0, n).trim() : "");
const num = (v) => {
  if (typeof v === "string" && v.trim() !== "" && !Number.isNaN(Number(v))) v = Number(v);
  if (typeof v !== "number" || !Number.isFinite(v) || v < 0) return "";
  const s = String(Math.round(v * 1000) / 1000);
  return NUM.test(s) ? s : "";
};

export function buildPayload(a = {}) {
  const warnings = [];
  const c = a.client && typeof a.client === "object" ? a.client : {};
  const lines = (Array.isArray(a.lines) ? a.lines : []).slice(0, 50).map((l) => {
    const vat = num(l && l.tax_rate);
    return {
      desc: clip(l && l.description, 300),
      qty: num(l && l.quantity) || "1",
      price: num(l && l.unit_price),
      vat: RATE.test(vat) ? vat : "",
    };
  }).filter((l) => l.desc || l.price);
  if (Array.isArray(a.lines) && a.lines.length > 50) warnings.push("Only the first 50 lines were kept.");
  const p = { type: a.type === "quote" ? "quote" : "invoice" };
  const to = { name: clip(c.name, 120), email: clip(c.email, 120), address: clip(c.address, 400) };
  if (to.name || to.email || to.address) p.to = to;
  const cur = clip(a.currency, 3).toUpperCase();
  if (/^[A-Z]{3}$/.test(cur)) p.currency = cur;
  if (lines.length) p.lines = lines;
  if (clip(a.tax_name, 40)) p.taxName = clip(a.tax_name, 40);
  if (clip(a.notes, 1000)) p.notes = clip(a.notes, 1000);
  if (Number.isInteger(a.due_days) && a.due_days > 0 && a.due_days <= 365) p.due = a.due_days;
  if (DOC_LANGS.includes(a.document_language)) p.lang = a.document_language;
  const cc = clip(a.country, 2).toUpperCase();
  if (/^[A-Z]{2}$/.test(cc)) p.country = cc;
  if (!p.lines && !p.to && !p.notes) throw new Error("Nothing to put on the invoice: give at least one line, the client, or notes.");
  return { payload: p, warnings };
}

export function buildLink(a = {}) {
  const { payload, warnings } = buildPayload(a);
  const hash = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  if (hash.length > MAX_HASH) throw new Error(`Invoice too large for a link (${hash.length} > ${MAX_HASH} chars): shorten descriptions or notes.`);
  const site = SITE_LANGS.includes(a.site_language) ? a.site_language : SITE_LANGS.includes(payload.lang) ? payload.lang : "en";
  const path = site === "en" ? "/tools/invoice-generator/" : `/${site}/tools/invoice-generator/`;
  return { url: `${SITE}${path}?ref=mcp-${site}#inv=${hash}`, payload, warnings };
}

function callTool(name, args) {
  if (name !== TOOL.name) return { isError: true, content: [{ type: "text", text: `Unknown tool: ${name}` }] };
  try {
    const { url, payload, warnings } = buildLink(args || {});
    const n = (payload.lines || []).length;
    const text = [
      `Invoice link (${payload.type}, ${n} line${n === 1 ? "" : "s"}${payload.currency ? ", " + payload.currency : ""}):`,
      url,
      "Open it in a browser to review, add your business details and download the PDF. The invoice data is only in the link (#fragment); nothing was sent anywhere.",
      ...warnings,
    ].join("\n");
    return { content: [{ type: "text", text }], structuredContent: { url, type: payload.type, lines: n, warnings } };
  } catch (e) {
    return { isError: true, content: [{ type: "text", text: String(e.message || e) }] };
  }
}

const SUPPORTED = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
export function handle(msg) {
  const { id, method, params } = msg || {};
  const ok = (result) => ({ jsonrpc: "2.0", id, result });
  if (method === "initialize") {
    const want = params && params.protocolVersion;
    return ok({
      protocolVersion: SUPPORTED.includes(want) ? want : SUPPORTED[0],
      capabilities: { tools: { listChanged: false } },
      serverInfo: { name: "intaj-invoice-mcp", title: "Intaj Invoice", version: VERSION },
      instructions: "Use create_invoice_link when the user wants an invoice or a quote. Return the link; the user finishes and downloads it in the browser.",
    });
  }
  if (method === "ping") return ok({});
  if (method === "tools/list") return ok({ tools: [TOOL] });
  if (method === "tools/call") return ok(callTool(params && params.name, params && params.arguments));
  if (id === undefined || id === null) return null; // notifications (initialized, cancelled): no reply
  return { jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${method}` } };
}

const isMain = process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href ||
  (process.argv[1] || "").endsWith("intaj-invoice-mcp");
if (isMain) {
  if (process.argv.includes("--version")) { console.log(VERSION); process.exit(0); }
  const rl = createInterface({ input: process.stdin });
  rl.on("line", (line) => {
    if (!line.trim()) return;
    let msg;
    try { msg = JSON.parse(line); } catch {
      process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }) + "\n");
      return;
    }
    const out = Array.isArray(msg) ? msg.map(handle).filter(Boolean) : handle(msg);
    if (out && (!Array.isArray(out) || out.length)) process.stdout.write(JSON.stringify(out) + "\n");
  });
}
