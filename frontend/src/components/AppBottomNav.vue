<script setup lang="ts">
import { useHeaderMenus } from "@/hooks/useHeaderMenus";
import {
  MenuOutlined
} from "@ant-design/icons-vue";
import { useRoute } from "vue-router";

const route = useRoute();
const { menus, handleToPage } = useHeaderMenus();

const isActive = (path: string): boolean => {
  if (route.path === path) return true;
  if (path === "/") return false;
  return route.path.startsWith(path + "/");
};

type HeaderMenuItem = (typeof menus.value)[number];
const handleMenuItemClick = (item: HeaderMenuItem) => {
  if (item.meta.onclick) {
    (item.meta.onclick as () => void)();
  } else {
    handleToPage(item.path);
  }
};
</script>

<template>
  <nav class="mobile-bottom-nav" aria-label="Main navigation">
    <button
      v-for="item in menus"
      :key="item.path"
      class="mobile-nav-item"
      :class="{ 'mobile-nav-item--active': isActive(item.path) }"
      @click="handleMenuItemClick(item)"
    >
      <component :is="item.icon ?? MenuOutlined" class="mobile-nav-icon" />
      <span class="mobile-nav-label">{{ item.name }}</span>
    </button>
  </nav>
</template>

<style lang="scss" scoped>
.mobile-bottom-nav {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 1000;
  display: flex;
  align-items: stretch;
  gap: 2px;
  min-height: 64px;
  padding: 6px 8px calc(6px + env(safe-area-inset-bottom));
  overflow-x: auto;
  border-top: 1px solid var(--border-color);
  background: var(--bottom-nav-background-color);
}

.mobile-nav-item {
  flex: 1 0 64px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-width: 64px;
  padding: 5px 8px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--text-secondary);
  cursor: pointer;
  outline: none;
  -webkit-tap-highlight-color: transparent;
  transition:
    color 0.2s ease,
    background-color 0.2s ease;

  &:hover {
    background: var(--surface-hover);
    color: var(--text-color);
  }
}

.mobile-nav-item--active {
  background: var(--accent-soft);
  color: var(--accent-color);
}

.mobile-nav-icon {
  font-size: 18px;
}

.mobile-nav-label {
  max-width: 72px;
  overflow: hidden;
  font-size: 11px;
  line-height: 1.2;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
