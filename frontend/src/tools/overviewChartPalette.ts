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
  success: "#0d9f6e",
  text: "#1e293b",
  textMuted: "#94a3b8",
  border: "#cbd5e1"
} as const;

const FALLBACK_DARK = {
  accent: "#60a5fa",
  success: "#3ed598",
  text: "#e2e8f0",
  textMuted: "#64748b",
  border: "#475569"
} as const;

function readValue(reader: ChartCssVariableReader, name: string, fallback: string) {
  const value = reader.getPropertyValue(name).trim();
  return value || fallback;
}

/**
 * Resolve the active v5 design tokens into concrete colors for ECharts canvas
 * rendering. CSS variables work for DOM styles, but ECharts needs real colors.
 */
export function resolveOverviewChartPalette(
  reader: ChartCssVariableReader,
  isDark: boolean
): OverviewChartPalette {
  const fallback = isDark ? FALLBACK_DARK : FALLBACK_LIGHT;

  return {
    accent: readValue(reader, "--accent-color", fallback.accent),
    success: readValue(reader, "--ok-color", fallback.success),
    text: readValue(reader, "--text-color", fallback.text),
    textMuted: readValue(reader, "--text-muted", fallback.textMuted),
    border: readValue(reader, "--border-strong", fallback.border),
    tooltipBackground: isDark ? "rgba(15, 23, 42, 0.96)" : "rgba(255, 255, 255, 0.98)",
    tooltipText: fallback.text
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
