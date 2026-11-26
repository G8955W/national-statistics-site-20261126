import {
  COUNTRIES,
  DATA,
  INDICATORS,
  PROVINCES,
  YEARS,
  formatValue,
  latestObservation,
  observationAt,
} from "./data.js";
import { drawAgeChart, drawBarChart, drawLineChart } from "./charts.js";

const app = document.querySelector("#app");
const navLinks = [...document.querySelectorAll("[data-route]")];
const regions = ["/", "/economy", "/people", "/compare", "/regions", "/sources"];
const countryByCode = Object.fromEntries(COUNTRIES.map((country) => [country.id, country]));
let compareMetric = "gdp";
let compareYear = 2024;
let compareSort = { key: "value", direction: "desc" };
let compareQuery = "";
let regionSort = { key: "value", direction: "desc" };
let regionQuery = "";

function escapeText(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

function currentPath() {
  const path = location.hash.replace(/^#/, "") || "/";
  return regions.includes(path) ? path : "/";
}

function titleBlock(kicker, title, description, chip = "China · CHN") {
  return `<div class="page-heading">
    <div><p class="kicker">${kicker}</p><h1>${title}</h1><p>${description}</p></div>
    <span class="edition-chip">${chip}</span>
  </div>`;
}

function seriesFor(indicatorKey, code) {
  const indicator = INDICATORS[indicatorKey];
  return DATA.series[indicatorKey][code].map((value, index) => ({
    year: YEARS[index],
    value,
  }));
}

function latestFor(indicatorKey, code = "CHN") {
  const indicator = INDICATORS[indicatorKey];
  return latestObservation(seriesFor(indicatorKey, code), indicator);
}

function sourceLine(indicatorKey, observation) {
  if (!observation) return "No verified observation in the selected years";
  return `${observation.year} · ${INDICATORS[indicatorKey].source}`;
}

function kpiCard(indicatorKey, label, compact = false) {
  const indicator = INDICATORS[indicatorKey];
  const observation = latestFor(indicatorKey);
  const value = observation ? formatValue(indicator, observation.value, { compact }) : "Not reported";
  return `<article class="kpi-card">
    <div class="kpi-label">${label}</div>
    <div class="kpi-value">${value}</div>
    <div class="kpi-source">${sourceLine(indicatorKey, observation)}</div>
  </article>`;
}

function pageOverview() {
  const worldPopulation = latestFor("population", "WLD");
  return `${titleBlock("COUNTRY BRIEF / 01", "China, in figures.", "A clear view of the people, economy and places behind the headline numbers.", "WDI + NBS · 2024")}
    <section class="overview-hero" aria-label="China country introduction">
      <div class="hero-copy">
        <div class="hero-label">PEOPLE · PLACE · PRODUCTION</div>
        <h2>One country. A wider context.</h2>
        <p>Ten-year indicators, set beside the world and a peer group of nine economies.</p>
      </div>
      <div class="hero-stat">
        <span>PEOPLE WORLDWIDE</span>
        <strong>${worldPopulation ? formatValue(INDICATORS.population, worldPopulation.value, { compact: true }) : "—"}</strong>
        <small>${worldPopulation?.year ?? "—"} · World Bank WDI</small>
      </div>
    </section>
    <section class="kpi-grid" aria-label="China key statistics">
      ${kpiCard("population", "Population", true)}
      ${kpiCard("gdp", "Gross domestic product", true)}
      ${kpiCard("gdpPerCapita", "GDP per person")}
      ${kpiCard("lifeExpectancy", "Life expectancy")}
      ${kpiCard("unemployment", "Unemployment")}
      ${kpiCard("inflation", "Consumer price inflation")}
    </section>
    <section class="section-card overview-chart-card">
      <div class="section-head">
        <div><h2>People, in perspective</h2><p>Population index · 2015 = 100 · actual values on hover</p></div>
        <div class="chart-legend" aria-label="Chart legend">
          <span class="legend-item"><i class="legend-dot"></i>China</span>
          <span class="legend-item"><i class="legend-dot world"></i>World</span>
        </div>
      </div>
      <div id="overview-chart" class="chart-wrap"></div>
      <div class="chart-source">World Bank · World Development Indicators · population, total</div>
    </section>`;
}

function selectOptions(items, current) {
  return items.map(([value, label]) => `<option value="${value}"${value === current ? " selected" : ""}>${label}</option>`).join("");
}

function pageEconomy() {
  return `${titleBlock("ECONOMY / 02", "The shape of the economy.", "Track output and prices over time, then compare income per person across ten economies.")}
    <section class="content-card">
      <div class="section-head">
        <div><span class="card-tag">A country, across time</span><h2>Economic series</h2><p id="economy-caption">China · current US dollars</p></div>
        <div class="controls">
          <div class="control control-wide"><label for="economy-indicator">Indicator</label><select id="economy-indicator">${selectOptions([
            ["gdp", "GDP · current US$"],
            ["gdpPerCapita", "GDP per capita · US$"],
            ["inflation", "Inflation · annual %"],
            ["exports", "Exports · % of GDP"],
          ], "gdp")}</select></div>
          <div class="control"><label for="economy-range">Range</label><select id="economy-range">${selectOptions([
            ["10", "2015—2024"],
            ["7", "2018—2024"],
            ["5", "2020—2024"],
          ], "10")}</select></div>
        </div>
      </div>
      <div id="economy-chart" class="chart-wrap chart-large"></div>
      <div id="economy-source" class="chart-source"></div>
    </section>
    <div class="page-grid equal" style="margin-top:13px">
      <section class="content-card">
        <div class="section-head"><div><span class="card-tag">Peer group / 2024</span><h2>GDP per person</h2><p>Current US dollars · latest year shown</p></div></div>
        <div id="gdp-per-capita-chart" class="chart-wrap chart-small"></div>
        <div class="chart-source">World Bank · World Development Indicators · NY.GDP.PCAP.CD · 2024</div>
      </section>
      <section class="content-card">
        <div class="section-head"><div><span class="card-tag">Prices / 2015—2024</span><h2>Inflation, year by year</h2><p>Consumer prices · annual percentage change</p></div>
          <span class="edition-chip">CHN + WLD</span></div>
        <div id="inflation-chart" class="chart-wrap chart-small"></div>
        <div class="chart-source">World Bank · World Development Indicators · FP.CPI.TOTL.ZG</div>
      </section>
    </div>`;
}

function pagePeople() {
  const tertiary = latestFor("tertiaryEnrollment");
  const primary = latestFor("primaryEnrollment");
  const labor = latestFor("laborParticipation");
  const literacy = latestFor("literacy");
  const ageKeys = {
    children: latestFor("children"),
    workingAge: latestFor("workingAge"),
    older: latestFor("older"),
  };
  const ageYear = Math.min(...Object.values(ageKeys).filter(Boolean).map((entry) => entry.year));
  const ageValues = Object.fromEntries(Object.entries(ageKeys).map(([key, entry]) => [key, entry?.year === ageYear ? entry.value : null]));
  return `${titleBlock("PEOPLE / 03", "A population in transition.", "Population size, age profile, longevity and participation, with the reporting year visible for each measure.")}
    <div class="page-grid">
      <section class="content-card">
        <div class="section-head"><div><span class="card-tag">Scale / 2015—2024</span><h2>Population trend</h2><p>China · people</p></div><span class="edition-chip">World Bank WDI</span></div>
        <div id="population-chart" class="chart-wrap chart-large"></div>
        <div class="chart-source">World Bank · World Development Indicators · SP.POP.TOTL</div>
      </section>
      <section class="content-card">
        <div class="section-head"><div><span class="card-tag">Age profile / ${ageYear}</span><h2>Three life stages</h2><p>Share of total population</p></div><span class="edition-chip">CHN · ${ageYear}</span></div>
        <div id="age-chart"></div>
        <div class="data-note"><span class="note-mark">i</span><p>Age bands are separate estimates. Percentages may not add to exactly 100 due to rounding.</p></div>
        <div class="chart-source" style="margin-top:11px">World Bank · World Development Indicators · population by age</div>
      </section>
    </div>
    <div class="page-grid equal">
      <section class="content-card">
        <div class="section-head"><div><span class="card-tag">Health / 2015—2024</span><h2>Life expectancy</h2><p>Years at birth · total population</p></div></div>
        <div id="life-chart" class="chart-wrap chart-small"></div>
        <div class="chart-source">World Bank · World Development Indicators · SP.DYN.LE00.IN</div>
      </section>
      <section class="content-card">
        <div class="section-head"><div><span class="card-tag">Learning + work</span><h2>Participation measures</h2><p>Most recent verified observation in the series</p></div></div>
        <div class="metric-rows">
          ${metricRow("Tertiary school enrollment", "Gross enrollment ratio", "tertiaryEnrollment", tertiary)}
          ${metricRow("Primary school enrollment", "Gross enrollment ratio", "primaryEnrollment", primary)}
          ${metricRow("Labor force participation", "Share of population ages 15+", "laborParticipation", labor)}
          ${metricRow("Adult literacy", "Population ages 15 and above", "literacy", literacy)}
        </div>
        <div class="chart-source" style="margin-top:13px">World Bank · World Development Indicators · years shown per measure</div>
      </section>
    </div>`;
}

function metricRow(label, detail, key, observation) {
  if (!observation) return "";
  return `<div class="metric-row"><div class="metric-name">${label}<span class="metric-detail">${detail}</span></div><div class="metric-number"><strong>${formatValue(INDICATORS[key], observation.value)}</strong><small>${observation.year} · World Bank</small></div></div>`;
}

function comparisonRows() {
  const indicator = INDICATORS[compareMetric];
  const countries = COUNTRIES.filter((country) => country.id !== "WLD");
  const rows = countries.map((country) => ({
    ...country,
    year: compareYear,
    value: observationAt(seriesFor(compareMetric, country.id), compareYear)?.value ?? null,
  })).filter((country) => country.value !== null)
    .filter((country) => `${country.name} ${country.id}`.toLowerCase().includes(compareQuery.trim().toLowerCase()));
  rows.sort((a, b) => {
    if (compareSort.key === "name") return a.name.localeCompare(b.name) * compareSort.direction;
    return (a.value - b.value) * compareSort.direction;
  });
  return { indicator, rows };
}

function pageCompare() {
  const { indicator, rows } = comparisonRows();
  const selected = rows.map((country) => ({
    label: country.name,
    value: country.value,
    code: country.id,
  }));
  return `${titleBlock("COMPARISON / 04", "China among its peers.", "A consistent set of World Bank indicators for ten large economies. Sort the table, search countries or change the measure.")}
    <section class="content-card">
      <div class="section-head">
        <div><span class="card-tag">Ten economies · same indicator</span><h2>Compare a measure</h2><p id="compare-caption">${indicator.title} · ${compareYear} · ${indicator.unit}</p></div>
        <div class="controls">
          <div class="control control-wide"><label for="compare-indicator">Indicator</label><select id="compare-indicator">${selectOptions([
            ["gdp", "GDP · current US$"],
            ["gdpPerCapita", "GDP per capita · US$"],
            ["population", "Population"],
            ["lifeExpectancy", "Life expectancy"],
            ["unemployment", "Unemployment"],
            ["inflation", "Inflation"],
            ["exports", "Exports · % of GDP"],
          ], compareMetric)}</select></div>
          <div class="control"><label for="compare-year">Year</label><select id="compare-year">${selectOptions(YEARS.slice().reverse().map((year) => [String(year), String(year)]), String(compareYear))}</select></div>
        </div>
      </div>
      <div id="compare-chart" class="chart-wrap region-chart"></div>
      <div class="chart-source">World Bank · World Development Indicators · ${indicator.code} · ${compareYear}. Values not reported for a selected year are omitted.</div>
    </section>
    <section class="content-card" style="margin-top:13px">
      <div class="table-tools">
        <p>${rows.length} of 10 economies · source year ${compareYear}</p>
        <label><span class="visually-hidden">Search countries</span><input id="compare-search" class="search-box" type="search" value="${escapeText(compareQuery)}" placeholder="Search countries or codes"></label>
      </div>
      <div class="table-wrap">
        <table aria-label="Sortable country comparison">
          <thead><tr>
            <th><button type="button" data-sort="rank" aria-label="Fixed rank">Rank</button></th>
            <th><button type="button" data-sort="name">Country</button></th>
            <th><button type="button" data-sort="value">${escapeText(indicator.title)} · ${escapeText(indicator.unit)}</button></th>
            <th>Year</th>
            <th>Source</th>
          </tr></thead>
          <tbody>${rows.length ? rows.map((country, index) => `<tr>
            <td class="table-rank">${String(index + 1).padStart(2, "0")}</td>
            <td><span class="country-cell"><span class="country-code">${country.id}</span>${country.name}</span></td>
            <td class="numeric">${formatValue(indicator, country.value)}</td>
            <td class="subtle">${country.year}</td>
            <td class="subtle">World Bank WDI</td>
          </tr>`).join("") : `<tr><td class="table-empty" colspan="5">No reported values match this search and selection.</td></tr>`}</tbody>
        </table>
      </div>
      <div class="table-foot">Table and chart use the same selected year and indicator. Select a column heading to change the sort order.</div>
    </section>`;
}

function sortedRegions() {
  return PROVINCES.filter((province) => `${province.name} ${province.id}`.toLowerCase().includes(regionQuery.trim().toLowerCase()))
    .slice()
    .sort((a, b) => {
      if (regionSort.key === "name") return a.name.localeCompare(b.name) * regionSort.direction;
      return (a.value - b.value) * regionSort.direction;
    });
}

function pageRegions() {
  const sorted = sortedRegions();
  const topRegions = PROVINCES.slice().sort((a, b) => b.value - a.value).slice(0, 8);
  return `${titleBlock("REGIONS / 05", "Thirty-one provincial economies.", "The 2024 regional picture in one sortable table. Values are reported at current prices in 100 million yuan.")}
    <div class="page-grid" style="grid-template-columns:minmax(0,1.55fr) minmax(260px,.8fr)">
      <section class="content-card">
        <div class="section-head"><div><span class="card-tag">National Bureau of Statistics of China</span><h2>Gross regional product</h2><p>All provincial-level regions · initial annual accounting</p></div><span class="edition-chip">2024 · 亿元</span></div>
        <div class="table-tools">
          <p>${sorted.length} of 31 regions · current prices</p>
          <label><span class="visually-hidden">Search regions</span><input id="region-search" class="search-box" type="search" value="${escapeText(regionQuery)}" placeholder="Search a province or region"></label>
        </div>
        <div class="table-wrap">
          <table class="region-table" aria-label="Sortable 2024 provincial gross regional product table">
            <thead><tr>
              <th><button type="button" data-region-sort="rank">Rank</button></th>
              <th><button type="button" data-region-sort="name">Province-level region</button></th>
              <th><button type="button" data-region-sort="value">GDP · 100m CNY</button></th>
            </tr></thead>
            <tbody>${sorted.map((province, index) => `<tr>
              <td class="region-rank">${String(index + 1).padStart(2, "0")}</td>
              <td class="region-name">${province.name}</td>
              <td class="region-value">${province.value.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</td>
            </tr>`).join("") || `<tr><td class="table-empty" colspan="3">No regions match this search.</td></tr>`}</tbody>
          </table>
        </div>
        <p class="table-foot">Sort by region name or GDP · searching never changes the reported figures.</p>
      </section>
      <section class="content-card">
        <div class="section-head"><div><span class="card-tag">Eight largest / 2024</span><h2>Regional scale</h2><p>Gross regional product · 100m CNY</p></div></div>
        <div id="region-chart" class="chart-wrap region-chart"></div>
        <div class="chart-source">NBS China Statistical Yearbook 2025 · Table 3-9 · initial accounting</div>
        <div class="data-note"><span class="note-mark">i</span><p>Regional gross product measures output within each region; this table does not sum to the national GDP series.</p></div>
      </section>
    </div>
    <section class="source-caveat">Source note: National Bureau of Statistics of China, <em>China Statistical Yearbook 2025</em>, Table 3-9, “Gross Regional Product (2024).” The table reports current-price totals; values above preserve its published unit and one-decimal precision.</section>`;
}

function pageSources() {
  const indicatorEntries = Object.entries(INDICATORS)
    .map(([, indicator]) => `<div class="indicator-item"><span>${indicator.title}</span><code>${indicator.code}</code></div>`)
    .join("");
  return `${titleBlock("METHODS / 06", "Sources, with the joins showing.", "Every displayed figure carries its observation year and source. No values are requested from the network when this site opens.")}
    <div class="source-list">
      <article class="source-card" id="wdi-source">
        <span class="card-tag">01 / International comparison</span>
        <h2>World Bank · World Development Indicators</h2>
        <p>Country and world aggregates for China, the United States, India, Japan, Germany, the United Kingdom, France, Brazil, the Republic of Korea, Canada and World. The 2015—2024 observations were downloaded from the World Bank API and embedded in this static edition. Data catalogue reference: World Development Indicators, by indicator code below.</p>
        <div class="source-meta"><span>Observation years 2015—2024</span><span>API response updated 11 Nov 2026</span><span>World aggregate: WLD</span></div>
        <div class="indicator-catalog">${indicatorEntries}</div>
      </article>
      <article class="source-card" id="nbs-source">
        <span class="card-tag">02 / Regional accounts</span>
        <h2>National Bureau of Statistics of China · China Statistical Yearbook 2025</h2>
        <p>Table 3-9, “Gross Regional Product (2024),” reports 31 provincial-level regions. The values in this edition are transcribed at the source's one-decimal precision, in 100 million yuan at current prices. The table note identifies them as preliminary accounting values.</p>
        <div class="source-meta"><span>Reporting year 2024</span><span>Publication 2025</span><span>Table 3-9</span><span>Unit: 100m CNY</span></div>
      </article>
      <article class="source-card">
        <span class="card-tag">How to read</span>
        <h2>Coverage and rounding</h2>
        <p>Charts use the selected reporting years; each point's accessible hover label includes its year, formatted value and source. Key figures use the latest non-empty observation in the 2015—2024 window and show that year on the card. Education measures are gross enrollment ratios, not shares of a single age cohort. Missing observations are omitted rather than filled.</p>
        <div class="source-meta"><span>Offline static files</span><span>System fonts only</span><span>No external runtime requests</span></div>
      </article>
    </div>`;
}

function render() {
  const path = currentPath();
  navLinks.forEach((link) => {
    if (link.dataset.route === path) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });

  const pages = {
    "/": pageOverview,
    "/economy": pageEconomy,
    "/people": pagePeople,
    "/compare": pageCompare,
    "/regions": pageRegions,
    "/sources": pageSources,
  };
  app.innerHTML = pages[path]();
  if (path === "/") renderOverviewCharts();
  if (path === "/economy") renderEconomyCharts();
  if (path === "/people") renderPeopleCharts();
  if (path === "/compare") renderComparisonChart();
  if (path === "/regions") renderRegionChart();
  bindControls(path);
}

function renderOverviewCharts() {
  const indicator = INDICATORS.population;
  drawLineChart(document.querySelector("#overview-chart"), {
    indicator,
    years: YEARS,
    compare: true,
    normalize: true,
    ariaLabel: "China and world population index, with 2015 set to 100",
    series: [
      { label: "China", values: seriesFor("population", "CHN"), color: "#12645c" },
      { label: "World", values: seriesFor("population", "WLD"), color: "#d49739" },
    ],
  });
}

function economyYears() {
  const range = Number(document.querySelector("#economy-range")?.value ?? 10);
  return YEARS.slice(-range);
}

function renderEconomyCharts() {
  const key = document.querySelector("#economy-indicator")?.value ?? "gdp";
  const indicator = INDICATORS[key];
  const years = economyYears();
  document.querySelector("#economy-caption").textContent = `China · ${indicator.unit}`;
  document.querySelector("#economy-source").textContent = `World Bank · World Development Indicators · ${indicator.code} · ${years[0]}—${years.at(-1)}`;
  drawLineChart(document.querySelector("#economy-chart"), {
    indicator,
    years,
    ariaLabel: `${indicator.title} in China from ${years[0]} through ${years.at(-1)}`,
    series: [{ label: "China", values: seriesFor(key, "CHN"), color: "#12645c" }],
  });
  drawBarChart(document.querySelector("#gdp-per-capita-chart"), {
    indicator: INDICATORS.gdpPerCapita,
    year: 2024,
    items: COUNTRIES.filter((country) => country.id !== "WLD")
      .map((country) => ({ label: country.name, value: observationAt(seriesFor("gdpPerCapita", country.id), 2024)?.value ?? null })),
    ariaLabel: "GDP per capita comparison across ten economies in 2024",
  });
  drawLineChart(document.querySelector("#inflation-chart"), {
    indicator: INDICATORS.inflation,
    years: YEARS,
    compare: true,
    ariaLabel: "Consumer price inflation in China and the world from 2015 through 2024",
    series: [
      { label: "China", values: seriesFor("inflation", "CHN"), color: "#12645c" },
      { label: "World", values: seriesFor("inflation", "WLD"), color: "#d49739" },
    ],
  });
}

function renderPeopleCharts() {
  drawLineChart(document.querySelector("#population-chart"), {
    indicator: INDICATORS.population,
    years: YEARS,
    ariaLabel: "Population in China from 2015 through 2024",
    series: [{ label: "China", values: seriesFor("population", "CHN"), color: "#12645c" }],
  });
  const peopleIndicators = ["children", "workingAge", "older"];
  const observations = Object.fromEntries(peopleIndicators.map((key) => [key, latestFor(key)]));
  const ageYear = Math.min(...Object.values(observations).filter(Boolean).map((entry) => entry.year));
  drawAgeChart(document.querySelector("#age-chart"), {
    children: observationAt(seriesFor("children", "CHN"), ageYear)?.value ?? null,
    workingAge: observationAt(seriesFor("workingAge", "CHN"), ageYear)?.value ?? null,
    older: observationAt(seriesFor("older", "CHN"), ageYear)?.value ?? null,
  }, ageYear, "World Bank WDI");
  drawLineChart(document.querySelector("#life-chart"), {
    indicator: INDICATORS.lifeExpectancy,
    years: YEARS,
    ariaLabel: "Life expectancy at birth in China from 2015 through 2024",
    series: [{ label: "China", values: seriesFor("lifeExpectancy", "CHN"), color: "#12645c" }],
  });
}

function renderComparisonChart() {
  const { indicator, rows } = comparisonRows();
  drawBarChart(document.querySelector("#compare-chart"), {
    indicator,
    year: compareYear,
    items: rows.map((country) => ({ label: country.name, value: country.value })),
    ariaLabel: `${indicator.title} across countries in ${compareYear}`,
  });
}

function renderRegionChart() {
  drawBarChart(document.querySelector("#region-chart"), {
    indicator: { title: "Gross regional product", unit: "100m CNY", source: "NBS China Statistical Yearbook 2025", format: "regional" },
    year: 2024,
    items: PROVINCES.slice().sort((a, b) => b.value - a.value).map((province) => ({ label: province.name, value: province.value })),
    ariaLabel: "Eight largest provincial economies in 2024",
    limit: 8,
  });
}

function bindControls(path) {
  document.querySelector("#economy-indicator")?.addEventListener("change", renderEconomyCharts);
  document.querySelector("#economy-range")?.addEventListener("change", renderEconomyCharts);

  document.querySelector("#compare-indicator")?.addEventListener("change", (event) => {
    compareMetric = event.target.value;
    render();
  });
  document.querySelector("#compare-year")?.addEventListener("change", (event) => {
    compareYear = Number(event.target.value);
    render();
  });
  document.querySelector("#compare-search")?.addEventListener("input", (event) => {
    compareQuery = event.target.value;
    render();
    const input = document.querySelector("#compare-search");
    input.focus();
    input.setSelectionRange(compareQuery.length, compareQuery.length);
  });
  document.querySelectorAll("[data-sort]").forEach((button) => button.addEventListener("click", () => {
    const key = button.dataset.sort;
    if (key === "rank") return;
    compareSort = {
      key,
      direction: compareSort.key === key ? -compareSort.direction : (key === "value" ? -1 : 1),
    };
    render();
  }));

  document.querySelector("#region-search")?.addEventListener("input", (event) => {
    regionQuery = event.target.value;
    render();
    const input = document.querySelector("#region-search");
    input.focus();
    input.setSelectionRange(regionQuery.length, regionQuery.length);
  });
  document.querySelectorAll("[data-region-sort]").forEach((button) => button.addEventListener("click", () => {
    const key = button.dataset.regionSort;
    if (key === "rank") return;
    regionSort = {
      key,
      direction: regionSort.key === key ? -regionSort.direction : (key === "value" ? -1 : 1),
    };
    render();
  }));
}

window.addEventListener("hashchange", render);
render();
