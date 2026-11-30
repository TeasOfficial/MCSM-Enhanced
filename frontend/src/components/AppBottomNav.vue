<script setup lang="ts">
import { useHeaderMenus } from "@/hooks/useHeaderMenus";
import { MenuOutlined } from "@ant-design/icons-vue";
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
  <div v-if="menus.length > 0" class="mobile-bottom-nav-wrap">
    <nav class="mobile-bottom-nav" aria-label="Main navigation">
      <button
        v-for="item in menus"
        :key="item.path"
        type="button"
        class="mobile-nav-item"
        :class="{ 'mobile-nav-item--active': isActive(item.path) }"
        @click="handleMenuItemClick(item)"
      >
        <component :is="item.icon ?? MenuOutlined" class="mobile-nav-icon" />
        <span class="mobile-nav-label">{{ item.name }}</span>
      </button>
    </nav>
  </div>
</template>

<style lang="scss" scoped>
.mobile-bottom-nav-wrap {
  position: fixed;
  left: 12px;
  right: 12px;
  bottom: calc(12px + env(safe-area-inset-bottom));
  z-index: 1000;
  display: flex;
  justify-content: center;
  pointer-events: none;
}

.mobile-bottom-nav {
  pointer-events: auto;
  display: flex;
  align-items: center;
  gap: 4px;
  max-width: 100%;
  padding: 5px;
  overflow-x: auto;
  scrollbar-width: none;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border);
  background: var(--surface);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  box-shadow: var(--shadow-lift);

  &::-webkit-scrollbar {
    display: none;
  }
}

.mobile-nav-item {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-height: 40px;
  padding: 6px 12px;
  border: none;
  border-radius: var(--radius-pill);
  background: transparent;
  color: var(--text-2);
  font-family: inherit;
  cursor: pointer;
  outline: none;
  -webkit-tap-highlight-color: transparent;
  transition:
    color 0.16s ease,
    background-color 0.16s ease;

  &:hover {
    color: var(--text);
  }
}

.mobile-nav-item--active {
  background: var(--pill-bg);
  color: var(--pill-txt);

  &:hover {
    color: var(--pill-txt);
  }
}

.mobile-nav-icon {
  font-size: 15px;
  flex-shrink: 0;
}

.mobile-nav-label {
  font-size: 12px;
  font-weight: 500;
  line-height: 1.2;
  white-space: nowrap;
}

@media (max-width: 480px) {
  .mobile-bottom-nav {
    width: 100%;
    max-width: 460px;
    gap: 2px;
    padding: 4px;
  }

  .mobile-nav-item {
    flex: 1 1 0;
    min-width: 0;
    flex-direction: column;
    gap: 2px;
    padding: 5px 4px;
  }

  .mobile-nav-label {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 10px;
  }
}
</style>
