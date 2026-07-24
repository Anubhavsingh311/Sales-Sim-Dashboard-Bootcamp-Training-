# Sales Sim Dashboard

A premium SaaS-style sales analytics dashboard built with vanilla HTML, CSS, and JavaScript, powered by Supabase RPC for real-time data. View the live demo at [anubhavsingh311.github.io/Sales-Sim-Dashboard](https://anubhavsingh311.github.io/Sales-Sim-Dashboard/).

---

## Features

**KPI Overview** — Six dynamically rendered KPI cards display key metrics including total revenue, sales count, average order value, and growth rates, populated via Supabase RPC calls with skeleton loading states.

**Interactive Charts** — Built on Chart.js:
- Daily Revenue Trend (line chart)
- Sales Category Breakdown (doughnut chart)
- Monthly Revenue Overview (bar chart)
- Rep Performance Attributes (radar chart)

**Daily Sales Table** — Sortable, filterable table with columns for date, sales count, total revenue, average order value, growth rate, and status. Includes client-side pagination (10 rows per page).

**Sales Representative Leaderboard** — Podium display for top 3 performers plus a full team ranking table showing revenue, orders, and conversion rate.

**Global Search** — Keyboard-accessible search bar (`⌘K`) for filtering across sales data, reps, and dates.

**Data Export** — CSV export for tabular data; PNG export for individual charts.

**Theme Toggle** — Light and dark mode with persistent preference.

**Auto Refresh** — Configurable 5-minute polling interval with a manual refresh button and last-updated timestamp.

**Responsive Layout** — Collapsible sidebar with mobile toggle for narrow viewports.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Structure | HTML5 |
| Styling | CSS3 (custom, no framework) |
| Logic | Vanilla JavaScript (ES6+) |
| Charts | [Chart.js](https://www.chartjs.org/) via CDN |
| Backend / Data | [Supabase](https://supabase.com/) (RPC functions) |
| Icons | Font Awesome 6.5 |
| Typography | Inter + Outfit (Google Fonts) |

---

## Project Structure

```
Sales-Sim-Dashboard/
├── index.html      # Application shell and all view sections
├── style.css       # Full styling including dark/light themes, layout, animations
└── script.js       # Data fetching, chart rendering, table logic, interactivity
```

---

## Getting Started

### Prerequisites

- A Supabase project with the expected RPC functions exposed (for KPIs, daily metrics, monthly metrics, and rep leaderboard)
- A modern browser (no build step required)

### Local Setup

```bash
git clone https://github.com/Anubhavsingh311/Sales-Sim-Dashboard.git
cd Sales-Sim-Dashboard
```

Open `index.html` directly in a browser, or serve it with any static file server:

```bash
npx serve .
# or
python -m http.server 8080
```

### Supabase Configuration

In `script.js`, set your Supabase project URL and anon key:

```js
const SUPABASE_URL = 'https://your-project.supabase.co';
const SUPABASE_ANON_KEY = 'your-anon-key';
```

The dashboard calls Supabase RPC endpoints to populate all views. Ensure your database exposes the required functions and that your anon key has read access to the relevant tables.

---

## Views

The sidebar navigates between five views rendered within the same `content-body` container:

| View | Route Hash | Description |
|---|---|---|
| Dashboard | `#dashboard` | Full overview: KPIs, charts, and table |
| Sales Analytics | `#analytics` | Focused revenue trend and category charts |
| KPI Metrics | `#kpis` | Expanded KPI card grid |
| Leaderboard | `#leaderboard` | Rep rankings and radar chart |
| Monthly View | `#monthly` | Monthly bar chart summary |

---

## Deployment

The project deploys as a static site. The live version is hosted on GitHub Pages:

```
https://anubhavsingh311.github.io/Sales-Sim-Dashboard/
```

To deploy your own fork to GitHub Pages, push to `main` and enable Pages in the repository settings, pointing to the root of the `main` branch.

---

## License

Not specified. Contact the repository owner for usage permissions.
