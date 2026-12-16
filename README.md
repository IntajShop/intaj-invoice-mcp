# intaj-invoice-mcp

[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-intajshop-intaj-invoice-mcp-05addbbb/badge.svg)](https://www.tensorblock.co/mcp/servers/github-intajshop-intaj-invoice-mcp-05addbbb)

[![IntajShop/intaj-invoice-mcp MCP server](https://glama.ai/mcp/servers/IntajShop/intaj-invoice-mcp/badges/score.svg)](https://glama.ai/mcp/servers/IntajShop/intaj-invoice-mcp)

A tiny [Model Context Protocol](https://modelcontextprotocol.io) server that turns a conversation into a ready-to-edit
invoice or quote in the free [Intaj invoice maker](https://intaj.shop/tools/invoice-generator/?ref=github-mcp).

Ask your assistant *"Invoice Acme GmbH for the logo, 800 EUR plus 19% VAT, due in 14 days"* and it returns a link.
Open it, add your own business details, check every line and download the PDF.

- **One tool:** `create_invoice_link` (client, lines, currency, tax rate, tax label, due days, notes, invoice language).
- **No account, no API key, no network calls.** The server only builds a URL.
- **Private by design:** the invoice data travels in the link's `#fragment`. Browsers do not send the fragment to any
  server, and the invoice maker removes it from the address bar as soon as the page has read it. Documents are saved
  only in your browser.
- Invoices print in 17 languages; the page itself is available in English, Español, Português, العربية, Français,
  Deutsch, 日本語, 한국어 and Italiano.
- Zero dependencies, MIT licensed, Node 18+.

## Use it

Claude Desktop (`claude_desktop_config.json`), Cursor, or any MCP client that runs stdio servers:

```json
{
  "mcpServers": {
    "intaj-invoice": { "command": "npx", "args": ["-y", "intaj-invoice-mcp"] }
  }
}
```

Claude Code:

```bash
claude mcp add intaj-invoice -- npx -y intaj-invoice-mcp
```

VS Code (`.vscode/mcp.json` in your workspace, or the user `mcp.json`):

```json
{
  "servers": {
    "intaj-invoice": { "type": "stdio", "command": "npx", "args": ["-y", "intaj-invoice-mcp"] }
  }
}
```

Cursor reads the first block from `~/.cursor/mcp.json` (all projects) or `.cursor/mcp.json` (one project).

## The tool

`create_invoice_link` input (all optional, but give at least one line, the client or notes):

| field | meaning |
| --- | --- |
| `type` | `invoice` (default) or `quote` |
| `client` | `{ name, email, address }` |
| `currency` | ISO code, e.g. `USD`, `EUR`, `GBP` |
| `lines` | up to 50 × `{ description, quantity, unit_price, tax_rate }`; prices are net, tax is added on top |
| `tax_name` | label such as `VAT`, `USt`, `TVA`, `IVA`, `GST` |
| `due_days` | payment due in N days (1-365) |
| `notes` | payment terms or a thank-you line |
| `document_language` | language printed on the invoice: en es pt ar fr de ja it nl tr pl id sv ru ko zh hi |
| `site_language` | page language: en es pt ar fr de ja ko it |
| `country` | seller country (2 letters) to preset tax-ID labels |

It returns the link as text and as `structuredContent.url`. The link is capped at 8 KB.

## What it is not

It does not send invoices, file anything with a tax authority, or produce structured e-invoices (XRechnung, Factur-X,
Peppol). It opens a normal PDF invoice draft that you review and send yourself. Check local invoicing rules for your
country.

## Support

support@intaj.shop · Intaj Studio · https://intaj.shop
