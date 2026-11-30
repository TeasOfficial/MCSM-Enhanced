<script setup lang="ts">
import type { Component } from "vue";

defineProps<{
  title: string;
  value: string;
  /** Optional Ant Design Vue icon component */
  icon?: Component;
}>();
</script>

<template>
  <div class="container">
    <div class="title">
      <span>{{ title }}</span>
    </div>
    <div class="content" :title="value">
      {{ value }}
    </div>
  </div>
</template>

<style lang="scss" scoped>
.container {
  min-width: 0;

  .title {
    color: var(--text-3);
    font-size: 12px;
    font-weight: 500;
    margin-bottom: 6px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .content {
    color: var(--text);
    font-family: var(--font-mono);
    font-size: 14.5px;
    font-weight: 550;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
}
</style>
