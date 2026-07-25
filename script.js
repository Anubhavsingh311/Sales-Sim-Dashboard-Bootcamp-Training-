/* ============================================================
   Sales Dashboard — script.js
   Vanilla JS port of the React/TSX App.tsx
   ============================================================ */

"use strict";

// ─── Constants ───────────────────────────────────────────────
const API_URL  = "https://keepskbarhhfdngcjzft.supabase.co/rest/v1/rpc/get_sales_data";
const ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtlZXBza2JhcmhoZmRuZ2NqemZ0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM0MDYyMjgsImV4cCI6MjA5ODk4MjIyOH0.WFFWPpOsEBQli_BqvrefjrGDSjvFLqsVC3FCV4ls6oQ";

const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

// ─── Fallback / Demo Data ────────────────────────────────────
const FALLBACK = {
  kpi_cards: {
    TODAY_SALES: 22,
    TODAY_REVENUE: 18420,
    mtd_sales: 468,
    MTD_REVENUE: 392860,
    PMSD_SALES: 18,
    PMSD_REVENUE: 14880,
    PM_SALES: 406,
    PM_REVENUE: 337110,
  },
  daily_metrics: [
    [1,11,9700],[2,14,11100],[3,9,8100],[4,17,13900],[5,15,12600],
    [6,18,15100],[7,13,10400],[8,19,16500],[9,21,17800],[10,16,13400],
    [11,14,11600],[12,20,17000],[13,18,15400],[14,23,19100],[15,15,12700],
    [16,17,14100],[17,22,18400],[18,19,16200],[19,24,20800],[20,18,15500],
    [21,20,17000],[22,16,13600],[23,21,17900],[24,19,16400],[25,25,21300],
    [26,17,14800],[27,20,17100],[28,18,15600],[29,24,20100],[30,22,18420],
  ].map(([day, no_of_sales, total_revenue]) => ({
    order_date: `2026-05-${String(day).padStart(2,"0")}`,
    no_of_sales,
    total_revenue,
  })),
  monthly_metrics: [
    [2025,12,318],[2026,1,352],[2026,2,335],
    [2026,3,381],[2026,4,406],[2026,5,468],
  ].map(([year, month, no_of_sales]) => ({ year, month, no_of_sales })),
  leaderboard_metrics: [
    ["Priya Nair",5,4620,98,84200],
    ["Marcus Lee",4,3160,87,72650],
    ["Ava Rodriguez",4,3400,83,69400],
    ["Jonah Kim",3,2670,76,64120],
    ["Nora Bennett",3,2290,65,54280],
    ["Samir Patel",3,2280,59,48210],
  ].map(([sales_representative, today_sales, today_revenue, mtd_sales, mtd_revenue]) => ({
    sales_representative: String(sales_representative),
    today_sales: Number(today_sales),
    today_revenue: Number(today_revenue),
    mtd_sales: Number(mtd_sales),
    mtd_revenue: Number(mtd_revenue),
  })),
};

// ─── Formatters ──────────────────────────────────────────────
const money = (v) =>
  new Intl.NumberFormat("en-US", { style:"currency", currency:"USD", maximumFractionDigits:0 }).format(v ?? 0);

const number = (v) =>
  new Intl.NumberFormat("en-US").format(v ?? 0);

// ─── State ───────────────────────────────────────────────────
let state = {
  data:      FALLBACK,
  isLive:    false,
  loading:   false,
  activeNav: "overview",
  toastTimer: null,
};

// ─── DOM Refs ────────────────────────────────────────────────
const $ = (id) => document.getElementById(id);
const sidebar        = document.getElementById("sidebar");
const overlay        = document.getElementById("sidebar-overlay");
const menuBtn        = document.getElementById("menu-btn");
const closeBtn       = document.getElementById("sidebar-close");
const dateInput      = document.getElementById("date-input");
const refreshBtn     = document.getElementById("refresh-btn");
const exportBtn      = document.getElementById("export-btn");
const exportBtn2     = document.getElementById("export-btn2");
const liveDot        = document.getElementById("live-dot");
const liveLabel      = document.getElementById("live-label");
const toastEl        = document.getElementById("toast");
const kpiSection     = document.getElementById("kpi-section");
const chartsSection  = document.getElementById("charts-section");
const leaderboardSec = document.getElementById("leaderboard-section");
const leaderBody     = document.getElementById("leaderboard-body");
const teamTotal      = document.getElementById("team-total");
const mtdBadge       = document.getElementById("mtd-badge");
const revenueChart   = document.getElementById("revenue-chart");
const salesBars      = document.getElementById("sales-bars");

// ─── Sidebar / Navigation ────────────────────────────────────
menuBtn.addEventListener("click", () => {
  sidebar.classList.add("open");
  overlay.classList.remove("hidden");
});

const closeSidebar = () => {
  sidebar.classList.remove("open");
  overlay.classList.add("hidden");
};
closeBtn.addEventListener("click", closeSidebar);
overlay.addEventListener("click", closeSidebar);

document.querySelectorAll(".nav-item").forEach((btn) => {
  btn.addEventListener("click", () => {
    state.activeNav = btn.dataset.view;
    document.querySelectorAll(".nav-item").forEach((b) => {
      b.classList.toggle("active", b === btn);
    });
    closeSidebar();
    renderAll();
  });
});

// ─── API ─────────────────────────────────────────────────────
async function loadReport() {
  if (state.loading) return;
  state.loading = true;
  setRefreshLoading(true);

  try {
    const res = await fetch(API_URL, {
      method: "POST",
      headers: {
        apikey: ANON_KEY,
        Authorization: `Bearer ${ANON_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ report_data: dateInput.value }),
    });
    if (!res.ok) throw new Error("API unavailable");
    const payload = await res.json();
    const report = Array.isArray(payload) ? payload[0] : payload;
    if (!report?.kpi_cards) throw new Error("Invalid data");
    state.data   = report;
    state.isLive = true;
    showToast("Live reporting metrics synced successfully", "success");
  } catch {
    state.data   = FALLBACK;
    state.isLive = false;
    showToast("Offline mode: Showing cached operational metrics", "info");
  } finally {
    state.loading = false;
    setRefreshLoading(false);
    updateLiveBadge();
    renderAll();
  }
}

function setRefreshLoading(on) {
  if (on) {
    refreshBtn.disabled = true;
    refreshBtn.innerHTML = `<svg class="icon-sm spin" xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg> Refresh report`;
  } else {
    refreshBtn.disabled = false;
    refreshBtn.innerHTML = `<i data-lucide="refresh-cw" class="icon-sm"></i> Refresh report`;
    lucide.createIcons({ nodes: [refreshBtn] });
  }
}

function updateLiveBadge() {
  liveDot.className  = `live-dot ${state.isLive ? "live" : "demo"}`;
  liveLabel.textContent = state.isLive ? "Live Supabase RPC" : "Demo dataset";
}

// ─── Toast ───────────────────────────────────────────────────
function showToast(msg, type) {
  if (state.toastTimer) clearTimeout(state.toastTimer);
  const icon = type === "success"
    ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`
    : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`;

  toastEl.className = `toast ${type}`;
  toastEl.innerHTML = `${icon}<span>${msg}</span>`;
  state.toastTimer = setTimeout(() => { toastEl.classList.add("hidden"); }, 4000);
}

// ─── Export ──────────────────────────────────────────────────
function exportJSON() {
  const json = JSON.stringify(state.data, null, 2);
  const url  = `data:text/json;charset=utf-8,${encodeURIComponent(json)}`;
  const a    = document.createElement("a");
  a.href     = url;
  a.download = `sales_report_${dateInput.value}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  showToast("Report exported to JSON file", "success");
}

exportBtn.addEventListener("click",  exportJSON);
exportBtn2.addEventListener("click", exportJSON);
refreshBtn.addEventListener("click", loadReport);

// ─── Render Helpers ──────────────────────────────────────────
function shouldShow(sections) {
  const nav = state.activeNav;
  return sections.some((s) => s === nav || s === "overview");
}

// ─── KPI Cards ───────────────────────────────────────────────
function renderKPI() {
  const show = state.activeNav === "overview" || state.activeNav === "orders";
  kpiSection.style.display = show ? "" : "none";
  if (!show) return;

  const kpi = state.data.kpi_cards;
  const cards = [
    { label:"Today's revenue",          value: money(kpi.TODAY_REVENUE), change:`+23.8% vs. prior month day`,                          icon:"wallet-cards",  positive:true },
    { label:"Today's sales",            value: number(kpi.TODAY_SALES),  change:`${number(kpi.PMSD_SALES)} on last month's day`,       icon:"shopping-bag",  positive:true },
    { label:"Month-to-date revenue",    value: money(kpi.MTD_REVENUE),   change:`+16.5% vs. last month`,                               icon:"activity",      positive:true },
    { label:"Month-to-date sales",      value: number(kpi.mtd_sales),    change:`${number(kpi.PM_SALES)} sales last month`,            icon:"users",         positive:true },
  ];

  kpiSection.innerHTML = cards.map(({ label, value, change, icon, positive }) => `
    <article class="kpi-card">
      <div class="kpi-card-top">
        <p class="kpi-label">${label}</p>
        <span class="kpi-icon"><i data-lucide="${icon}"></i></span>
      </div>
      <p class="kpi-value">${value}</p>
      <p class="kpi-change ${positive ? "positive" : "negative"}">
        <i data-lucide="${positive ? "arrow-up-right" : "arrow-down-right"}"></i>
        ${change}
      </p>
    </article>
  `).join("");

  lucide.createIcons({ nodes: [...kpiSection.querySelectorAll("[data-lucide]")] });
}

// ─── Revenue Chart ───────────────────────────────────────────
function renderRevenueChart() {
  const data = state.data.daily_metrics.map((item) => ({
    ...item,
    day: new Date(`${item.order_date}T12:00:00`).getDate(),
  }));

  const maxVal = Math.max(...data.map((d) => d.total_revenue), 1000);
  const minVal = Math.min(...data.map((d) => d.total_revenue), 0);
  const range  = Math.max(maxVal - minVal, 1);

  const yTicks = [maxVal, minVal + range * 0.66, minVal + range * 0.33, minVal];

  const pts = data.map((item, i) => {
    const x = data.length > 1 ? 4 + (i / (data.length - 1)) * 292 : 150;
    const y = 82 - ((item.total_revenue - minVal) / range) * 70;
    return { x, y, ...item };
  });

  const polyPoints = pts.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(" ");
  const areaPoints = `4,90 ${polyPoints} 296,90`;

  const fmtDate = (str) => {
    const d = new Date(`${str}T12:00:00`);
    return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
  };

  const n   = data.length;
  const x1  = data[0]?.order_date         ? fmtDate(data[0].order_date) : "";
  const x2  = data[Math.floor(n/3)]?.order_date ? fmtDate(data[Math.floor(n/3)].order_date) : "";
  const x3  = data[Math.floor(n*2/3)]?.order_date ? fmtDate(data[Math.floor(n*2/3)].order_date) : "";
  const x4  = data[n-1]?.order_date       ? fmtDate(data[n-1].order_date) : "";

  revenueChart.innerHTML = `
    <div class="rev-chart-wrap" id="rev-wrap">
      <div id="rev-tooltip" class="rev-tooltip hidden"></div>

      <div class="rev-y-axis">
        ${yTicks.map((v) => `
          <div class="rev-y-row">
            <span class="rev-y-label">$${(v/1000).toFixed(1)}k</span>
            <span class="rev-y-line"></span>
          </div>
        `).join("")}
      </div>

      <div class="rev-svg-wrap">
        <svg viewBox="0 0 300 100" preserveAspectRatio="none" id="rev-svg"
             aria-label="Daily revenue chart" role="img">
          <defs>
            <linearGradient id="revenueFill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stop-color="#b6f36b" stop-opacity="0.35"/>
              <stop offset="100%" stop-color="#b6f36b" stop-opacity="0"/>
            </linearGradient>
          </defs>
          <polygon points="${areaPoints}" fill="url(#revenueFill)"/>
          <polyline points="${polyPoints}" fill="none" stroke="#b6f36b"
                    stroke-width="1.8" vector-effect="non-scaling-stroke"/>
          ${pts.map((p, i) => `
            <circle
              data-i="${i}"
              cx="${p.x.toFixed(2)}"
              cy="${p.y.toFixed(2)}"
              r="2"
              fill="#b6f36b"
              stroke="#b6f36b"
              stroke-width="0"
              class="rev-dot"
              style="cursor:pointer;"
            />
          `).join("")}
        </svg>
      </div>

      <div class="rev-x-axis">
        <span>${x1}</span><span>${x2}</span><span>${x3}</span><span>${x4}</span>
      </div>
    </div>
  `;

  // Tooltip interaction
  const wrap      = document.getElementById("rev-wrap");
  const tooltip   = document.getElementById("rev-tooltip");
  const svg       = document.getElementById("rev-svg");
  const svgWrap   = svg.parentElement;

  svg.querySelectorAll(".rev-dot").forEach((circle) => {
    const i   = +circle.dataset.i;
    const pt  = pts[i];

    circle.addEventListener("mouseenter", () => {
      circle.setAttribute("r", "4");
      circle.setAttribute("fill", "#ffffff");
      circle.setAttribute("stroke-width", "2");

      const rect   = svgWrap.getBoundingClientRect();
      const wrapR  = wrap.getBoundingClientRect();
      const cx     = (pt.x / 300) * rect.width + rect.left;
      const cy     = (pt.y / 100) * rect.height + rect.top;

      tooltip.classList.remove("hidden");
      tooltip.innerHTML = `
        <p class="tt-date">${pt.order_date}</p>
        <p class="tt-rev">${money(pt.total_revenue)}</p>
        <p class="tt-sales">${pt.no_of_sales} sales</p>
      `;
      tooltip.style.left = `${cx - wrapR.left}px`;
      tooltip.style.top  = `${cy - wrapR.top - 8}px`;
    });

    circle.addEventListener("mouseleave", () => {
      circle.setAttribute("r", "2");
      circle.setAttribute("fill", "#b6f36b");
      circle.setAttribute("stroke-width", "0");
      tooltip.classList.add("hidden");
    });
  });
}

// ─── Sales Bars ──────────────────────────────────────────────
function renderSalesBars() {
  const raw     = state.data.monthly_metrics.slice(-6);
  const barData = raw.map((item) => ({ ...item, label: MONTHS[item.month - 1] }));
  const max     = Math.max(...barData.map((d) => d.no_of_sales), 1);

  salesBars.innerHTML = `
    <div class="bars-wrap">
      <div class="bars-tooltip-row" id="bars-tooltip-row" style="visibility:hidden">
        <span class="bt-label" id="bt-label"></span>
        <span class="bt-val"   id="bt-val"></span>
      </div>
      <div class="bars-area">
        <div class="bars-gridlines">
          <div class="bars-gridline"></div>
          <div class="bars-gridline"></div>
          <div class="bars-gridline"></div>
          <div class="bars-gridline"></div>
        </div>
        <div class="bars-columns">
          ${barData.map((item, i) => `
            <div class="bar-col" data-label="${item.label} ${item.year}" data-sales="${item.no_of_sales}">
              <div class="bar-fill ${i === barData.length - 1 ? "current" : ""}"
                   style="height:${Math.max((item.no_of_sales / max) * 90, 8)}%"
                   title="${item.label}: ${number(item.no_of_sales)} sales"></div>
            </div>
          `).join("")}
        </div>
      </div>
      <div class="bars-x-axis">
        ${barData.map((d) => `<span>${d.label}</span>`).join("")}
      </div>
    </div>
  `;

  const tRow  = document.getElementById("bars-tooltip-row");
  const tLbl  = document.getElementById("bt-label");
  const tVal  = document.getElementById("bt-val");

  salesBars.querySelectorAll(".bar-col").forEach((col) => {
    col.addEventListener("mouseenter", () => {
      tLbl.textContent = col.dataset.label;
      tVal.textContent = `${number(col.dataset.sales)} sales`;
      tRow.style.visibility = "visible";
    });
    col.addEventListener("mouseleave", () => {
      tRow.style.visibility = "hidden";
    });
  });
}

// ─── Charts Section ──────────────────────────────────────────
function renderCharts() {
  const show = state.activeNav === "overview" || state.activeNav === "performance";
  chartsSection.style.display = show ? "" : "none";
  if (!show) return;

  mtdBadge.textContent = `${money(state.data.kpi_cards.MTD_REVENUE)} MTD`;
  renderRevenueChart();
  renderSalesBars();
}

// ─── Leaderboard ─────────────────────────────────────────────
function renderLeaderboard() {
  const show = state.activeNav === "overview" || state.activeNav === "team";
  leaderboardSec.style.display = show ? "" : "none";
  if (!show) return;

  const reps   = state.data.leaderboard_metrics;
  const total  = reps.reduce((acc, r) => acc + (r.mtd_revenue ?? 0), 0);
  teamTotal.textContent = money(total);

  const rankBadge = (rank) => {
    if (rank === 1) return `<span class="rank-badge">🏆</span>`;
    if (rank === 2) return `<span class="rank-badge">🥈</span>`;
    if (rank === 3) return `<span class="rank-badge">🥉</span>`;
    return String(rank).padStart(2, "0");
  };

  const initials = (name) =>
    name.split(" ").map((p) => p[0]).join("");

  leaderBody.innerHTML = reps.length === 0
    ? `<tr><td colspan="5" class="empty-row">No sales representative found</td></tr>`
    : reps.map((rep, i) => `
        <tr>
          <td class="rank-cell">${rankBadge(i + 1)}</td>
          <td class="rep-cell">
            <span class="rep-avatar">${initials(rep.sales_representative)}</span>
            ${rep.sales_representative}
          </td>
          <td class="num-cell">${number(rep.today_sales)}</td>
          <td class="num-cell">${money(rep.today_revenue)}</td>
          <td class="mtd-cell">${money(rep.mtd_revenue)}</td>
        </tr>
      `).join("");
}

// ─── Render All ──────────────────────────────────────────────
function renderAll() {
  renderKPI();
  renderCharts();
  renderLeaderboard();
  lucide.createIcons();
}

// ─── Init ────────────────────────────────────────────────────
window.addEventListener("DOMContentLoaded", () => {
  lucide.createIcons();
  renderAll();
  loadReport();
});
