import { describe, expect, it } from "vitest";
import { resolveOverviewChartPalette, withAlpha } from "../overviewChartPalette";

describe("overviewChartPalette", () => {
  it("resolves the active v5 tokens", () => {
    const values: Record<string, string> = {
      "--accent-color": "#2563eb",
      "--ok-color": "#0d9f6e",
      "--text-color": "#1e293b",
      "--text-muted": "#64748b",
      "--border-strong": "#cbd5e1"
    };

    const palette = resolveOverviewChartPalette(
      {
        getPropertyValue: (name) => values[name] ?? ""
      },
      false
    );

    expect(palette).toMatchObject({
      accent: "#2563eb",
      success: "#0d9f6e",
      text: "#1e293b",
      textMuted: "#64748b",
      border: "#cbd5e1"
    });
  });

  it("uses dark fallbacks when the active theme tokens are unavailable", () => {
    const palette = resolveOverviewChartPalette(
      {
        getPropertyValue: () => ""
      },
      true
    );

    expect(palette.accent).toBe("#60a5fa");
    expect(palette.success).toBe("#3ed598");
    expect(palette.tooltipBackground).toBe("rgba(15, 23, 42, 0.96)");
  });

  it("adds alpha to hex and rgb colors", () => {
    expect(withAlpha("#2563eb", 0.3)).toBe("rgba(37, 99, 235, 0.3)");
    expect(withAlpha("#abc", 0.5)).toBe("rgba(170, 187, 204, 0.5)");
    expect(withAlpha("rgb(12, 34, 56)", 0.25)).toBe("rgba(12, 34, 56, 0.25)");
  });
});
