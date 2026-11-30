export type ChartCssVariableReader = Pick<CSSStyleDeclaration, "getPropertyValue">;

export interface OverviewChartPalette {
  accent: string;
  success: string;
  text: string;
  textMuted: string;
  border: string;
  tooltipBackground: string;
  tooltipText: string;
}

const FALLBACK_LIGHT = {
  accent: "#2563eb",
  success: "#10b981",
  text: "#111318",
  textMuted: "#8c93a3",
  border: "rgba(15, 23, 42, 0.16)"
} as const;

const FALLBACK_DARK = {
  accent: "#60a5fa",
  success: "#34d399",
  text: "#f3f5f8",
  textMuted: "#646b7d",
  border: "rgba(255, 255, 255, 0.16)"
} as const;

function readValue(reader: ChartCssVariableReader, names: string[], fallback: string) {
  for (const name of names) {
    const value = reader.getPropertyValue(name).trim();
    if (value) return value;
  }
  return fallback;
}

/**
 * Resolve the active Antigravity design tokens into concrete colors for ECharts canvas
 * rendering. CSS variables work for DOM styles, but ECharts needs real colors.
 */
export function resolveOverviewChartPalette(
  reader: ChartCssVariableReader,
  isDark: boolean
): OverviewChartPalette {
  const fallback = isDark ? FALLBACK_DARK : FALLBACK_LIGHT;
  const text = readValue(reader, ["--text", "--text-color"], fallback.text);

  return {
    accent: readValue(reader, ["--blue", "--accent-color"], fallback.accent),
    success: readValue(reader, ["--ok", "--ok-color"], fallback.success),
    text,
    textMuted: readValue(reader, ["--text-3", "--text-muted"], fallback.textMuted),
    border: readValue(reader, ["--border-hover", "--border-strong"], fallback.border),
    tooltipBackground: isDark ? "rgba(20, 22, 30, 0.96)" : "rgba(255, 255, 255, 0.96)",
    tooltipText: text
  };
}

/** Add alpha to a hex/rgb color while leaving unsupported formats unchanged. */
export function withAlpha(color: string, alpha: number): string {
  const normalized = color.trim();
  const clampedAlpha = Math.min(1, Math.max(0, alpha));

  const shortHex = /^#([0-9a-f]{3})$/i.exec(normalized);
  if (shortHex) {
    const [r, g, b] = shortHex[1].split("").map((part) => parseInt(part + part, 16));
    return `rgba(${r}, ${g}, ${b}, ${clampedAlpha})`;
  }

  const longHex = /^#([0-9a-f]{6})$/i.exec(normalized);
  if (longHex) {
    const value = longHex[1];
    const r = parseInt(value.slice(0, 2), 16);
    const g = parseInt(value.slice(2, 4), 16);
    const b = parseInt(value.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${clampedAlpha})`;
  }

  const rgb = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*[\d.]+)?\s*\)$/i.exec(
    normalized
  );
  if (rgb) {
    return `rgba(${rgb[1]}, ${rgb[2]}, ${rgb[3]}, ${clampedAlpha})`;
  }

  return normalized;
}
