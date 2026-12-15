// Hand-drawn SVG charts for the report. Every chart has a text equivalent next to it or inside it.
// Risk colours only ever mean risk, and always come with a word and a shape.
import { LEVEL_WORDS, el, levelBadge, levelOf, levelShape, svg } from "../dom.js";

export const AXIS_LABELS = {
  fairness: "Fairness and non-discrimination",
  privacy: "Privacy and data protection",
  transparency: "Transparency and explainability",
  safety: "Safety and robustness",
  accountability: "Accountability and human oversight",
};
// Short names that fit around the radar.
const AXIS_SHORT = { fairness: "Fairness", privacy: "Privacy", transparency: "Transparency", safety: "Safety", accountability: "Accountability" };

// Draws a chart's lines once, the first time it scrolls into view.
// With reduced motion, CSS shows the final state at once.
export function drawOnFirstView(node) {
  if (!("IntersectionObserver" in window)) {
    node.classList.add("is-drawn");
    return node;
  }
  const observer = new IntersectionObserver((entries) => {
    if (entries.some((entry) => entry.isIntersecting)) {
      // Wait one frame so the starting state is painted before the transition.
      requestAnimationFrame(() => node.classList.add("is-drawn"));
      observer.disconnect();
    }
  }, { threshold: 0.3 });
  observer.observe(node);
  return node;
}

// A half-circle gauge for the overall score, with the number, level word and shape in the middle.
export function riskGauge(score) {
  const level = levelOf(score);
  const radius = 80;
  const length = Math.PI * radius; // length of a half circle
  const arc = "M 20 100 A 80 80 0 0 1 180 100";
  const figure = el(
    "figure",
    { class: "gauge" },
    svg(
      "svg",
      { class: "gauge__svg", viewBox: "0 0 200 112", role: "img", "aria-label": `Overall risk ${score} out of 100, ${LEVEL_WORDS[level]}` },
      svg("path", { class: "gauge__track", d: arc }),
      svg("path", {
        class: `gauge__value gauge__value--${level}`,
        d: arc,
        style: `--length:${length.toFixed(1)};--filled:${((length * score) / 100).toFixed(1)}`,
      }),
    ),
    el("div", { class: "gauge__centre" }, el("span", { class: "gauge__score tabular" }, String(score)), el("span", { class: "gauge__of" }, "of 100"), levelBadge(level)),
  );
  return drawOnFirstView(figure);
}

// Point on the radar for axis i of n at a given score (0 to 100).
function radarPoint(i, n, score, centre, radius) {
  const angle = -Math.PI / 2 + (i * 2 * Math.PI) / n;
  const r = (radius * score) / 100;
  return [centre + r * Math.cos(angle), centre + r * Math.sin(angle)];
}

// A five-axis radar of the risk scores. Outward means more risk.
export function riskRadar(axes) {
  const n = axes.length;
  const centre = 150;
  const radius = 100;
  const rings = [25, 50, 75, 100].map((level) =>
    svg("polygon", { class: "radar__ring", points: axes.map((_, i) => radarPoint(i, n, level, centre, radius).join(",")).join(" ") }),
  );
  const spokes = axes.map((_, i) => {
    const [x, y] = radarPoint(i, n, 100, centre, radius);
    return svg("line", { class: "radar__spoke", x1: centre, y1: centre, x2: x, y2: y });
  });
  const shapePoints = axes.map((a, i) => radarPoint(i, n, a.score, centre, radius));
  const perimeter = shapePoints.reduce((sum, p, i) => {
    const q = shapePoints[(i + 1) % n];
    return sum + Math.hypot(q[0] - p[0], q[1] - p[1]);
  }, 0);
  const labels = axes.map((a, i) => {
    const [x, y] = radarPoint(i, n, 126, centre, radius);
    const anchor = Math.abs(x - centre) < 10 ? "middle" : x > centre ? "start" : "end";
    return svg("text", { class: "radar__label", x, y, "text-anchor": anchor, "dominant-baseline": "middle" }, `${AXIS_SHORT[a.axis]} ${a.score}`);
  });
  const dots = shapePoints.map(([x, y]) => svg("circle", { class: "radar__dot", cx: x, cy: y, r: 3.5 }));
  const description = axes.map((a) => `${AXIS_LABELS[a.axis]} ${a.score}`).join(", ");
  const figure = el(
    "figure",
    { class: "radar" },
    svg(
      "svg",
      { class: "radar__svg", viewBox: "-70 18 440 266", role: "img", "aria-label": `Risk by area, out of 100: ${description}` },
      rings,
      spokes,
      svg("polygon", { class: "radar__shape", points: shapePoints.map((p) => p.join(",")).join(" "), style: `--length:${perimeter.toFixed(1)}` }),
      dots,
      labels,
    ),
    el("figcaption", { class: "chart-caption" }, "Risk by area. Further from the centre means more risk."),
  );
  return drawOnFirstView(figure);
}

// Horizontal bars for the five axes, each with its level word and shape. Also the radar's text equivalent.
export function axisBars(axes, { onExplain } = {}) {
  const list = el("ul", { class: "axis-bars", "aria-label": "Risk by area" });
  for (const a of axes) {
    const level = levelOf(a.score);
    list.append(
      el(
        "li",
        { class: "axis-bars__row" },
        el("span", { class: "axis-bars__label" }, AXIS_LABELS[a.axis]),
        el("span", { class: "axis-bars__track", "aria-hidden": "true" }, el("span", { class: `axis-bars__fill axis-bars__fill--${level}`, style: `--value:${a.score}` })),
        levelBadge(level, a.score),
        onExplain ? onExplain(a) : null,
      ),
    );
  }
  return list;
}

// Horizontal bars for NIST coverage. Higher is better, so these are drawn in the primary colour
// with a dashed outline and labelled "Coverage", never with risk colours.
export function coverageBars(nist) {
  const list = el("ul", { class: "coverage-bars", "aria-label": "NIST AI RMF coverage, higher is better" });
  for (const item of nist) {
    list.append(
      el(
        "li",
        { class: "coverage-bars__row" },
        el("span", { class: "coverage-bars__label" }, item.function),
        el("span", { class: "coverage-bars__track", "aria-hidden": "true" }, el("span", { class: "coverage-bars__fill", style: `--value:${item.coverage}` })),
        el("span", { class: "coverage-bars__value tabular" }, `Coverage ${item.coverage}`),
      ),
    );
  }
  return list;
}

// Positions for markers that share a cell: spread around the centre so none hide another.
function fanOut(count, index) {
  if (count === 1) return [0, 0];
  const angle = -Math.PI / 2 + (index * 2 * Math.PI) / count;
  const spread = count === 2 ? 13 : 16;
  return [spread * Math.cos(angle), spread * Math.sin(angle)];
}

// The level of a likelihood x impact cell: products 1-4 low, 5-9 moderate, 10-19 high, 20-25 critical.
export function cellLevel(likelihood, impact) {
  const product = likelihood * impact;
  if (product >= 20) return "critical";
  if (product >= 10) return "high";
  if (product >= 5) return "moderate";
  return "low";
}

// A 5x5 likelihood and impact map. Each marker is a button that opens its risk.
export function riskMap(risks, onOpen) {
  const cell = 64;
  const left = 56;
  const top = 12;
  const size = cell * 5;
  const grid = [];
  for (let impact = 1; impact <= 5; impact += 1) {
    for (let likelihood = 1; likelihood <= 5; likelihood += 1) {
      grid.push(
        svg("rect", {
          class: `risk-map__cell risk-map__cell--${cellLevel(likelihood, impact)}`,
          x: left + (likelihood - 1) * cell,
          y: top + (5 - impact) * cell,
          width: cell,
          height: cell,
        }),
      );
    }
  }
  const ticks = [1, 2, 3, 4, 5].flatMap((n) => [
    svg("text", { class: "risk-map__tick", x: left + (n - 0.5) * cell, y: top + size + 20, "text-anchor": "middle" }, String(n)),
    svg("text", { class: "risk-map__tick", x: left - 12, y: top + (5 - n + 0.5) * cell, "text-anchor": "end", "dominant-baseline": "middle" }, String(n)),
  ]);
  const map = el(
    "div",
    { class: "risk-map" },
    svg(
      "svg",
      { class: "risk-map__svg", viewBox: `0 0 ${left + size + 8} ${top + size + 52}`, "aria-hidden": "true", focusable: "false" },
      grid,
      ticks,
      svg("text", { class: "risk-map__axis", x: left + size / 2, y: top + size + 44, "text-anchor": "middle" }, "Likelihood"),
      svg("text", { class: "risk-map__axis", x: 14, y: top + size / 2, "text-anchor": "middle", transform: `rotate(-90 14 ${top + size / 2})` }, "Impact"),
    ),
  );
  // Markers are HTML buttons laid over the SVG, so they work with keyboard and touch.
  const layer = el("div", { class: "risk-map__markers" });
  const width = left + size + 8;
  const height = top + size + 52;
  const byCell = new Map();
  for (const risk of risks) {
    const key = `${risk.likelihood}-${risk.impact}`;
    byCell.set(key, [...(byCell.get(key) ?? []), risk]);
  }
  for (const group of byCell.values()) {
    group.forEach((risk, index) => {
      const [dx, dy] = fanOut(group.length, index);
      const level = cellLevel(risk.likelihood, risk.impact);
      layer.append(
        el(
          "button",
          {
            type: "button",
            class: `risk-marker risk-marker--${level}`,
            // The centre of the risk's cell, as a percentage of the drawing, so it scales with it.
            style: `left:${(((left + (risk.likelihood - 0.5) * cell) / width) * 100).toFixed(2)}%;top:${(((top + (5.5 - risk.impact) * cell) / height) * 100).toFixed(2)}%;--dx:${dx.toFixed(1)}px;--dy:${dy.toFixed(1)}px`,
            "aria-label": `${risk.id}: ${risk.title}. Likelihood ${risk.likelihood}, impact ${risk.impact}, ${LEVEL_WORDS[level]}.`,
            onclick: () => onOpen(risk),
          },
          levelShape(level, 10),
          risk.id,
        ),
      );
    });
  }
  map.append(layer);
  return el(
    "figure",
    { class: "risk-map-figure" },
    map,
    el("figcaption", { class: "chart-caption" }, "Each marker is a risk, placed by likelihood (across) and impact (up). Select one to read it. The table below lists the same risks."),
  );
}

// The level of one risk from likelihood x impact, as a badge.
export function riskBadge(risk) {
  return levelBadge(cellLevel(risk.likelihood, risk.impact));
}

