// node test.js: protocol round trip over stdio + payload checks (no network).
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { buildLink } from "./index.js";

const { url, payload } = buildLink({ client: { name: "Acme GmbH", address: "Hauptstr. 1\n10115 Berlin" }, currency: "eur",
  lines: [{ description: "Logo design", quantity: 1, unit_price: 800, tax_rate: 19 }, { description: "Revisions", quantity: 2.5, unit_price: 60, tax_rate: 19 }],
  tax_name: "USt", due_days: 14, document_language: "de", country: "de", notes: "Danke!" });
assert.match(url, /^https:\/\/intaj\.shop\/de\/tools\/invoice-generator\/\?ref=mcp-de#inv=[A-Za-z0-9_-]+$/);
const back = JSON.parse(Buffer.from(url.split("#inv=")[1], "base64url").toString("utf8"));
assert.deepEqual(back, payload);
assert.equal(back.currency, "EUR"); assert.equal(back.lines[1].qty, "2.5"); assert.equal(back.lines[0].vat, "19"); assert.equal(back.country, "DE");
assert.throws(() => buildLink({}), /Nothing to put/);
assert.match(buildLink({ lines: [{ description: "x" }], document_language: "zh" }).url, /intaj\.shop\/tools\/invoice-generator\/\?ref=mcp-en#/);

const p = spawn(process.execPath, ["index.js"], { stdio: ["pipe", "pipe", "inherit"] });
const msgs = [
  { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "0" } } },
  { jsonrpc: "2.0", method: "notifications/initialized" },
  { jsonrpc: "2.0", id: 2, method: "tools/list" },
  { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "create_invoice_link", arguments: { lines: [{ description: "Consulting", quantity: 3, unit_price: 100 }], currency: "USD" } } },
  { jsonrpc: "2.0", id: 4, method: "nope" },
];
let buf = ""; const got = [];
p.stdout.on("data", (d) => { buf += d; let i; while ((i = buf.indexOf("\n")) >= 0) { got.push(JSON.parse(buf.slice(0, i))); buf = buf.slice(i + 1); } if (got.length === 4) p.stdin.end(); });
for (const m of msgs) p.stdin.write(JSON.stringify(m) + "\n");
p.on("close", () => {
  assert.equal(got.length, 4);
  assert.equal(got[0].result.protocolVersion, "2025-06-18");
  assert.equal(got[1].result.tools[0].name, "create_invoice_link");
  assert.match(got[2].result.structuredContent.url, /#inv=/);
  assert.equal(got[3].error.code, -32601);
  console.log("ok: 4 replies, link", got[2].result.structuredContent.url);
});
