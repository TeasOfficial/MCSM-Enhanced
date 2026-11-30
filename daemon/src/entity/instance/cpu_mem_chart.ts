/**
 * Bounded CPU/memory history for an instance.
 *
 * The panel draws a sparkline from this buffer, so it only needs the newest
 * samples. Kept as pure helpers so the ring-buffer behaviour can be unit
 * tested without booting a real `Instance`.
 */

export interface CpuMemSample {
  cpu: number;
  mem: number;
}

/** How many samples are kept per instance (a few minutes at the stats cadence). */
export const CPU_MEM_CHART_MAX = 30;

/** Clamp a raw stats reading into a non-negative sample. */
export function normalizeCpuMemSample(cpu: unknown, mem: unknown): CpuMemSample {
  const cpuValue = Number(cpu);
  const memValue = Number(mem);
  return {
    cpu: Number.isFinite(cpuValue) ? Math.max(0, cpuValue) : 0,
    mem: Number.isFinite(memValue) ? Math.max(0, memValue) : 0
  };
}

/** Append a sample and drop the oldest ones so the buffer stays capped. */
export function appendCpuMemSample(
  chart: CpuMemSample[],
  sample: CpuMemSample,
  max = CPU_MEM_CHART_MAX
) {
  chart.push(sample);
  if (chart.length > max) {
    chart.splice(0, chart.length - max);
  }
}
