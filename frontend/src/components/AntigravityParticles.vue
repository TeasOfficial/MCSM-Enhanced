<script setup lang="ts">
import { useAppConfigStore } from "@/stores/useAppConfigStore";
import { computed, onMounted, onUnmounted, ref, watch } from "vue";

interface Particle {
  px: number;
  py: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
}

const COLORS = ["#4285F4", "#34A853", "#FBBC05", "#EA4335", "#8B5CF6"];
const DOT_COUNT = 46;
const REPULSE_RADIUS = 110;

const { isDarkTheme, particlesEnabled, hasBgImage } = useAppConfigStore();
const canvasRef = ref<HTMLCanvasElement | null>(null);

const isVisible = computed(() => particlesEnabled.value && !hasBgImage.value);

let rafId = 0;
let width = 0;
let height = 0;
let dpr = 1;
let dots: Particle[] = [];
let reducedMotion = false;
let motionQuery: MediaQueryList | null = null;
const mouse = { x: -999, y: -999 };

const stopLoop = () => {
  if (rafId) {
    cancelAnimationFrame(rafId);
    rafId = 0;
  }
};

const drawFrame = (animate: boolean) => {
  const canvas = canvasRef.value;
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.clearRect(0, 0, width, height);
  ctx.globalAlpha = isDarkTheme.value ? 0.36 : 0.3;

  for (const d of dots) {
    if (animate) {
      const dx = d.px - mouse.x;
      const dy = d.py - mouse.y;
      const dist = Math.hypot(dx, dy);
      if (dist < REPULSE_RADIUS && dist > 1) {
        d.px += (dx / dist) * 1.4;
        d.py += (dy / dist) * 1.4;
      }
      d.px += d.vx;
      d.py += d.vy;
      if (d.py < -10) {
        d.py = height + 10;
        d.px = Math.random() * width;
      }
      if (d.px < -10) d.px = width + 10;
      if (d.px > width + 10) d.px = -10;
    }

    ctx.fillStyle = d.color;
    ctx.beginPath();
    ctx.arc(d.px, d.py, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
};

const tick = () => {
  if (!isVisible.value || reducedMotion) {
    stopLoop();
    return;
  }
  drawFrame(true);
  rafId = requestAnimationFrame(tick);
};

const resize = () => {
  const canvas = canvasRef.value;
  if (!canvas) return;
  width = window.innerWidth;
  height = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  if (dots.length === 0) {
    dots = Array.from({ length: DOT_COUNT }, (_, idx) => ({
      px: Math.random() * width,
      py: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.22,
      vy: -0.08 - Math.random() * 0.18,
      r: 1.4 + Math.random() * 1.6,
      color: COLORS[idx % COLORS.length]
    }));
  }
  if (isVisible.value) {
    drawFrame(false);
  }
};

const startField = () => {
  stopLoop();
  if (!isVisible.value) return;
  resize();
  if (reducedMotion) {
    drawFrame(false);
  } else {
    tick();
  }
};

const onMouseMove = (e: MouseEvent) => {
  mouse.x = e.clientX;
  mouse.y = e.clientY;
};

const onMouseLeave = () => {
  mouse.x = -999;
  mouse.y = -999;
};

const onMotionChange = (e: MediaQueryListEvent) => {
  reducedMotion = e.matches;
  startField();
};

watch([isVisible, isDarkTheme], () => {
  if (isVisible.value) {
    if (reducedMotion) {
      drawFrame(false);
    } else if (!rafId) {
      startField();
    }
  } else {
    stopLoop();
  }
});

onMounted(() => {
  if (typeof window === "undefined") return;
  motionQuery = window.matchMedia?.("(prefers-reduced-motion: reduce)") ?? null;
  reducedMotion = Boolean(motionQuery?.matches);
  motionQuery?.addEventListener?.("change", onMotionChange);
  window.addEventListener("resize", resize);
  window.addEventListener("mousemove", onMouseMove, { passive: true });
  window.addEventListener("mouseleave", onMouseLeave);
  startField();
});

onUnmounted(() => {
  stopLoop();
  motionQuery?.removeEventListener?.("change", onMotionChange);
  window.removeEventListener("resize", resize);
  window.removeEventListener("mousemove", onMouseMove);
  window.removeEventListener("mouseleave", onMouseLeave);
});
</script>

<template>
  <canvas v-if="isVisible" ref="canvasRef" class="ag-particles-canvas" aria-hidden="true" />
</template>

<style scoped>
.ag-particles-canvas {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 0;
}
</style>
