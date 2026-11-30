<script setup lang="ts">
import type { FunctionalComponent } from "vue";

const props = defineProps<{
  icon?: FunctionalComponent;
}>();
</script>

<template>
  <div class="inner-card-wrapper">
    <div class="inner-card-container">
      <a-typography-text strong>
        <slot name="title"></slot>
      </a-typography-text>
      <div class="mt-10">
        <a-typography-text>
          <slot name="body"></slot>
        </a-typography-text>

        <div v-if="props.icon" class="bg-icon">
          <component :is="props.icon"></component>
        </div>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
@keyframes icon-sway {
  0%,
  100% {
    transform: translateX(0) rotate(0deg);
  }
  25% {
    transform: translateX(-4px) rotate(-3deg);
  }
  75% {
    transform: translateX(4px) rotate(3deg);
  }
}

.bg-icon {
  position: absolute;
  right: 12px;
  font-size: 40px;
  bottom: 10px;
  color: var(--text-color);
  opacity: 0.04;
  transition: none;
}

.inner-card-wrapper {
  position: relative;
  overflow: hidden;
  border: 1px solid var(--border);
  background-color: var(--surface-soft);
  padding: 14px 16px;
  cursor: pointer;
  transition:
    background 0.2s ease,
    border-color 0.2s ease,
    transform 0.22s var(--motion-ease);
  border-radius: 16px;
}

.inner-card-wrapper:hover {
  border-color: var(--border-hover);
  background: var(--surface);
  transform: translateY(-2px);
}

.inner-card-wrapper:hover .bg-icon {
  animation: none;
}
</style>
