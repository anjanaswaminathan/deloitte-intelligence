/* Deloitte Company Intelligence Platform — Interactive Frontend */

let APP_DATA = null;
const charts = {};

async function loadDashboardData() {
  try {
    const resp = await fetch("data/dashboard_data.json", { cache: "no-store" });
    if (resp.ok) {
      APP_DATA = await resp.json();
      return APP_DATA;
    }
  } catch (err) {
    // Fallback to window.DELOITTE_DATA when opened via file://
  }
  if (window.DELOITTE_DATA) {
    APP_DATA = window.DELOITTE_DATA;
    return APP_DATA;
  }
  throw new Error("Could not load dashboard_data.json or dashboard_data.js");
}

function initials(name) {
  return name
    .replace(/&/g, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
}

function escapeHtml(str) {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderOverview(data) {
  const profile = data.company_profile;
  const dq = data.data_quality_report;

  document.getElementById("aiCompanySummary").textContent = profile.ai_company_summary;
  document.getElementById("kpiRevenue").textContent = `$${profile.revenue_fy2025_usd_b}B`;
  document.getElementById("kpiEmployees").textContent = profile.employees_fy2025.toLocaleString();
  document.getElementById("kpiLeaders").textContent = data.leadership.length;
  document.getElementById("kpiDedupNote").textContent =
    `Deduplicated from ${dq.deduplication_metrics.raw_records_collected} raw records (${dq.deduplication_metrics.duplicates_removed} merged)`;
  document.getElementById("kpiNetwork").textContent = data.network.length;

  // Corporate Profile Snapshot
  const metaItems = [
    ["Legal Name", profile.legal_name],
    ["Industry", profile.industry],
    ["Global HQ", profile.headquarters],
    ["US Exec Office", profile.us_executive_office],
    ["Founders", profile.founders.join(" • ")],
    ["Domains", profile.business_domain],
    ["AI Engine", profile.ai_engine_used],
  ];
  document.getElementById("profileMeta").innerHTML = metaItems
    .map(
      ([label, val]) => `
      <div class="profile-meta-row">
        <dt>${escapeHtml(label)}</dt>
        <dd>${escapeHtml(val)}</dd>
      </div>`
    )
    .join("");

  // Social links
  const socialLabels = {
    website: "Official Website",
    linkedin: "LinkedIn",
    twitter_x: "X / Twitter",
    youtube: "YouTube",
    instagram: "Instagram",
    facebook: "Facebook",
  };
  document.getElementById("socialBar").innerHTML = Object.entries(profile.social_links)
    .map(
      ([k, url]) => `
      <a class="social-chip" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">
        <span>${escapeHtml(socialLabels[k] || k)}</span> &#8599;
      </a>`
    )
    .join("");

  // Timeline
  document.getElementById("timelineTrack").innerHTML = profile.milestones
    .map(
      (m) => `
      <div class="timeline-item">
        <span class="timeline-year">${escapeHtml(m.year)}</span>
        <p>${escapeHtml(m.event)}</p>
      </div>`
    )
    .join("");

  // Committees
  document.getElementById("committeesList").innerHTML = profile.governance_committees
    .map((c) => `<li>${escapeHtml(c)}</li>`)
    .join("");
}

function renderCharts(data) {
  Chart.defaults.color = "#94a3b8";
  Chart.defaults.borderColor = "rgba(34, 48, 73, 0.7)";
  Chart.defaults.font.family = "'Inter', sans-serif";

  // 1. Financials Revenue & Headcount Dual Axis
  const fin = data.financials;
  charts.financials = new Chart(document.getElementById("financialsChart"), {
    type: "bar",
    data: {
      labels: fin.map((f) => f.fiscal_year),
      datasets: [
        {
          label: "Revenue (USD Billions)",
          data: fin.map((f) => f.revenue_usd_billions),
          backgroundColor: "rgba(134, 188, 37, 0.75)",
          borderColor: "#86bc25",
          borderWidth: 1,
          borderRadius: 6,
          yAxisID: "y",
        },
        {
          label: "Global Employees",
          data: fin.map((f) => f.employees),
          type: "line",
          borderColor: "#38bdf8",
          backgroundColor: "#38bdf8",
          tension: 0.3,
          pointRadius: 4,
          yAxisID: "y1",
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { position: "bottom" } },
      scales: {
        y: {
          position: "left",
          title: { display: true, text: "Revenue ($B)" },
          beginAtZero: false,
          min: 40,
        },
        y1: {
          position: "right",
          grid: { drawOnChartArea: false },
          title: { display: true, text: "Workforce" },
          min: 300000,
        },
      },
    },
  });

  // 2. Leadership Distribution by Category
  const leadAgg = data.sql_aggregations.leadership_by_category;
  charts.leadership = new Chart(document.getElementById("leadershipChart"), {
    type: "doughnut",
    data: {
      labels: leadAgg.map((r) => r.category),
      datasets: [
        {
          data: leadAgg.map((r) => r.count),
          backgroundColor: ["#86bc25", "#38bdf8", "#818cf8", "#f59e0b"],
          borderColor: "#121b2b",
          borderWidth: 3,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: "62%",
      plugins: { legend: { position: "bottom" } },
    },
  });

  // 3. Services FY25 Growth Rate
  const srvs = [...data.services].sort((a, b) => b.fy25_growth_pct - a.fy25_growth_pct);
  charts.services = new Chart(document.getElementById("servicesChart"), {
    type: "bar",
    data: {
      labels: srvs.map((s) => s.service_name),
      datasets: [
        {
          label: "FY25 Local Currency Growth (%)",
          data: srvs.map((s) => s.fy25_growth_pct),
          backgroundColor: "rgba(56, 189, 248, 0.72)",
          borderColor: "#38bdf8",
          borderWidth: 1,
          borderRadius: 6,
        },
      ],
    },
    options: {
      indexAxis: "y",
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: {
          beginAtZero: true,
          max: 7,
          title: { display: true, text: "FY25 Growth (%)" },
        },
      },
    },
  });

  // 4. Locations by Region
  const locAgg = data.sql_aggregations.locations_by_region;
  charts.locations = new Chart(document.getElementById("locationsChart"), {
    type: "bar",
    data: {
      labels: locAgg.map((l) => l.region),
      datasets: [
        {
          label: "Major Operating Hubs Tracked",
          data: locAgg.map((l) => l.count),
          backgroundColor: ["#86bc25", "#38bdf8", "#818cf8"],
          borderRadius: 8,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        y: { beginAtZero: true, ticks: { stepSize: 1 } },
      },
    },
  });
}

function setupLeadershipSection(data) {
  const leaders = data.leadership;
  const roleSelect = document.getElementById("roleFilter");
  const regionSelect = document.getElementById("regionFilter");
  const searchInput = document.getElementById("leaderSearch");

  const roles = [...new Set(leaders.map((l) => l.role_category))];
  roles.forEach((r) => {
    const opt = document.createElement("option");
    opt.value = r;
    opt.textContent = r;
    roleSelect.appendChild(opt);
  });

  const regions = [...new Set(leaders.map((l) => l.region.split(" (")[0]))];
  regions.forEach((reg) => {
    const opt = document.createElement("option");
    opt.value = reg;
    opt.textContent = reg;
    regionSelect.appendChild(opt);
  });

  function renderLeaders() {
    const q = searchInput.value.trim().toLowerCase();
    const roleVal = roleSelect.value;
    const regionVal = regionSelect.value;

    const filtered = leaders.filter((l) => {
      const matchesRole = roleVal === "ALL" || l.role_category === roleVal;
      const matchesRegion = regionVal === "ALL" || l.region.startsWith(regionVal);
      const hay = `${l.name} ${l.designation} ${l.entity} ${l.region} ${l.background}`.toLowerCase();
      const matchesQuery = !q || hay.includes(q);
      return matchesRole && matchesRegion && matchesQuery;
    });

    document.getElementById("leaderResultsMeta").textContent =
      `Showing ${filtered.length} of ${leaders.length} verified leadership & founder profiles`;

    const grid = document.getElementById("leadersGrid");
    if (!filtered.length) {
      grid.innerHTML = `<div class="panel">No leadership profiles match your current filter. Try resetting filters.</div>`;
      return;
    }

    grid.innerHTML = filtered
      .map(
        (l) => `
        <article class="leader-card" data-leader-id="${escapeHtml(l.leader_id)}" tabindex="0">
          <div class="leader-top">
            <div class="avatar">${escapeHtml(initials(l.name))}</div>
            <div>
              <h3 class="leader-name">${escapeHtml(l.name)}</h3>
              <p class="leader-role">${escapeHtml(l.designation)}</p>
            </div>
          </div>
          <p class="leader-bio">${escapeHtml(l.background)}</p>
          <div class="leader-footer">
            <span class="pill pill-muted">${escapeHtml(l.role_category)}</span>
            <span class="text-green">${l.linkedin_url ? "LinkedIn Verified" : "Inspect Profile &rarr;"}</span>
          </div>
        </article>`
      )
      .join("");

    grid.querySelectorAll(".leader-card").forEach((card) => {
      const open = () => {
        const id = card.getAttribute("data-leader-id");
        const leader = leaders.find((x) => x.leader_id === id);
        if (leader) openLeaderModal(leader);
      };
      card.addEventListener("click", open);
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          open();
        }
      });
    });
  }

  searchInput.addEventListener("input", renderLeaders);
  roleSelect.addEventListener("change", renderLeaders);
  regionSelect.addEventListener("change", renderLeaders);
  document.getElementById("resetLeaderFilters").addEventListener("click", () => {
    searchInput.value = "";
    roleSelect.value = "ALL";
    regionSelect.value = "ALL";
    renderLeaders();
  });

  renderLeaders();
}

function openLeaderModal(leader) {
  const modal = document.getElementById("leaderModal");
  const body = document.getElementById("modalBody");
  body.innerHTML = `
    <div class="leader-top" style="margin-bottom: 14px;">
      <div class="avatar" style="width:54px;height:54px;font-size:1.1rem;">${escapeHtml(initials(leader.name))}</div>
      <div>
        <h2 id="modalName" style="margin-bottom:4px;">${escapeHtml(leader.name)}</h2>
        <p class="leader-role" style="font-size:0.95rem;">${escapeHtml(leader.designation)}</p>
      </div>
    </div>
    <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px;">
      <span class="pill pill-green">${escapeHtml(leader.role_category)}</span>
      <span class="pill pill-muted">${escapeHtml(leader.entity)}</span>
      <span class="pill pill-muted">${escapeHtml(leader.region)}</span>
    </div>
    <p style="color:#cbd5e1;margin:0 0 14px;">${escapeHtml(leader.ai_summary || leader.background)}</p>
    <div class="audit-item" style="margin-bottom:16px;">
      <strong>Provenance &amp; Tenure</strong>
      <span class="muted small">Tenure: ${escapeHtml(leader.tenure_note)} &bull; Source: ${escapeHtml(leader.source)}</span>
    </div>
    <div style="display:flex;flex-wrap:wrap;gap:10px;">
      ${
        leader.profile_url
          ? `<a class="btn btn-outline btn-sm" href="${escapeHtml(leader.profile_url)}" target="_blank" rel="noopener noreferrer">Official Profile / Reference &#8599;</a>`
          : ""
      }
      ${
        leader.linkedin_url
          ? `<a class="btn btn-outline btn-sm" style="border-color:#86bc25;color:#86bc25;" href="${escapeHtml(leader.linkedin_url)}" target="_blank" rel="noopener noreferrer">Verified LinkedIn &#8599;</a>`
          : `<span class="pill pill-muted">LinkedIn URL not directly listed on public Deloitte Global page</span>`
      }
    </div>
  `;
  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
}

function setupModalEvents() {
  const modal = document.getElementById("leaderModal");
  document.getElementById("modalCloseBtn").addEventListener("click", () => {
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
  });
  modal.addEventListener("click", (e) => {
    if (e.target === modal) {
      modal.classList.remove("open");
      modal.setAttribute("aria-hidden", "true");
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      modal.classList.remove("open");
      modal.setAttribute("aria-hidden", "true");
    }
  });
}

function setupServicesSection(data) {
  const filter = document.getElementById("serviceUnitFilter");
  const units = [...new Set(data.services.map((s) => s.fy25_business_unit))];
  units.forEach((u) => {
    const opt = document.createElement("option");
    opt.value = u;
    opt.textContent = u;
    filter.appendChild(opt);
  });

  function renderServices() {
    const selected = filter.value;
    const rows = data.services.filter((s) => selected === "ALL" || s.fy25_business_unit === selected);
    document.getElementById("servicesGrid").innerHTML = rows
      .map(
        (s) => `
        <div class="service-card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <span class="pill pill-muted">${escapeHtml(s.category)}</span>
            <span class="service-growth">+${escapeHtml(s.fy25_growth_pct)}% FY25</span>
          </div>
          <h3 style="margin-top:4px;">${escapeHtml(s.service_name)}</h3>
          <p class="muted small">${escapeHtml(s.description)}</p>
          <div style="margin-top:auto;padding-top:8px;font-size:0.76rem;color:#94a3b8;">
            Unit: <strong>${escapeHtml(s.fy25_business_unit)}</strong>
            ${s.scraped_confirmed ? ' &bull; <span class="text-green">Live Scraped</span>' : ""}
          </div>
        </div>`
      )
      .join("");
  }

  filter.addEventListener("change", renderServices);
  renderServices();
}

function renderNetworkSvg(data) {
  const container = document.getElementById("networkGraphContainer");
  // Clean structured hub-and-spoke SVG illustrating Deloitte Global -> Leadership -> Entities -> Tech Alliances
  const svg = `
  <svg viewBox="0 0 960 360" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Deloitte Corporate Network Relationship Graph">
    <defs>
      <radialGradient id="coreGlow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="rgba(134,188,37,0.35)" />
        <stop offset="100%" stop-color="rgba(134,188,37,0.03)" />
      </radialGradient>
    </defs>

    <!-- Connector Lines -->
    <g stroke="#2a3b58" stroke-width="1.6">
      <line x1="480" y1="180" x2="170" y2="75" />
      <line x1="480" y1="180" x2="170" y2="180" />
      <line x1="480" y1="180" x2="170" y2="285" />
      <line x1="480" y1="180" x2="480" y2="55" />
      <line x1="480" y1="180" x2="480" y2="305" />
      <line x1="480" y1="180" x2="785" y2="65" />
      <line x1="480" y1="180" x2="785" y2="140" />
      <line x1="480" y1="180" x2="785" y2="220" />
      <line x1="480" y1="180" x2="785" y2="295" />
    </g>

    <!-- Center Core -->
    <circle cx="480" cy="180" r="88" fill="url(#coreGlow)" />
    <rect x="385" y="148" width="190" height="64" rx="14" fill="#142033" stroke="#86bc25" stroke-width="2.2" />
    <text x="480" y="176" text-anchor="middle" fill="#f1f5f9" font-size="15" font-weight="800">DELOITTE GLOBAL</text>
    <text x="480" y="196" text-anchor="middle" fill="#86bc25" font-size="11" font-weight="600">DTTL &bull; $70.5B &bull; 150+ Countries</text>

    <!-- Top & Bottom Key Leaders -->
    <g>
      <rect x="355" y="22" width="250" height="44" rx="10" fill="#121b2b" stroke="#38bdf8" stroke-width="1.4" />
      <text x="480" y="42" text-anchor="middle" fill="#f1f5f9" font-size="12" font-weight="700">Joe Ucuzoglu (Global CEO)</text>
      <text x="480" y="57" text-anchor="middle" fill="#94a3b8" font-size="10">Global Executive Committee</text>

      <rect x="355" y="294" width="250" height="44" rx="10" fill="#121b2b" stroke="#38bdf8" stroke-width="1.4" />
      <text x="480" y="314" text-anchor="middle" fill="#f1f5f9" font-size="12" font-weight="700">Anna Marks (Global Chair)</text>
      <text x="480" y="329" text-anchor="middle" fill="#94a3b8" font-size="10">Global Board of Directors (17 Members)</text>
    </g>

    <!-- Left: Subsidiaries & Member Firms -->
    <g>
      <rect x="40" y="50" width="220" height="48" rx="10" fill="#121b2b" stroke="#818cf8" stroke-width="1.4" />
      <text x="150" y="72" text-anchor="middle" fill="#f1f5f9" font-size="12" font-weight="700">Monitor Deloitte</text>
      <text x="150" y="88" text-anchor="middle" fill="#94a3b8" font-size="10">Strategy Practice (Acq. 2013)</text>

      <rect x="40" y="156" width="220" height="48" rx="10" fill="#121b2b" stroke="#818cf8" stroke-width="1.4" />
      <text x="150" y="178" text-anchor="middle" fill="#f1f5f9" font-size="12" font-weight="700">Deloitte Digital &amp; Consulting</text>
      <text x="150" y="194" text-anchor="middle" fill="#94a3b8" font-size="10">CTO Bill Briggs &bull; CX &amp; Tech</text>

      <rect x="40" y="262" width="220" height="48" rx="10" fill="#121b2b" stroke="#818cf8" stroke-width="1.4" />
      <text x="150" y="284" text-anchor="middle" fill="#f1f5f9" font-size="12" font-weight="700">Regional Member Firms</text>
      <text x="150" y="300" text-anchor="middle" fill="#94a3b8" font-size="10">Deloitte US, USI, UK, Tohmatsu, China</text>
    </g>

    <!-- Right: Strategic Alliances -->
    <g>
      <rect x="700" y="42" width="220" height="44" rx="10" fill="#121b2b" stroke="#86bc25" stroke-width="1.3" />
      <text x="810" y="62" text-anchor="middle" fill="#f1f5f9" font-size="12" font-weight="700">AWS &amp; Google Cloud</text>
      <text x="810" y="77" text-anchor="middle" fill="#94a3b8" font-size="10">Cloud &amp; Data Transformation</text>

      <rect x="700" y="118" width="220" height="44" rx="10" fill="#121b2b" stroke="#86bc25" stroke-width="1.3" />
      <text x="810" y="138" text-anchor="middle" fill="#f1f5f9" font-size="12" font-weight="700">NVIDIA &amp; Microsoft</text>
      <text x="810" y="153" text-anchor="middle" fill="#94a3b8" font-size="10">Enterprise AI &amp; Cancer AI Alliance</text>

      <rect x="700" y="198" width="220" height="44" rx="10" fill="#121b2b" stroke="#86bc25" stroke-width="1.3" />
      <text x="810" y="218" text-anchor="middle" fill="#f1f5f9" font-size="12" font-weight="700">SAP &amp; Oracle</text>
      <text x="810" y="233" text-anchor="middle" fill="#94a3b8" font-size="10">Kinetic Enterprise &amp; Cloud ERP</text>

      <rect x="700" y="274" width="220" height="44" rx="10" fill="#121b2b" stroke="#86bc25" stroke-width="1.3" />
      <text x="810" y="294" text-anchor="middle" fill="#f1f5f9" font-size="12" font-weight="700">Salesforce, ServiceNow, Workday</text>
      <text x="810" y="309" text-anchor="middle" fill="#94a3b8" font-size="10">Workflow, CRM &amp; HCM Platforms</text>
    </g>
  </svg>`;
  container.innerHTML = svg;
}

function setupNetworkSection(data) {
  renderNetworkSvg(data);

  const tabs = document.querySelectorAll("#networkTabs .tab-pill");
  let activeType = "ALL";

  function renderNetworkCards() {
    const items = data.network.filter((n) => {
      if (activeType === "ALL") return true;
      if (activeType === "Member Firm") return n.relationship_type.includes("Member Firm");
      return n.relationship_type === activeType;
    });

    document.getElementById("networkGrid").innerHTML = items
      .map(
        (n) => `
        <div class="network-card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <span class="pill ${n.relationship_type.includes("Alliance") ? "pill-green" : "pill-muted"}">${escapeHtml(n.relationship_type)}</span>
            <span class="muted small">${escapeHtml(n.year_or_status)}</span>
          </div>
          <h3>${escapeHtml(n.name)}</h3>
          <span class="small" style="color:var(--cyan);">${escapeHtml(n.sector)}</span>
          <p class="muted small">${escapeHtml(n.description)}</p>
        </div>`
      )
      .join("");
  }

  tabs.forEach((btn) => {
    btn.addEventListener("click", () => {
      tabs.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      activeType = btn.getAttribute("data-type");
      renderNetworkCards();
    });
  });

  renderNetworkCards();
}

function setupLocationsSection(data) {
  const tabs = document.querySelectorAll("#locationRegionTabs .tab-pill");
  let activeRegion = "ALL";
  let map = null;
  let markersLayer = null;
  const markerById = {};

  function getRegionColor(loc) {
    if (loc.location_id === "LOC-001") return "#86bc25"; // Global HQ
    if (loc.region === "Americas") return "#38bdf8";
    if (loc.region === "Asia Pacific") return "#818cf8";
    return "#10b981";
  }

  function initMap() {
    const mapEl = document.getElementById("globalFootprintMap");
    if (!mapEl || typeof L === "undefined") return;

    map = L.map(mapEl, {
      center: [24, 12],
      zoom: 2,
      minZoom: 2,
      maxZoom: 10,
      worldCopyJump: true,
      scrollWheelZoom: false,
    });

    const esriDark = L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}",
      {
        attribution: "Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ",
        maxZoom: 16,
      }
    ).addTo(map);

    const esriRef = L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}",
      {
        maxZoom: 16,
        opacity: 0.75,
      }
    ).addTo(map);

    let fallbackApplied = false;
    esriDark.on("tileerror", () => {
      if (fallbackApplied) return;
      fallbackApplied = true;
      map.removeLayer(esriDark);
      map.removeLayer(esriRef);
      mapEl.classList.add("osm-dark-mode");
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors",
        maxZoom: 19,
      }).addTo(map);
    });

    markersLayer = L.layerGroup().addTo(map);
  }

  function renderMapMarkers(rows) {
    if (!map || !markersLayer) return;
    markersLayer.clearLayers();

    const coords = [];
    rows.forEach((loc) => {
      if (loc.latitude == null || loc.longitude == null) return;
      const isHQ = loc.location_id === "LOC-001";
      const color = getRegionColor(loc);

      const marker = L.circleMarker([loc.latitude, loc.longitude], {
        radius: isHQ ? 10 : 7.5,
        color: isHQ ? "#ffffff" : color,
        weight: isHQ ? 2.2 : 1.6,
        fillColor: color,
        fillOpacity: 0.9,
      });

      marker.bindPopup(`
        <div class="map-popup-title">${escapeHtml(loc.city)}, ${escapeHtml(loc.country)}</div>
        <div class="map-popup-meta">
          <strong>${escapeHtml(loc.role)}</strong><br/>
          ${escapeHtml(loc.entity)} &bull; ${escapeHtml(loc.region)}
        </div>
        <div class="map-popup-growth">FY25 Regional Growth: +${escapeHtml(loc.fy25_region_growth_pct)}%</div>
      `);

      marker.addTo(markersLayer);
      markerById[loc.location_id] = marker;
      coords.push([loc.latitude, loc.longitude]);
    });

    if (activeRegion === "ALL") {
      map.setView([24, 12], 2);
    } else if (coords.length > 0) {
      map.fitBounds(coords, { padding: [45, 45], maxZoom: 4 });
    }
  }

  function renderLocations() {
    const rows = data.locations.filter(
      (loc) => activeRegion === "ALL" || loc.region === activeRegion
    );

    renderMapMarkers(rows);

    const tbody = document.getElementById("locationsTableBody");
    tbody.innerHTML = rows
      .map(
        (loc) => `
        <tr data-loc-id="${escapeHtml(loc.location_id)}">
          <td><strong>${escapeHtml(loc.city)}</strong></td>
          <td>${escapeHtml(loc.country)}</td>
          <td><span class="pill pill-muted">${escapeHtml(loc.region)}</span></td>
          <td>${escapeHtml(loc.role)}</td>
          <td>${escapeHtml(loc.entity)}</td>
          <td class="text-green" style="font-family:'JetBrains Mono',monospace;font-weight:700;">+${escapeHtml(loc.fy25_region_growth_pct)}%</td>
        </tr>`
      )
      .join("");

    tbody.querySelectorAll("tr").forEach((tr) => {
      tr.addEventListener("click", () => {
        tbody.querySelectorAll("tr").forEach((r) => r.classList.remove("active-row"));
        tr.classList.add("active-row");
        const id = tr.getAttribute("data-loc-id");
        const loc = rows.find((x) => x.location_id === id);
        if (loc && map && markerById[id]) {
          map.flyTo([loc.latitude, loc.longitude], 5, { duration: 0.7 });
          markerById[id].openPopup();
        }
      });
    });
  }

  initMap();

  tabs.forEach((btn) => {
    btn.addEventListener("click", () => {
      tabs.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      activeRegion = btn.getAttribute("data-region");
      renderLocations();
    });
  });

  renderLocations();
}

function renderAuditSection(data) {
  const dq = data.data_quality_report;

  document.getElementById("missingInfoList").innerHTML = dq.missing_information_identified
    .map(
      (item) => `
      <div class="audit-item">
        <strong>${escapeHtml(item.field)} <span class="text-green">(${escapeHtml(item.status)})</span></strong>
        <span class="muted small">${escapeHtml(item.reason)}</span>
      </div>`
    )
    .join("");

  const checks = [
    ["AI Engine Mode", dq.ai_engine],
    ["Raw vs Clean Leaders", `${dq.deduplication_metrics.raw_records_collected} scraped records -> ${dq.deduplication_metrics.clean_unique_leaders} unique (${dq.deduplication_metrics.duplicates_removed} duplicates merged)`],
    ["Zero Duplicate Leader Names", dq.validation_checks.zero_duplicate_leader_names ? "PASS" : "FAIL"],
    ["Zero Null Designations", dq.validation_checks.zero_null_designations ? "PASS" : "FAIL"],
    ["HTTPS Source Validation", dq.validation_checks.all_urls_valid_https ? "PASS" : "FAIL"],
  ];

  document.getElementById("validationChecksList").innerHTML = checks
    .map(
      ([k, v]) => `
      <div class="audit-item">
        <strong>${escapeHtml(k)}</strong>
        <span class="muted small">${escapeHtml(v)}</span>
      </div>`
    )
    .join("");
}

function setupNavigationAndExport(data) {
  // Mobile menu
  const menuBtn = document.getElementById("mobileMenuBtn");
  const navLinks = document.getElementById("navLinks");
  menuBtn.addEventListener("click", () => navLinks.classList.toggle("open"));

  // Active nav highlight on click & scroll
  const links = document.querySelectorAll(".nav-link");
  links.forEach((link) => {
    link.addEventListener("click", () => {
      navLinks.classList.remove("open");
      links.forEach((l) => l.classList.remove("active"));
      link.classList.add("active");
    });
  });

  // Export JSON button
  document.getElementById("exportJsonBtn").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "deloitte_intelligence_dataset.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  });
}

(async function init() {
  try {
    const data = await loadDashboardData();
    renderOverview(data);
    renderCharts(data);
    setupLeadershipSection(data);
    setupModalEvents();
    setupServicesSection(data);
    setupNetworkSection(data);
    setupLocationsSection(data);
    renderAuditSection(data);
    setupNavigationAndExport(data);
  } catch (err) {
    console.error(err);
    document.getElementById("aiCompanySummary").textContent =
      "Error loading intelligence dataset. Please run scripts/03_build_database.py and serve via HTTP.";
  }
})();
