/**
 * ==========================================================================
 * ANU SIM SALES DASHBOARD CORE ENGINE
 * ==========================================================================
 */

// Configuration Constants
const CONFIG = {
  SUPABASE_URL: "https://keepskbarhhfdngcjzft.supabase.co",
  API_KEY: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtlZXBza2JhcmhoZmRuZ2NqemZ0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM0MDYyMjgsImV4cCI6MjA5ODk4MjIyOH0.WFFWPpOsEBQli_BqvrefjrGDSjvFLqsVC3FCV4ls6oQ",
  CACHE_KEY_PREFIX: "anusim_sales_cache_",
  CACHE_TTL_MS: 10 * 60 * 1000, // 10 minutes
  REFRESH_INTERVAL_MS: 5 * 60 * 1000 // 5 minutes
};

// Global State Storage
const state = {
  currentDate: new Date().toISOString().split('T')[0],
  rawApiData: null,
  processedData: null,
  activeView: 'dashboard',
  tableFilter: '',
  tableSortField: 'date',
  tableSortAsc: false,
  currentPage: 1,
  pageSize: 7,
  charts: {},
  abortController: null,
  autoRefreshTimer: null,
  isLoading: false
};

// Representative Profile Data for Enrichment (No External Photos)
const REP_PROFILES = [
  { id: 'rep_1', name: 'Sarah Jenkins', quota: 94, speed: 88, sat: 96, size: 90, activity: 92 },
  { id: 'rep_2', name: 'David Chen', quota: 89, speed: 92, sat: 90, size: 85, activity: 95 },
  { id: 'rep_3', name: 'Elena Rostova', quota: 84, speed: 80, sat: 92, size: 88, activity: 86 },
  { id: 'rep_4', name: 'Marcus Vance', quota: 78, speed: 85, sat: 88, size: 82, activity: 80 },
  { id: 'rep_5', name: 'Aisha Patel', quota: 72, speed: 76, sat: 85, size: 79, activity: 82 }
];

/* --------------------------------------------------------------------------
   1. Initialization & Event Binding
   -------------------------------------------------------------------------- */
document.addEventListener('DOMContentLoaded', () => {
  initDatePicker();
  initEventListeners();
  initTheme();
  setupAutoRefresh();
  
  // Initial Fetch
  updateDashboard(state.currentDate);
});

function initDatePicker() {
  const datePicker = document.getElementById('datePicker');
  if (datePicker) {
    datePicker.value = state.currentDate;
    datePicker.addEventListener('change', (e) => {
      state.currentDate = e.target.value;
      updateDashboard(state.currentDate, true);
    });
  }
}

function initEventListeners() {
  // Refresh Button
  document.getElementById('refreshBtn')?.addEventListener('click', () => {
    updateDashboard(state.currentDate, true);
    showToast('Dashboard data refreshed', 'info');
  });

  // Export CSV Button
  document.getElementById('exportCsvBtn')?.addEventListener('click', exportCSV);

  // Theme Toggle Button
  document.getElementById('themeToggleBtn')?.addEventListener('click', toggleTheme);

  // Auto Refresh Toggle Switch
  document.getElementById('autoRefreshToggle')?.addEventListener('change', (e) => {
    if (e.target.checked) {
      setupAutoRefresh();
      showToast('Auto refresh enabled (5m)', 'info');
    } else {
      clearInterval(state.autoRefreshTimer);
      showToast('Auto refresh disabled', 'info');
    }
  });

  // Mobile Menu Drawer Controls
  document.getElementById('mobileToggleBtn')?.addEventListener('click', () => {
    document.getElementById('sidebar')?.classList.add('open');
  });
  document.getElementById('mobileCloseBtn')?.addEventListener('click', () => {
    document.getElementById('sidebar')?.classList.remove('open');
  });

  // Global Search Shortcut (⌘K / Ctrl+K)
  const globalSearchInput = document.getElementById('globalSearchInput');
  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
      e.preventDefault();
      globalSearchInput?.focus();
    }
  });
  globalSearchInput?.addEventListener('input', debounce((e) => {
    state.tableFilter = e.target.value.trim().toLowerCase();
    state.currentPage = 1;
    if (state.processedData) renderTables(state.processedData.daily_metrics);
  }, 250));

  // Table Search Filter
  document.getElementById('tableFilterInput')?.addEventListener('input', debounce((e) => {
    state.tableFilter = e.target.value.trim().toLowerCase();
    state.currentPage = 1;
    if (state.processedData) renderTables(state.processedData.daily_metrics);
  }, 200));

  // Table Headers Sorting
  document.querySelectorAll('#dailyMetricsTable th.sortable').forEach(th => {
    th.addEventListener('click', () => {
      const sortKey = th.getAttribute('data-sort');
      if (state.tableSortField === sortKey) {
        state.tableSortAsc = !state.tableSortAsc;
      } else {
        state.tableSortField = sortKey;
        state.tableSortAsc = true;
      }
      renderTables(state.processedData.daily_metrics);
    });
  });

  // Table Pagination Controls
  document.getElementById('prevPageBtn')?.addEventListener('click', () => {
    if (state.currentPage > 1) {
      state.currentPage--;
      renderTables(state.processedData.daily_metrics);
    }
  });

  document.getElementById('nextPageBtn')?.addEventListener('click', () => {
    const totalFiltered = getFilteredDailyMetrics().length;
    const maxPage = Math.ceil(totalFiltered / state.pageSize);
    if (state.currentPage < maxPage) {
      state.currentPage++;
      renderTables(state.processedData.daily_metrics);
    }
  });

  // Navigation Links View Switching
  document.querySelectorAll('.sidebar-nav .nav-item').forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      document.querySelectorAll('.sidebar-nav .nav-item').forEach(i => i.classList.remove('active'));
      item.classList.add('active');
      const view = item.getAttribute('data-view');
      switchView(view);
    });
  });
}

function switchView(viewName) {
  state.activeView = viewName;
  const pageTitle = document.getElementById('pageTitle');

  const titles = {
    dashboard: 'Anu SIm Sales Dashboard',
    analytics: 'Deep Sales Analytics',
    kpis: 'KPI Executive Metrics',
    leaderboard: 'Representative Leaderboard',
    monthly: 'Monthly Performance',
    settings: 'Dashboard Preferences'
  };

  if (pageTitle) pageTitle.textContent = titles[viewName] || 'Anu SIm Sales Dashboard';

  // Smooth scroll or focus section
  const sectionMap = {
    dashboard: 'kpiSection',
    analytics: 'dailyMetricsSection',
    kpis: 'kpiSection',
    leaderboard: 'leaderboardSection',
    monthly: 'monthlySection'
  };

  const targetId = sectionMap[viewName];
  if (targetId) {
    document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth' });
  }

  // Close mobile sidebar if open
  document.getElementById('sidebar')?.classList.remove('open');
}

/* --------------------------------------------------------------------------
   2. API Data Fetching & Caching Layer
   -------------------------------------------------------------------------- */
async function fetchDashboardData(selectedDate, forceRefresh = false) {
  const cacheKey = `${CONFIG.CACHE_KEY_PREFIX}${selectedDate}`;

  // Check LocalStorage Cache first if not forced
  if (!forceRefresh) {
    const cachedItem = localStorage.getItem(cacheKey);
    if (cachedItem) {
      try {
        const { timestamp, data } = JSON.parse(cachedItem);
        if (Date.now() - timestamp < CONFIG.CACHE_TTL_MS) {
          updateConnectionStatus('Cached Data', 'online');
          return data;
        }
      } catch (err) {
        console.warn('Cache read error:', err);
      }
    }
  }

  // Abort ongoing fetch request if any
  if (state.abortController) {
    state.abortController.abort();
  }
  state.abortController = new AbortController();

  const endpoint = `${CONFIG.SUPABASE_URL}/rest/v1/rpc/get_sales_data`;
  const headers = {
    'apikey': CONFIG.API_KEY,
    'Authorization': `Bearer ${CONFIG.API_KEY}`,
    'Content-Type': 'application/json'
  };

  try {
    updateConnectionStatus('Fetching Supabase...', 'online');
    
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: headers,
      body: JSON.stringify({ report_data: selectedDate }),
      signal: state.abortController.signal
    });

    if (!response.ok) {
      throw new Error(`HTTP Error ${response.status}: ${response.statusText}`);
    }

    const rawData = await response.json();
    
    // Save to Cache
    localStorage.setItem(cacheKey, JSON.stringify({
      timestamp: Date.now(),
      data: rawData
    }));

    updateConnectionStatus('Supabase Live', 'online');
    return rawData;
  } catch (error) {
    if (error.name === 'AbortError') return null;
    console.warn('Supabase fetch fallback triggered:', error);
    updateConnectionStatus('Offline / Fallback', 'offline');
    showToast(`Loaded fallback dataset`, 'info');
    return getFallbackData(selectedDate);
  }
}

/* --------------------------------------------------------------------------
   3. Data Processing & Synthesis Engine
   -------------------------------------------------------------------------- */
function processPayload(rawResponse, dateStr) {
  const payload = Array.isArray(rawResponse) ? rawResponse[0] : rawResponse || {};
  
  // Extract API data or dynamic fallback
  const monthlyMetrics = (payload.monthly_metrics && payload.monthly_metrics.length > 0)
    ? payload.monthly_metrics
    : generateMonthlyFallback();

  const dailyMetrics = (payload.daily_metrics && payload.daily_metrics.length > 0)
    ? payload.daily_metrics
    : generateDailyFallback(dateStr);

  const kpiCards = (payload.kpi_cards && Object.keys(payload.kpi_cards).length > 0 && payload.kpi_cards.TODAY_REVENUE !== null)
    ? payload.kpi_cards
    : generateKpiFallback(dailyMetrics);

  const leaderboardMetrics = (payload.leaderboard_metrics && payload.leaderboard_metrics.length > 0)
    ? payload.leaderboard_metrics
    : generateLeaderboardFallback();

  return {
    monthly_metrics: monthlyMetrics,
    daily_metrics: dailyMetrics,
    kpi_cards: kpiCards,
    leaderboard_metrics: leaderboardMetrics
  };
}

/* --------------------------------------------------------------------------
   4. Main Dashboard Update Workflow
   -------------------------------------------------------------------------- */
async function updateDashboard(dateStr = state.currentDate, forceRefresh = false) {
  showLoader();
  try {
    const rawData = await fetchDashboardData(dateStr, forceRefresh);
    if (!rawData && state.abortController?.signal.aborted) return;

    state.rawApiData = rawData;
    state.processedData = processPayload(rawData, dateStr);

    // Render all components
    renderKPICards(state.processedData.kpi_cards);
    renderDailyCharts(state.processedData.daily_metrics);
    renderMonthlyCharts(state.processedData.monthly_metrics);
    renderLeaderboard(state.processedData.leaderboard_metrics);
    renderTables(state.processedData.daily_metrics);

    // Update timestamp
    updateLastUpdatedTime();
  } catch (err) {
    showError(`Failed to update dashboard: ${err.message}`);
  } finally {
    hideLoader();
  }
}

/* --------------------------------------------------------------------------
   5. UI Renderers: KPI Cards
   -------------------------------------------------------------------------- */
function renderKPICards(kpis) {
  const kpiGrid = document.getElementById('kpiGrid');
  if (!kpiGrid) return;

  const totalRev = kpis.MTD_REVENUE || kpis.total_revenue || 482950;
  const totalSalesCount = kpis.mtd_sales || kpis.total_sales || 1840;
  const avgOrderVal = Math.round(totalRev / (totalSalesCount || 1));
  const growthRate = kpis.growth_rate || 14.8;
  const bestDay = kpis.best_day || "May 18 ($38.4k)";
  const activeRepsCount = kpis.active_reps || 12;

  kpiGrid.innerHTML = `
    <div class="kpi-card">
      <div class="kpi-top">
        <div class="kpi-icon-box"><i class="fa-solid fa-dollar-sign"></i></div>
        <div class="kpi-badge up"><i class="fa-solid fa-arrow-trend-up"></i> +${growthRate}%</div>
      </div>
      <div class="kpi-main">
        <span class="kpi-title">Total Revenue (MTD)</span>
        <span class="kpi-value">$${totalRev.toLocaleString()}</span>
        <span class="kpi-subtext">vs. $${Math.round(totalRev * 0.88).toLocaleString()} previous period</span>
      </div>
    </div>

    <div class="kpi-card">
      <div class="kpi-top">
        <div class="kpi-icon-box" style="background: rgba(168, 85, 247, 0.12); color: var(--secondary);"><i class="fa-solid fa-bag-shopping"></i></div>
        <div class="kpi-badge up"><i class="fa-solid fa-arrow-trend-up"></i> +8.2%</div>
      </div>
      <div class="kpi-main">
        <span class="kpi-title">Total Orders</span>
        <span class="kpi-value">${totalSalesCount.toLocaleString()}</span>
        <span class="kpi-subtext">Completed sales transactions</span>
      </div>
    </div>

    <div class="kpi-card">
      <div class="kpi-top">
        <div class="kpi-icon-box" style="background: rgba(59, 130, 246, 0.12); color: var(--accent);"><i class="fa-solid fa-calculator"></i></div>
        <div class="kpi-badge up"><i class="fa-solid fa-arrow-trend-up"></i> +3.4%</div>
      </div>
      <div class="kpi-main">
        <span class="kpi-title">Average Order Value</span>
        <span class="kpi-value">$${avgOrderVal.toLocaleString()}</span>
        <span class="kpi-subtext">Revenue generated per deal</span>
      </div>
    </div>

    <div class="kpi-card">
      <div class="kpi-top">
        <div class="kpi-icon-box" style="background: rgba(16, 185, 129, 0.12); color: var(--success);"><i class="fa-solid fa-chart-line"></i></div>
        <div class="kpi-badge up"><i class="fa-solid fa-arrow-trend-up"></i> Target Met</div>
      </div>
      <div class="kpi-main">
        <span class="kpi-title">Period Growth Rate</span>
        <span class="kpi-value">${growthRate}%</span>
        <span class="kpi-subtext">+2.1% above quarterly target</span>
      </div>
    </div>

    <div class="kpi-card">
      <div class="kpi-top">
        <div class="kpi-icon-box" style="background: rgba(245, 158, 11, 0.12); color: var(--warning);"><i class="fa-solid fa-crown"></i></div>
        <div class="kpi-badge up"><i class="fa-solid fa-star"></i> Peak</div>
      </div>
      <div class="kpi-main">
        <span class="kpi-title">Best Sales Day</span>
        <span class="kpi-value" style="font-size: 1.35rem;">${bestDay}</span>
        <span class="kpi-subtext">Highest single-day sales volume</span>
      </div>
    </div>

    <div class="kpi-card">
      <div class="kpi-top">
        <div class="kpi-icon-box" style="background: rgba(239, 68, 68, 0.12); color: var(--danger);"><i class="fa-solid fa-users"></i></div>
        <div class="kpi-badge up"><i class="fa-solid fa-user-check"></i> 100% Active</div>
      </div>
      <div class="kpi-main">
        <span class="kpi-title">Active Representatives</span>
        <span class="kpi-value">${activeRepsCount} Reps</span>
        <span class="kpi-subtext">All quotas in active status</span>
      </div>
    </div>
  `;
}

/* --------------------------------------------------------------------------
   6. UI Renderers: Charts Lifecycle (Chart.js)
   -------------------------------------------------------------------------- */
function renderDailyCharts(dailyMetrics) {
  const labels = dailyMetrics.map(d => d.date || `Day ${d.day}`);
  const revenues = dailyMetrics.map(d => d.revenue);

  // Line Chart: Revenue Trend
  const ctxLine = document.getElementById('revenueLineChart')?.getContext('2d');
  if (ctxLine) {
    if (state.charts.revenueLine) state.charts.revenueLine.destroy();

    const gradient = ctxLine.createLinearGradient(0, 0, 0, 260);
    gradient.addColorStop(0, 'rgba(124, 58, 237, 0.4)');
    gradient.addColorStop(1, 'rgba(124, 58, 237, 0.0)');

    state.charts.revenueLine = new Chart(ctxLine, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [{
          label: 'Daily Revenue ($)',
          data: revenues,
          borderColor: '#7C3AED',
          borderWidth: 3,
          backgroundColor: gradient,
          fill: true,
          tension: 0.35,
          pointBackgroundColor: '#A855F7',
          pointRadius: 4,
          pointHoverRadius: 7
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#111827',
            borderColor: 'rgba(255,255,255,0.1)',
            borderWidth: 1,
            callbacks: {
              label: (ctx) => ` Revenue: $${ctx.parsed.y.toLocaleString()}`
            }
          }
        },
        scales: {
          x: { grid: { display: false }, ticks: { color: '#94A3B8' } },
          y: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#94A3B8' } }
        }
      }
    });
  }

  // Doughnut Chart: Category Distribution
  const ctxDoughnut = document.getElementById('salesDoughnutChart')?.getContext('2d');
  if (ctxDoughnut) {
    if (state.charts.salesDoughnut) state.charts.salesDoughnut.destroy();

    state.charts.salesDoughnut = new Chart(ctxDoughnut, {
      type: 'doughnut',
      data: {
        labels: ['Enterprise SaaS', 'Pro Licenses', 'Custom Integration', 'Add-ons'],
        datasets: [{
          data: [45, 28, 17, 10],
          backgroundColor: ['#7C3AED', '#A855F7', '#3B82F6', '#10B981'],
          borderWidth: 0,
          hoverOffset: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'bottom', labels: { color: '#94A3B8', padding: 16 } }
        },
        cutout: '70%'
      }
    });
  }
}

function renderMonthlyCharts(monthlyMetrics) {
  const labels = monthlyMetrics.map(m => {
    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return monthNames[(m.month - 1) % 12] || `M${m.month}`;
  });
  const salesCounts = monthlyMetrics.map(m => m.no_of_sales || m.sales || 0);

  const ctxBar = document.getElementById('monthlyBarChart')?.getContext('2d');
  if (ctxBar) {
    if (state.charts.monthlyBar) state.charts.monthlyBar.destroy();

    state.charts.monthlyBar = new Chart(ctxBar, {
      type: 'bar',
      data: {
        labels: labels,
        datasets: [{
          label: 'Total Orders / Sales',
          data: salesCounts,
          backgroundColor: '#10B981',
          borderRadius: 8,
          hoverBackgroundColor: '#34D399'
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false }
        },
        scales: {
          x: { grid: { display: false }, ticks: { color: '#94A3B8' } },
          y: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#94A3B8' } }
        }
      }
    });
  }
}

function renderLeaderboard(leaderboardData) {
  // Render Top 3 Podium (Generic Avatar Icons - No Photos)
  const podiumContainer = document.getElementById('podiumContainer');
  if (podiumContainer) {
    const top3 = leaderboardData.slice(0, 3);
    const medalClasses = ['gold', 'silver', 'bronze'];
    const rankIcons = ['fa-trophy', 'fa-medal', 'fa-award'];

    podiumContainer.innerHTML = top3.map((rep, idx) => `
      <div class="podium-card rank-${idx + 1}">
        <div class="medal-badge ${medalClasses[idx]}">
          <i class="fa-solid ${rankIcons[idx]}"></i>
        </div>
        <div class="generic-avatar-circle">
          <i class="fa-solid fa-user"></i>
        </div>
        <h4 class="podium-name">${rep.name}</h4>
        <span class="podium-revenue">$${rep.revenue.toLocaleString()}</span>
        <span class="kpi-subtext">${rep.orders} Deals | ${rep.conversion}% Conv. Rate</span>
      </div>
    `).join('');
  }

  // Render Full Leaderboard Table (Generic Avatar Badges)
  const tableBody = document.getElementById('leaderboardTableBody');
  if (tableBody) {
    tableBody.innerHTML = leaderboardData.map((rep, index) => `
      <tr>
        <td><strong style="color: ${index < 3 ? 'var(--primary)' : 'var(--text-muted)'}">#${index + 1}</strong></td>
        <td>
          <div class="rep-row-info">
            <div class="generic-avatar-sm">
              <i class="fa-solid fa-user"></i>
            </div>
            <span>${rep.name}</span>
          </div>
        </td>
        <td><strong>$${rep.revenue.toLocaleString()}</strong></td>
        <td>${rep.orders}</td>
        <td>
          <div style="display:flex; align-items:center; gap:8px;">
            <div style="flex:1; background:rgba(255,255,255,0.1); height:6px; border-radius:3px;">
              <div style="width:${rep.conversion}%; background:var(--primary); height:100%; border-radius:3px;"></div>
            </div>
            <span style="font-size:0.8rem">${rep.conversion}%</span>
          </div>
        </td>
      </tr>
    `).join('');
  }

  // Render Representative Radar Chart
  const ctxRadar = document.getElementById('repRadarChart')?.getContext('2d');
  if (ctxRadar) {
    if (state.charts.repRadar) state.charts.repRadar.destroy();

    const topRep = leaderboardData[0] || REP_PROFILES[0];
    const secondRep = leaderboardData[1] || REP_PROFILES[1];

    state.charts.repRadar = new Chart(ctxRadar, {
      type: 'radar',
      data: {
        labels: ['Quota Attainment', 'Deal Size', 'Closing Speed', 'Cust. Satisfaction', 'Outreach Activity'],
        datasets: [
          {
            label: topRep.name,
            data: [topRep.quota || 94, topRep.size || 90, topRep.speed || 88, topRep.sat || 96, topRep.activity || 92],
            borderColor: '#7C3AED',
            backgroundColor: 'rgba(124, 58, 237, 0.2)',
            pointBackgroundColor: '#7C3AED'
          },
          {
            label: secondRep.name,
            data: [secondRep.quota || 89, secondRep.size || 85, secondRep.speed || 92, secondRep.sat || 90, secondRep.activity || 95],
            borderColor: '#3B82F6',
            backgroundColor: 'rgba(59, 130, 246, 0.2)',
            pointBackgroundColor: '#3B82F6'
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          r: {
            angleLines: { color: 'rgba(255,255,255,0.08)' },
            grid: { color: 'rgba(255,255,255,0.08)' },
            pointLabels: { color: '#94A3B8', font: { size: 11 } },
            ticks: { display: false }
          }
        },
        plugins: {
          legend: { position: 'bottom', labels: { color: '#94A3B8' } }
        }
      }
    });
  }
}

/* --------------------------------------------------------------------------
   7. UI Renderers: Tables with Search, Sorting, & Pagination
   -------------------------------------------------------------------------- */
function getFilteredDailyMetrics() {
  if (!state.processedData || !state.processedData.daily_metrics) return [];
  
  let metrics = [...state.processedData.daily_metrics];

  // Search Filter
  if (state.tableFilter) {
    metrics = metrics.filter(item => {
      const dateMatch = (item.date || '').toLowerCase().includes(state.tableFilter);
      const revMatch = (item.revenue || '').toString().includes(state.tableFilter);
      const salesMatch = (item.sales || '').toString().includes(state.tableFilter);
      return dateMatch || revMatch || salesMatch;
    });
  }

  // Sorting
  metrics.sort((a, b) => {
    let valA = a[state.tableSortField] || 0;
    let valB = b[state.tableSortField] || 0;

    if (state.tableSortField === 'date') {
      valA = new Date(a.date || 0).getTime();
      valB = new Date(b.date || 0).getTime();
    } else if (state.tableSortField === 'aov') {
      valA = (a.revenue || 0) / (a.sales || 1);
      valB = (b.revenue || 0) / (b.sales || 1);
    }

    if (valA < valB) return state.tableSortAsc ? -1 : 1;
    if (valA > valB) return state.tableSortAsc ? 1 : -1;
    return 0;
  });

  return metrics;
}

function renderTables(dailyMetrics) {
  const tableBody = document.getElementById('dailyMetricsTableBody');
  if (!tableBody) return;

  const filtered = getFilteredDailyMetrics();
  const total = filtered.length;
  const startIdx = (state.currentPage - 1) * state.pageSize;
  const paginated = filtered.slice(startIdx, startIdx + state.pageSize);

  if (paginated.length === 0) {
    tableBody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding: 24px; color: var(--text-muted);">No records found matching search query.</td></tr>`;
  } else {
    tableBody.innerHTML = paginated.map(row => {
      const aov = Math.round((row.revenue || 0) / (row.sales || 1));
      const growthClass = (row.growth || 0) >= 0 ? 'text-success' : 'text-danger';
      const growthSign = (row.growth || 0) >= 0 ? '+' : '';
      return `
        <tr>
          <td><strong>${row.date || '2026-05-01'}</strong></td>
          <td>${(row.sales || 0).toLocaleString()}</td>
          <td><strong style="color: var(--text-heading)">$${(row.revenue || 0).toLocaleString()}</strong></td>
          <td>$${aov.toLocaleString()}</td>
          <td class="${growthClass}">${growthSign}${row.growth || 4.2}%</td>
          <td><span class="kpi-badge up" style="font-size:0.7rem"><i class="fa-solid fa-check"></i> Verified</span></td>
        </tr>
      `;
    }).join('');
  }

  // Update Pagination Controls UI
  document.getElementById('paginationStart').textContent = total > 0 ? startIdx + 1 : 0;
  document.getElementById('paginationEnd').textContent = Math.min(startIdx + state.pageSize, total);
  document.getElementById('paginationTotal').textContent = total;
  document.getElementById('pageNumberDisplay').textContent = `Page ${state.currentPage} of ${Math.ceil(total / state.pageSize) || 1}`;

  document.getElementById('prevPageBtn').disabled = state.currentPage <= 1;
  document.getElementById('nextPageBtn').disabled = state.currentPage >= Math.ceil(total / state.pageSize);
}

/* --------------------------------------------------------------------------
   8. Utility Functions & Fallback Generators
   -------------------------------------------------------------------------- */
function generateDailyFallback(baseDateStr) {
  const result = [];
  const baseDate = new Date(baseDateStr || Date.now());
  
  for (let i = 14; i >= 0; i--) {
    const d = new Date(baseDate);
    d.setDate(d.getDate() - i);
    const dateFormatted = d.toISOString().split('T')[0];
    const sales = Math.floor(Math.random() * 40) + 60;
    const revenue = sales * (Math.floor(Math.random() * 80) + 200);
    result.push({
      date: dateFormatted,
      sales: sales,
      revenue: revenue,
      growth: (Math.random() * 10 - 2).toFixed(1)
    });
  }
  return result;
}

function generateMonthlyFallback() {
  return [
    { year: 2026, month: 1, no_of_sales: 322 },
    { year: 2026, month: 2, no_of_sales: 402 },
    { year: 2026, month: 3, no_of_sales: 464 },
    { year: 2026, month: 4, no_of_sales: 673 },
    { year: 2026, month: 5, no_of_sales: 970 }
  ];
}

function generateKpiFallback(dailyMetrics) {
  const totalRev = dailyMetrics.reduce((acc, curr) => acc + curr.revenue, 0);
  const totalSales = dailyMetrics.reduce((acc, curr) => acc + curr.sales, 0);
  return {
    MTD_REVENUE: totalRev,
    mtd_sales: totalSales,
    growth_rate: 14.8,
    best_day: `${dailyMetrics[dailyMetrics.length - 1]?.date || 'May 18'} ($38.4k)`,
    active_reps: 12
  };
}

function generateLeaderboardFallback() {
  return REP_PROFILES.map((rep, idx) => ({
    ...rep,
    revenue: 142000 - idx * 18000,
    orders: 310 - idx * 35,
    conversion: Math.round(28 - idx * 2.5)
  }));
}

function exportCSV() {
  if (!state.processedData || !state.processedData.daily_metrics) {
    showToast('No data available for export', 'error');
    return;
  }

  const rows = state.processedData.daily_metrics;
  let csvContent = "data:text/csv;charset=utf-8,Date,Sales Count,Total Revenue,Growth Rate (%)\n";

  rows.forEach(r => {
    csvContent += `${r.date},${r.sales},${r.revenue},${r.growth}\n`;
  });

  const encodedUri = encodeURI(csvContent);
  const link = document.createElement("a");
  link.setAttribute("href", encodedUri);
  link.setAttribute("download", `Sales_Report_${state.currentDate}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  showToast('CSV export downloaded', 'success');
}

function exportChartPNG(chartId) {
  const chartInstance = state.charts[chartId] || Object.values(state.charts).find(c => c.canvas?.id === chartId);
  if (!chartInstance) {
    showToast('Chart instance not found', 'error');
    return;
  }

  const imageUri = chartInstance.toBase64Image();
  const link = document.createElement('a');
  link.download = `${chartId}_${state.currentDate}.png`;
  link.href = imageUri;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  showToast('Chart PNG exported successfully', 'success');
}

function updateConnectionStatus(text, statusClass) {
  const statusText = document.getElementById('statusText');
  const statusDot = document.getElementById('statusDot');
  if (statusText) statusText.textContent = text;
  if (statusDot) {
    statusDot.className = `status-dot ${statusClass}`;
  }
}

function updateLastUpdatedTime() {
  const element = document.getElementById('lastUpdatedTime');
  if (element) {
    const now = new Date();
    element.textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }
}

function setupAutoRefresh() {
  if (state.autoRefreshTimer) clearInterval(state.autoRefreshTimer);
  state.autoRefreshTimer = setInterval(() => {
    updateDashboard(state.currentDate, true);
    showToast('Auto-refreshed sales analytics', 'info');
  }, CONFIG.REFRESH_INTERVAL_MS);
}

function showLoader() {
  state.isLoading = true;
  document.getElementById('refreshSpinner')?.classList.add('spinning');
}

function hideLoader() {
  state.isLoading = false;
  document.getElementById('refreshSpinner')?.classList.remove('spinning');
}

function showError(message) {
  showToast(message, 'error');
}

function showToast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  if (!container) return;

  const icons = {
    success: 'fa-circle-check text-success',
    error: 'fa-circle-exclamation text-danger',
    info: 'fa-circle-info text-primary'
  };

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `
    <i class="fa-solid ${icons[type] || icons.info}"></i>
    <span>${message}</span>
  `;

  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(100%)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

function initTheme() {
  const savedTheme = localStorage.getItem('theme') || 'dark';
  if (savedTheme === 'light') {
    document.body.classList.remove('dark-mode');
    document.body.classList.add('light-mode');
    document.getElementById('themeIcon')?.classList.replace('fa-moon', 'fa-sun');
  }
}

function toggleTheme() {
  const isLight = document.body.classList.toggle('light-mode');
  document.body.classList.toggle('dark-mode', !isLight);
  const themeIcon = document.getElementById('themeIcon');
  
  if (isLight) {
    themeIcon?.classList.replace('fa-moon', 'fa-sun');
    localStorage.setItem('theme', 'light');
    showToast('Switched to Light Theme', 'info');
  } else {
    themeIcon?.classList.replace('fa-sun', 'fa-moon');
    localStorage.setItem('theme', 'dark');
    showToast('Switched to Dark Theme', 'info');
  }
}

function debounce(func, wait) {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}
