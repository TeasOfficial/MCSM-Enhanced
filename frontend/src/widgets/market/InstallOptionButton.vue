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
    <div class="button-icon">
      <component :is="option.icon" />
    </div>
    <div class="button-content">
      <span class="button-label">{{ option.label }}</span>
      <span class="button-desc">{{ option.description }}</span>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.install-option-button {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 20px 22px;
  min-height: 112px;
  border-radius: 20px;
  border: 1px solid var(--border);
  background: var(--surface-solid);
  color: var(--text);
  cursor: pointer;
  user-select: none;
  transition:
    transform 200ms var(--motion-ease),
    border-color 180ms ease,
    background-color 180ms ease,
    box-shadow 180ms ease;

  &:hover {
    transform: translateY(-2px);
    border-color: var(--border-hover);
    box-shadow: var(--shadow-card);
  }

  &.selected {
    border-color: var(--pill-bg);
    background: color-mix(in srgb, var(--pill-bg) 4%, var(--surface-solid));
    box-shadow: 0 0 0 1px var(--pill-bg);

    .button-icon {
      background: var(--pill-bg);
      color: var(--pill-txt);
    }
  }

  .button-icon {
    flex-shrink: 0;
    width: 46px;
    height: 46px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: var(--radius-pill);
    font-size: 18px;
    color: var(--text-2);
    background: var(--surface-soft);
    transition:
      color 180ms ease,
      background-color 180ms ease;
  }

  .button-content {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 5px;
  }

  .button-label {
    font-size: 15px;
    font-weight: 600;
    letter-spacing: -0.015em;
    color: var(--text);
  }

  .button-desc {
    font-size: 12.5px;
    color: var(--text-3);
    line-height: 1.5;
  }
}
</style>
