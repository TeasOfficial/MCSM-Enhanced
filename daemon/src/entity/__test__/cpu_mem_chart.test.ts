import { describe, expect, it } from "vitest";
import {
  appendCpuMemSample,
  CPU_MEM_CHART_MAX,
  normalizeCpuMemSample,
  type CpuMemSample
} from "../instance/cpu_mem_chart";

describe("normalizeCpuMemSample", () => {
  it("keeps finite non-negative readings", () => {
    expect(normalizeCpuMemSample(12.5, 46)).toEqual({ cpu: 12.5, mem: 46 });
  });

  it("floors negatives and replaces non-finite values with zero", () => {
    expect(normalizeCpuMemSample(-3, undefined)).toEqual({ cpu: 0, mem: 0 });
    expect(normalizeCpuMemSample("abc", Number.NaN)).toEqual({ cpu: 0, mem: 0 });
    expect(normalizeCpuMemSample(null, null)).toEqual({ cpu: 0, mem: 0 });
  });

  it("accepts numeric strings coming from persisted configs", () => {
    expect(normalizeCpuMemSample("7", "31")).toEqual({ cpu: 7, mem: 31 });
  });
});

describe("appendCpuMemSample", () => {
  it("appends in order", () => {
    const chart: CpuMemSample[] = [];
    appendCpuMemSample(chart, { cpu: 1, mem: 10 });
    appendCpuMemSample(chart, { cpu: 2, mem: 20 });
    expect(chart).toEqual([
      { cpu: 1, mem: 10 },
      { cpu: 2, mem: 20 }
    ]);
  });

  it("keeps only the newest samples once the buffer is full", () => {
    const chart: CpuMemSample[] = [];
    for (let index = 0; index < CPU_MEM_CHART_MAX + 5; index++) {
      appendCpuMemSample(chart, { cpu: index, mem: index });
    }
    expect(chart).toHaveLength(CPU_MEM_CHART_MAX);
    // Oldest five were dropped, the newest sample is still last.
    expect(chart[0].cpu).toBe(5);
    expect(chart[chart.length - 1].cpu).toBe(CPU_MEM_CHART_MAX + 4);
  });

  it("never grows without bound across repeated appends", () => {
    const chart: CpuMemSample[] = [];
    for (let index = 0; index < 10_000; index++) {
      appendCpuMemSample(chart, { cpu: index, mem: 0 });
    }
    expect(chart).toHaveLength(CPU_MEM_CHART_MAX);
  });
});
