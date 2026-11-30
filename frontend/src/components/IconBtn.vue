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
  padding: 6px 8px;
  border: 1px solid transparent;

  cursor: pointer;
  user-select: none;
  transition:
    border-color 0.2s ease,
    background-color 0.2s ease;
  border-radius: 8px;

  &:hover {
    background-color: var(--surface-hover);
    border-color: var(--border-strong);
    box-shadow: none;
  }
}
</style>
