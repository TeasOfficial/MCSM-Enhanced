<script setup lang="ts">
import type { FunctionalComponent } from "vue";

defineProps<{
  title: string;
  textStyle?: any;
  icon?: FunctionalComponent;
  isActive?: boolean;
}>();
</script>

<template>
  <div :class="{ btn: true, isActive: isActive }">
    <component :is="icon" v-if="icon" class="btn-icon"></component>
    <span class="text" :style="textStyle">
      {{ title }}
    </span>
  </div>
</template>

<style lang="scss" scoped>
.btn {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 40px;
  padding: 0 16px;
  min-width: 40px;
  color: var(--text-2);
  font-size: 13.5px;
  font-weight: 500;
  cursor: pointer;
  border-radius: var(--radius-pill);
  transition:
    color 0.16s ease,
    background-color 0.16s ease,
    box-shadow 0.16s ease;
  white-space: nowrap;
  text-overflow: ellipsis;
  overflow: hidden;
  width: 100%;
  user-select: none;

  .btn-icon {
    font-size: 14px;
    opacity: 0.72;
    flex-shrink: 0;
  }

  .text {
    overflow: hidden;
    text-overflow: ellipsis;
    color: inherit;
    line-height: 1.3;
  }

  &:hover {
    background-color: var(--surface-soft);
    color: var(--text);

    .btn-icon {
      opacity: 0.95;
    }
  }
}

.isActive {
  background-color: var(--pill-bg) !important;
  color: var(--pill-txt) !important;
  font-weight: 600;
  box-shadow: 0 4px 12px rgba(15, 23, 42, 0.08);

  .btn-icon {
    opacity: 1 !important;
  }
}
</style>
