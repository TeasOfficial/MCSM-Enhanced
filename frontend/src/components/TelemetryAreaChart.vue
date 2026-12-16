<script setup lang="ts">
import { computed } from "vue";

export interface TelemetrySeries {
  points: readonly number[];
  color: string;
}

const props = withDefaults(
  defineProps<{
    series: TelemetrySeries[];
    max?: number;
    height?: number;
    capacity?: number;
    gridLines?: number;
  }>(),
  {
    max: undefined,
    height: 78,
    capacity: 60,
    gridLines: 3
  }
);

const VIEW_W = 280;
const VIEW_H = 78;
const PAD_TOP = 6;
const PAD_BOTTOM = 2;

const yMax = computed(() => {
  if (props.max && props.max > 0) return props.max;
  let peak = 0;
  for (const s of props.series) {
    for (const v of s.points) {
      const n = Number(v);
      if (Number.isFinite(n) && n > peak) peak = n;
    }
  }
  return Math.max(1, peak * 1.15);
});

const gridYList = computed(() => {
  const count = Math.max(0, props.gridLines);
  const usable = VIEW_H - PAD_TOP - PAD_BOTTOM;
  return Array.from({ length: count }, (_, idx) =>
    Number((PAD_TOP + ((idx + 1) / (count + 1)) * usable).toFixed(1))
  );
});

const chartSeries = computed(() => {
  const cap = Math.max(2, props.capacity);
  const denom = cap - 1;
  const usable = VIEW_H - PAD_TOP - PAD_BOTTOM;
  const baseY = VIEW_H - PAD_BOTTOM;
  const ceiling = yMax.value;

  return props.series.map((s) => {
    const finite = s.points.map(Number).filter(Number.isFinite);
    if (finite.length < 2) {
      return { color: s.color, line: "", area: "" };
    }
    const slice = finite.slice(-cap);
    const startIdx = cap - slice.length;
    const coords = slice.map((val, idx) => {
      const x = ((startIdx + idx) / denom) * VIEW_W;
      const ratio = Math.min(1, Math.max(0, val / ceiling));
      const y = baseY - ratio * usable;
      return { x, y };
    });
    const line = coords.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
    const first = coords[0];
    const last = coords[coords.length - 1];
    const area = `${first.x.toFixed(1)},${baseY.toFixed(1)} ${line} ${last.x.toFixed(1)},${baseY.toFixed(1)}`;
    return { color: s.color, line, area };
  });
});
</script>

<template>
  <svg
    class="ag-area-chart"
    :style="{ height: `${height}px` }"
    :viewBox="`0 0 ${VIEW_W} ${VIEW_H}`"
    preserveAspectRatio="none"
    aria-hidden="true"
  >
    <line
      v-for="(gy, idx) in gridYList"
      :key="idx"
      x1="0"
      :y1="gy"
      :x2="VIEW_W"
      :y2="gy"
      class="ag-chart-grid"
    />
    <template v-for="(item, idx) in chartSeries" :key="idx">
      <polygon
        v-if="item.area"
        :points="item.area"
        :fill="item.color"
        fill-opacity="0.22"
      />
      <polyline
        v-if="item.line"
        :points="item.line"
        fill="none"
        :stroke="item.color"
        stroke-width="1.75"
        stroke-linejoin="round"
        stroke-linecap="round"
        vector-effect="non-scaling-stroke"
      />
    </template>
  </svg>
</template>

<style lang="scss" scoped>
.ag-area-chart {
  display: block;
  width: 100%;
  overflow: visible;
}

.ag-chart-grid {
  stroke: var(--border);
  stroke-opacity: 0.7;
  stroke-width: 1;
  vector-effect: non-scaling-stroke;
}
</style>
