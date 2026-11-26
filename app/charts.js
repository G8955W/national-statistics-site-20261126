import { formatChartValue, formatValue } from "./data.js";

const NS = document.querySelector("svg").namespaceURI;
const COLORS = ["#12645c", "#d49739", "#8ba69a", "#c87559"];

function node(name, attributes = {}, text = "") {
  const element = document.createElementNS(NS, name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
  if (text !== "") element.textContent = text;
  return element;
}

function clearChart(container) {
  container.replaceChildren();
  container.classList.add("chart-wrap");
  const svg = node("svg", {
    viewBox: "0 0 720 255",
    width: "720",
    height: "255",
    role: "img",
    "aria-label": "Interactive statistics chart",
    preserveAspectRatio: "xMidYMid meet",
  });
  const readout = document.createElement("div");
  readout.className = "chart-readout";
  readout.setAttribute("aria-live", "polite");
  readout.textContent = "Focus or hover a point to inspect its year and value.";
  container.append(svg, readout);
  return { svg, readout };
}

function addPointTitle(point, text) {
  point.append(node("title", {}, text));
}

function niceBounds(values) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const spread = max - min;
  if (spread === 0) return { min: Math.max(0, min * 0.9), max: max * 1.1 || 1 };
  const padding = spread * 0.13;
  return { min: Math.max(0, min - padding), max: max + padding };
}

export function drawLineChart(container, {
  series,
  indicator,
  years,
  compare = false,
  normalize = false,
  ariaLabel = "Statistics time series",
}) {
  const { svg, readout } = clearChart(container);
  svg.setAttribute("aria-label", ariaLabel);

  const points = series.flatMap((item) => {
    const base = item.values.find((entry) => entry.year === years[0] && entry.value !== null)?.value;
    return item.values
      .filter((entry) => entry.value !== null && years.includes(entry.year))
      .map((entry) => ({
        ...entry,
        plotValue: normalize && base ? (entry.value / base) * 100 : entry.value,
        label: item.label,
        color: item.color,
      }));
  });
  if (!points.length) {
    readout.textContent = "No verified observations are available for this selection.";
    return;
  }

  const values = points.map((point) => point.plotValue);
  const bounds = niceBounds(values);
  const left = 60;
  const right = 700;
  const top = 14;
  const bottom = 211;
  const x = (year) => left + ((year - years[0]) / Math.max(1, years.at(-1) - years[0])) * (right - left);
  const y = (value) => bottom - ((value - bounds.min) / (bounds.max - bounds.min)) * (bottom - top);

  const defs = node("defs");
  const gradient = node("linearGradient", { id: "chartWash", x1: "0", x2: "0", y1: "0", y2: "1" });
  gradient.append(
    node("stop", { offset: "0%", "stop-color": "#4c9682", "stop-opacity": ".22" }),
    node("stop", { offset: "100%", "stop-color": "#4c9682", "stop-opacity": "0" }),
  );
  defs.append(gradient);
  svg.append(defs);

  for (let index = 0; index < 4; index += 1) {
    const value = bounds.max - ((bounds.max - bounds.min) * index) / 3;
    const py = top + ((bottom - top) * index) / 3;
    svg.append(node("line", { x1: left, y1: py, x2: right, y2: py, class: "chart-grid" }));
    svg.append(node("text", { x: left - 9, y: py + 3, "text-anchor": "end", class: "chart-axis" }, normalize ? value.toFixed(0) : formatChartValue(indicator, value)));
  }

  const tickYears = years.length > 6 ? years.filter((_, index) => index % 2 === 0 || index === years.length - 1) : years;
  for (const year of tickYears) {
    svg.append(node("text", { x: x(year), y: 233, "text-anchor": "middle", class: "chart-axis" }, String(year)));
  }

  series.forEach((item, seriesIndex) => {
    const current = item.values
      .filter((entry) => entry.value !== null && years.includes(entry.year))
      .sort((a, b) => a.year - b.year)
      .map((entry) => {
        const base = item.values.find((point) => point.year === years[0] && point.value !== null)?.value;
        return { ...entry, plotValue: normalize && base ? (entry.value / base) * 100 : entry.value };
      });
    if (!current.length) return;
    const color = item.color || COLORS[seriesIndex % COLORS.length];
    const path = current.map((entry, index) => `${index === 0 ? "M" : "L"} ${x(entry.year)} ${y(entry.plotValue)}`).join(" ");
    if (series.length === 1) {
      const area = `${path} L ${x(current.at(-1).year)} ${bottom} L ${x(current[0].year)} ${bottom} Z`;
      svg.append(node("path", { d: area, class: "chart-area" }));
    }
    svg.append(node("path", { d: path, class: `chart-line${compare && seriesIndex > 0 ? " world-line" : ""}`, stroke: color }));

    current.forEach((entry) => {
      const point = node("circle", {
        cx: x(entry.year),
        cy: y(entry.plotValue),
        r: current.length > 7 ? 3.2 : 4,
        class: `chart-point${compare && seriesIndex > 0 ? " world-point" : ""}`,
        tabindex: "0",
        role: "img",
        "aria-label": `${item.label}, ${entry.year}: ${formatValue(indicator, entry.value)}. ${indicator.source}.`,
        fill: "white",
        stroke: color,
      });
      const detail = `${item.label} · ${entry.year} · ${formatValue(indicator, entry.value)} · ${indicator.source}`;
      addPointTitle(point, detail);
      const announce = () => { readout.textContent = detail; };
      point.addEventListener("pointerenter", announce);
      point.addEventListener("focus", announce);
      point.addEventListener("pointerleave", () => { readout.textContent = "Focus or hover a point to inspect its year and value."; });
      svg.append(point);
    });
  });
}

export function drawBarChart(container, {
  items,
  indicator,
  year,
  ariaLabel = "Country comparison bar chart",
  limit = 10,
}) {
  container.replaceChildren();
  container.classList.add("chart-wrap");
  const svg = node("svg", {
    viewBox: `0 0 720 ${Math.max(240, 40 + Math.min(limit, items.length) * 20)}`,
    width: "720",
    height: String(Math.max(240, 40 + Math.min(limit, items.length) * 20)),
    role: "img",
    "aria-label": ariaLabel,
    preserveAspectRatio: "xMidYMid meet",
  });
  const readout = document.createElement("div");
  readout.className = "chart-readout";
  readout.setAttribute("aria-live", "polite");
  readout.textContent = "Focus or hover a bar to inspect its value.";
  container.append(svg, readout);

  const valid = items.filter((item) => item.value !== null).slice(0, limit);
  if (!valid.length) {
    readout.textContent = "No verified observations are available for this selection.";
    return;
  }

  const labelWidth = 136;
  const valueWidth = 95;
  const left = labelWidth;
  const right = 720 - valueWidth;
  const top = 14;
  const row = 20;
  const max = Math.max(...valid.map((item) => item.value)) || 1;
  const tickMax = max * 1.08;

  for (let index = 0; index < 4; index += 1) {
    const value = (tickMax * index) / 3;
    const px = left + ((right - left) * index) / 3;
    svg.append(node("line", { x1: px, y1: top - 4, x2: px, y2: top + valid.length * row - 5, class: "chart-grid" }));
    svg.append(node("text", { x: px, y: top + valid.length * row + 9, "text-anchor": "middle", class: "chart-axis" }, formatChartValue(indicator, value)));
  }

  valid.forEach((item, index) => {
    const y = top + index * row;
    svg.append(node("text", { x: labelWidth - 10, y: y + 11, "text-anchor": "end", class: "chart-bar-label" }, item.label));
    const width = Math.max(1, ((right - left) * item.value) / tickMax);
    const bar = node("rect", {
      x: left,
      y: y + 1,
      width,
      height: 13,
      rx: 3,
      class: "chart-bar",
      tabindex: "0",
      role: "img",
      "aria-label": `${item.label}, ${year}: ${formatValue(indicator, item.value)}. ${indicator.source}.`,
    });
    const detail = `${item.label} · ${year} · ${formatValue(indicator, item.value)} · ${indicator.source}`;
    addPointTitle(bar, detail);
    const announce = () => { readout.textContent = detail; };
    bar.addEventListener("pointerenter", announce);
    bar.addEventListener("focus", announce);
    bar.addEventListener("pointerleave", () => { readout.textContent = "Focus or hover a bar to inspect its value."; });
    svg.append(bar);
    svg.append(node("text", { x: right + 8, y: y + 11, class: "chart-bar-value" }, formatChartValue(indicator, item.value)));
  });
}

export function drawAgeChart(container, ages, year, source) {
  container.replaceChildren();
  container.classList.add("age-legend");
  const items = [
    { key: "children", label: "Ages 0–14", color: "#4d9884" },
    { key: "workingAge", label: "Ages 15–64", color: "#d29a42" },
    { key: "older", label: "Ages 65+", color: "#82988d" },
  ];
  for (const item of items) {
    const value = ages[item.key];
    if (value === null || value === undefined) continue;
    const row = document.createElement("div");
    row.className = "age-row";
    row.setAttribute("aria-label", `${item.label}: ${value.toFixed(2)} percent in ${year}, ${source}`);
    const label = document.createElement("span");
    label.textContent = item.label;
    const track = document.createElement("span");
    track.className = "age-track";
    const fill = document.createElement("span");
    fill.className = "age-fill";
    fill.style.width = `${Math.max(0, Math.min(100, value))}%`;
    fill.style.backgroundColor = item.color;
    track.append(fill);
    const amount = document.createElement("strong");
    amount.className = "age-value";
    amount.textContent = `${value.toFixed(1)}%`;
    row.append(label, track, amount);
    container.append(row);
  }
}
