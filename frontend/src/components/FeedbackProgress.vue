<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";

const props = withDefaults(
  defineProps<{
    duration: number;
    onComplete: () => void;
    variant?: "message" | "notification";
  }>(),
  {
    variant: "message"
  }
);

const bar = ref<HTMLElement>();
let hoverTarget: Element | null = null;
let frameTask = 0;
let closeTask: ReturnType<typeof setTimeout> | undefined;
let totalMs = 0;
let remainingMs = 0;
let startedAt = 0;
let completed = false;

function setProgress(ratio: number) {
  if (bar.value) bar.value.style.transform = `scaleX(${Math.max(0, Math.min(1, ratio))})`;
}

function clearTasks() {
  if (frameTask) cancelAnimationFrame(frameTask);
  frameTask = 0;
  if (closeTask) clearTimeout(closeTask);
  closeTask = undefined;
}

function complete() {
  if (completed) return;
  completed = true;
  clearTasks();
  props.onComplete();
}

function tick(now: number) {
  const left = Math.max(0, remainingMs - (now - startedAt));
  setProgress(left / totalMs);
  if (left <= 0) {
    complete();
    return;
  }
  frameTask = requestAnimationFrame(tick);
}

function run(ms: number) {
  if (ms <= 0) {
    complete();
    return;
  }
  remainingMs = ms;
  startedAt = performance.now();
  closeTask = setTimeout(complete, ms);
  frameTask = requestAnimationFrame(tick);
}

function pause() {
  if (completed) return;
  const now = performance.now();
  remainingMs = Math.max(0, remainingMs - (now - startedAt));
  clearTasks();
  setProgress(remainingMs / totalMs);
}

function resume() {
  if (completed || remainingMs <= 0) return;
  run(remainingMs);
}

onMounted(() => {
  totalMs = Math.max(1, props.duration * 1000);
  remainingMs = totalMs;
  setProgress(1);
  hoverTarget = bar.value?.closest(".ant-message-notice-content, .ant-notification-notice") ?? null;
  hoverTarget?.addEventListener("mouseenter", pause);
  hoverTarget?.addEventListener("mouseleave", resume);
  run(totalMs);
});

onBeforeUnmount(() => {
  clearTasks();
  hoverTarget?.removeEventListener("mouseenter", pause);
  hoverTarget?.removeEventListener("mouseleave", resume);
  hoverTarget = null;
});
</script>

<template>
  <div class="feedback-progress-track" :class="`is-${variant}`" aria-hidden="true">
    <div ref="bar" class="feedback-progress-bar"></div>
  </div>
</template>
