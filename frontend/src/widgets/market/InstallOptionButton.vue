<script setup lang="ts">
import type { Component } from "vue";

defineProps<{
  selected?: boolean;
  option: {
    label: string;
    icon: Component;
    description: string;
    action: EventListener;
  };
}>();

const handleClick = (e: Event, action: EventListener) => {
  action(e);
};
</script>

<template>
  <div
    class="install-option-button"
    :class="{ selected }"
    role="button"
    tabindex="0"
    @click="(e) => handleClick(e, option.action)"
    @keydown.enter.space.prevent="(e) => handleClick(e, option.action)"
  >
    <div class="button-inner">
      <div class="button-icon">
        <component :is="option.icon" />
      </div>
      <div class="button-content">
        <span class="button-label">{{ option.label }}</span>
        <span class="button-desc">{{ option.description }}</span>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.install-option-button {
  cursor: pointer;
  border-radius: var(--radius-surface);
  padding: 1px;
  background: var(--surface-muted);
  border: 1px solid var(--border-color);
  color: var(--text-color);
  height: 130px;
  transition:
    background-color 0.25s ease,
    border-color 0.25s ease,
    color 0.25s ease;

  &:hover {
    background: var(--surface-hover);
    border-color: var(--border-strong);
  }

  &.selected {
    background: var(--accent-soft);
    border-color: var(--accent-color);
    box-shadow: none;
  }

  &.selected .button-inner {
    background: var(--surface-color);
  }

  .button-inner {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 16px 18px;
    border-radius: 8px;
    background: var(--surface-color);
    height: 100%;
    min-height: 72px;
  }

  &:hover .button-inner {
    background: var(--surface-color);
  }

  .button-icon {
    flex-shrink: 0;
    width: 50px;
    height: 50px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 8px;
    font-size: 20px;
    color: var(--accent-color);
    background: var(--accent-soft);
    transition:
      color 0.25s ease,
      background-color 0.25s ease;
  }

  &:hover .button-icon {
    color: var(--accent-hover);
    background: var(--accent-soft);
  }

  .button-content {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .button-label {
    font-size: 15px;
    font-weight: 600;
    color: var(--text-color);
  }

  .button-desc {
    font-size: 13px;
    color: var(--text-secondary);
    line-height: 1.35;
    max-height: 50px;
    overflow: auto;
    scrollbar-width: none;
    -ms-overflow-style: none;

    &::-webkit-scrollbar {
      display: none;
    }
  }

  .button-cta {
    flex-shrink: 0;
    font-size: 13px;
    font-weight: 500;
    color: var(--accent-color);
    transition: color 0.2s ease;
  }

  &:hover .button-cta {
    color: var(--accent-hover);
  }
}
</style>
