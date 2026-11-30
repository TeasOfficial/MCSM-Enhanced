// @vitest-environment jsdom
import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import Sparkline from "../Sparkline.vue";

const parsePoints = (wrapper: ReturnType<typeof mount>) => {
  const polyline = wrapper.find("polyline");
  if (!polyline.exists()) return null;
  return polyline
    .attributes("points")!
    .split(" ")
    .map((pair) => pair.split(",").map(Number) as [number, number]);
};

describe("Sparkline", () => {
  it("renders nothing until there are two samples", () => {
    expect(parsePoints(mount(Sparkline, { props: { points: [] } }))).toBeNull();
    expect(parsePoints(mount(Sparkline, { props: { points: [42] } }))).toBeNull();
    // Non-finite samples are ignored, so a single usable sample is still not a line.
    expect(parsePoints(mount(Sparkline, { props: { points: [1, Number.NaN] } }))).toBeNull();
  });

  it("spreads the series across the full viewBox width", () => {
    const points = parsePoints(mount(Sparkline, { props: { points: [1, 2, 3] } }))!;
    expect(points).toHaveLength(3);
    expect(points[0][0]).toBe(0);
    expect(points[2][0]).toBe(200);
    expect(points[1][0]).toBe(100);
  });

  it("maps the min sample to the bottom padding and the max to the top", () => {
    const points = parsePoints(mount(Sparkline, { props: { points: [0, 10] } }))!;
    // VIEW_H = 26, PAD = 2 → y in [2, 24], y axis points down.
    expect(points[0][1]).toBe(24);
    expect(points[1][1]).toBe(2);
  });

  it("centers a flat series instead of collapsing it to the bottom", () => {
    const points = parsePoints(mount(Sparkline, { props: { points: [7, 7, 7] } }))!;
    expect(points.map(([, y]) => y)).toEqual([13, 13, 13]);
  });

  it("keeps the stroke crisp when the aspect ratio is stretched", () => {
    const wrapper = mount(Sparkline, { props: { points: [1, 5, 3], height: 14 } });
    const svg = wrapper.find("svg");
    expect(svg.attributes("preserveAspectRatio")).toBe("none");
    expect(svg.attributes("viewBox")).toBe("0 0 200 26");
    expect(wrapper.find("polyline").attributes("vector-effect")).toBe("non-scaling-stroke");
    expect(svg.attributes("style")).toContain("height: 14px");
  });

  it("colours itself through currentColor so the theme decides the hue", () => {
    // jsdom drops `var()` from inline styles, so use a literal colour here;
    // callers pass CSS variables (`var(--ok-color)`), which browsers keep.
    const wrapper = mount(Sparkline, {
      props: { points: [1, 2], color: "#0d9f6e", opacity: 0.85 }
    });
    expect(wrapper.find("polyline").attributes("stroke")).toBe("currentColor");
    // jsdom normalizes the colour to `rgb(...)`, so assert on the channel values.
    expect(wrapper.find("svg").attributes("style")).toContain("color: rgb(13, 159, 110)");
    expect(wrapper.find("svg").attributes("style")).toContain("opacity: 0.85");
  });
});
