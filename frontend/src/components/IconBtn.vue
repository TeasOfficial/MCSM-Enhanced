<script setup lang="ts">
import type { FunctionalComponent } from "vue";

defineProps<{
  icon: FunctionalComponent;
  title: string;
  placement?: string;
  warning?: boolean;
  tooltip?: string;
}>();

defineEmits(["click"]);
</script>

<template>
  <a-tooltip :placement="<any>(placement ? placement : 'top')">
    <template #title>
      <span v-if="tooltip" style="white-space: pre-wrap">{{ tooltip }}</span>
      <span v-else>{{ title }}</span>
    </template>
    <span class="btn" :class="{ 'color-warning': warning }" @click="$emit('click')">
      <component :is="icon"></component>
    </span>
  </a-tooltip>
</template>

<style scoped lang="scss">
.btn {
  display: inline-grid;
  place-items: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 1px solid transparent;
  background-color: var(--surface-soft);
  color: var(--text-2);
  font-size: 13.5px;
  cursor: pointer;
  user-select: none;
  transition:
    color 0.16s ease,
    border-color 0.16s ease,
    background-color 0.16s ease,
    transform 0.16s ease;
  border-radius: var(--radius-pill);

  &:hover {
    background-color: var(--surface-solid);
    border-color: var(--border-hover);
    color: var(--text);
  }

  &.color-warning {
    color: var(--warn);
    background-color: color-mix(in srgb, var(--warn) 14%, transparent);
    border-color: color-mix(in srgb, var(--warn) 28%, transparent);
  }
}
</style>
