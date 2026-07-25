# Sales Sim Dashboard

A lightweight, zero-dependency sales dashboard built with vanilla HTML, CSS, and JavaScript. No build tools, no frameworks, no `node_modules`.

**Live demo → [anubhavsingh311.github.io/Sales-Sim-Dashboard](https://anubhavsingh311.github.io/Sales-Sim-Dashboard/)**

---

## What it does

- **KPI cards** — today's revenue, today's sales, month-to-date revenue, and MTD sales with period-over-period comparisons
- **Daily revenue chart** — interactive SVG line chart with per-day tooltips showing revenue and sales count
- **Monthly sales bars** — six-month bar chart with hover tooltips
- **Sales leaderboard** — team ranked by MTD revenue, with today's individual numbers
- **Live data** — connects to a Supabase RPC endpoint; falls back gracefully to a built-in demo dataset when offline
- **Date picker** — pull reports for any historical date
- **JSON export** — download the current report data as a `.json` file
- **Responsive** — collapsible sidebar navigation on mobile

---

## File structure

```
├── index.html   # Markup and layout
├── styles.css   # All styling (custom properties, no framework)
├── script.js    # All logic — data fetching, rendering, interactivity
└── README.md
```

---


## Dependencies (CDN, no install needed)

| Library | Purpose |
|---|---|
| [Lucide](https://lucide.dev) | Icons via `unpkg.com` |
| [Google Fonts](https://fonts.google.com) | Manrope + DM Mono typefaces |

---
