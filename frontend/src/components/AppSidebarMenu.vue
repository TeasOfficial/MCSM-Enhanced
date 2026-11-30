<script setup lang="ts">
import {
  useHeaderMenus,
  type SidebarAppDropdownEntry,
  type SidebarEntry
} from "@/hooks/useHeaderMenus";
import { t } from "@/lang/i18n";
import { useAppConfigStore } from "@/stores/useAppConfigStore";
import { useAppStateStore } from "@/stores/useAppStateStore";
import {
  MenuOutlined
} from "@ant-design/icons-vue";
import type { Key } from "ant-design-vue/es/table/interface";
import { computed } from "vue";
import { useRoute } from "vue-router";

const route = useRoute();
const { sidebarItems, handleToPage } = useHeaderMenus();
const { logoImage } = useAppConfigStore();
const { state: appState, isAdmin } = useAppStateStore();

/** A divider takes the label of the group that follows it. */
const dividerLabel = (index: number): string => {
  const next = sidebarItems.value[index + 1];
  if (!next) return "";
  return next.type === "route"
    ? t("TXT_CODE_sidebar.manage")
    : t("TXT_CODE_sidebar.preferences");
};

const userName = computed(() => appState.userInfo?.userName ?? "");
const userInitials = computed(() => {
  const name = userName.value.trim();
  if (!name) return "?";
  return name.slice(0, 2).toUpperCase();
});
const userRole = computed(() =>
  isAdmin.value ? t("TXT_CODE_cd978243") : t("TXT_CODE_eb880db2")
);

/** Whether route menu item is active (current path equals or is child of this path) */
const isRouteActive = (path: string): boolean => {
  if (route.path === path) return true;
  if (path === "/") return false;
  return route.path.startsWith(path + "/");
};

const getItemKey = (entry: SidebarEntry, index: number): string => {
  if (entry.type === "divider") return "sidebar-divider";
  if (entry.type === "route") return entry.path;
  return `app-${index}-${entry.title}`;
};

const onAppDropdownClick = (item: SidebarAppDropdownEntry, info: { key: Key }) => {
  item.click(String(info.key));
};
</script>

<template>
  <aside class="left-sidebar">
    <a href="." class="logo">
      <img :src="logoImage" />
    </a>
    <nav class="sidebar-menu">
      <div class="sidebar-section">{{ t("TXT_CODE_sidebar.workspace") }}</div>
      <template v-for="(entry, index) in sidebarItems" :key="getItemKey(entry, index)">
        <!-- Group divider -->
        <div v-if="entry.type === 'divider'" class="sidebar-section sidebar-section-group">
          {{ dividerLabel(index) }}
        </div>

        <!-- Route link -->
        <a
          v-else-if="entry.type === 'route'"
          class="sidebar-item"
          :class="[entry.customClass, { 'sidebar-item-active': isRouteActive(entry.path) }]"
          @click.prevent="entry.onclick ? entry.onclick() : handleToPage(entry.path)"
        >
          <component :is="entry.icon ?? MenuOutlined" class="sidebar-item-icon" />
          <span class="sidebar-item-text">{{ entry.name }}</span>
        </a>

        <!-- App menu (dropdown) -->
        <a-dropdown v-else-if="entry.type === 'app-dropdown'" trigger="click" placement="topRight">
          <a class="sidebar-item" @click.prevent>
            <component :is="entry.icon" v-if="entry.icon" class="sidebar-item-icon" />
            <span class="sidebar-item-text">{{ entry.title }}</span>
          </a>
          <template #overlay>
            <a-menu @click="(info) => onAppDropdownClick(entry, info)">
              <a-menu-item v-for="m in entry.menus" :key="String(m.value)">
                {{ m.title }}
              </a-menu-item>
            </a-menu>
          </template>
        </a-dropdown>

        <!-- App menu (single click) -->
        <a
          v-else-if="entry.type === 'app'"
          class="sidebar-item"
          :class="entry.customClass"
          @click.prevent="entry.click()"
        >
          <component :is="entry.icon" v-if="entry.icon" class="sidebar-item-icon" />
          <span class="sidebar-item-text">{{ entry.title }}</span>
        </a>
      </template>
    </nav>

    <div v-if="userName" class="sidebar-user">
      <span class="sidebar-user-avatar">{{ userInitials }}</span>
      <span class="sidebar-user-meta">
        <span class="sidebar-user-name">{{ userName }}</span>
        <span class="sidebar-user-role">{{ userRole }}</span>
      </span>
    </div>
  </aside>
</template>

<style lang="scss" scoped>
.logo {
  display: block;
  text-align: center;
  padding: 8px 4px 22px;
  img {
    height: 18px;
  }
}

.left-sidebar {
  display: flex;
  flex-direction: column;
  flex: 0 0 224px;
  text-align: left;
  border-right: 1px solid var(--sidebar-border);
  background-color: var(--sidebar-bg);
  background-image: none;
  padding: 14px 12px;
}

.sidebar-menu {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  padding: 4px;
  color: var(--sidebar-text);
  flex: 1;
  gap: 4px;
  width: 100%;
  overflow-y: auto;
}

.sidebar-item {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 40px;
  padding: 8px 12px;
  color: inherit;
  text-decoration: none;
  cursor: pointer;
  border-radius: var(--radius-control);
  transition:
    color 0.2s ease,
    background-color 0.2s ease;
  width: 100%;

  &:hover {
    background-color: var(--sidebar-hover);
    color: var(--sidebar-text-strong);
  }

  &.sidebar-item-active {
    background-color: var(--sidebar-active);
    color: var(--sidebar-active-text);
    font-weight: 600;

    &::before {
      content: "";
      position: absolute;
      left: -12px;
      top: 8px;
      bottom: 8px;
      width: 2px;
      border-radius: 0 2px 2px 0;
      background: var(--accent-color);
    }
  }

  .sidebar-item-icon {
    font-size: 17px;
    flex-shrink: 0;
  }

  .sidebar-item-text {
    font-size: 14px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
}

.sidebar-divider-line {
  width: calc(100% - 16px);
  height: 1px;
  margin: 10px 8px;
  flex-shrink: 0;
  background-color: var(--sidebar-border);
}

.sidebar-section {
  margin: 2px 0 6px;
  padding: 0 12px;
  font-size: 10.5px;
  font-weight: 650;
  letter-spacing: 0.7px;
  text-transform: uppercase;
  color: var(--sidebar-text-muted);
  flex-shrink: 0;
}

.sidebar-user {
  display: flex;
  align-items: center;
  gap: 9px;
  margin-top: 10px;
  padding: 8px 10px;
  border-top: 1px solid var(--sidebar-border);
}

.sidebar-user-avatar {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  flex: 0 0 auto;
  border-radius: 50%;
  background: var(--accent-soft);
  color: var(--accent-color);
  font-size: 10.5px;
  font-weight: 700;
}

.sidebar-user-meta {
  display: flex;
  min-width: 0;
  flex-direction: column;
  line-height: 1.25;
}

.sidebar-user-name {
  overflow: hidden;
  color: var(--sidebar-text-strong);
  font-size: 12.5px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sidebar-user-role {
  color: var(--sidebar-text-muted);
  font-size: 10.5px;
}

/* Same semantic highlight as AppHeader, using sidebar tokens */
:deep(.nav-button-warning:hover),
:deep(.nav-button-success:hover),
:deep(.nav-button-danger:hover) {
  background-color: var(--sidebar-hover) !important;
}
</style>
