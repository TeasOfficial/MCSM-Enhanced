<script setup lang="ts">
import { computed } from "vue";

/**
 * Tiny inline SVG sparkline used by the v5 telemetry band and instance cards.
 * Deliberately dependency-free: the mockup draws these with a plain
 * `<polyline>` so the color follows the active theme through `currentColor`
 * and there is no chart instance to resize or dispose.
 */
const props = withDefaults(
  defineProps<{
    /** Raw samples, oldest first. Fewer than two finite samples renders nothing. */
    points?: readonly number[] | null;
    /** Rendered height in px; the aspect ratio is stretched to fit. */
    height?: number;
    /** Any CSS color. Defaults to the v5 accent token. */
    color?: string;
    opacity?: number;
  }>(),
  {
    points: () => [],
    height: 26,
    color: "var(--accent-color)",
    opacity: 0.9
  }
);

const VIEW_W = 200;
const VIEW_H = 26;
const PAD = 2;

const polylinePoints = computed(() => {
  const values = (props.points ?? []).map((value) => Number(value)).filter(Number.isFinite);
  if (values.length < 2) return "";

  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min;
  const usableHeight = VIEW_H - PAD * 2;

  return values
    .map((value, index) => {
      const x = (index / (values.length - 1)) * VIEW_W;
      // A flat series sits on the center line instead of collapsing to the bottom.
      const ratio = span === 0 ? 0.5 : (value - min) / span;
      const y = VIEW_H - PAD - ratio * usableHeight;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
});
</script>

<template>
  <svg
    class="sparkline"
    :style="{ height: `${height}px`, color, opacity }"
    :viewBox="`0 0 ${VIEW_W} ${VIEW_H}`"
    preserveAspectRatio="none"
    aria-hidden="true"
  >
    <polyline
      v-if="polylinePoints"
      :points="polylinePoints"
      fill="none"
      stroke="currentColor"
      stroke-width="1.6"
      stroke-linecap="round"
      stroke-linejoin="round"
      vector-effect="non-scaling-stroke"
    />
  </svg>
</template>

<style lang="scss" scoped>
.sparkline {
  display: block;
  width: 100%;
}
</style>
