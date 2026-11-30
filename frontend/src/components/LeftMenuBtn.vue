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
    <component :is="icon" v-if="icon"></component>
    <a-typography-text class="text ml-6" :style="textStyle">
      {{ title }}
    </a-typography-text>
  </div>
</template>

<style lang="scss" scoped>
.isActive {
  background-color: var(--accent-soft);
  color: var(--accent-color) !important;
}
.btn {
  display: flex;
  text-align: center;
  display: flex;
  align-items: center;
  height: 40px;
  padding: 0px 12px;
  min-width: 40px;
  cursor: pointer;
  border-radius: 8px;
  transition:
    color 0.2s ease,
    background-color 0.2s ease;
  white-space: nowrap;
  text-overflow: ellipsis;
  overflow: hidden;
  width: 100%;

  .text {
    overflow: hidden;
    text-overflow: ellipsis;
    color: inherit;
  }

  &:hover {
    background-color: var(--surface-hover);
    color: var(--text-color);
  }
}
</style>
