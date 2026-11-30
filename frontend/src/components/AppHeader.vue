<script setup lang="ts">
import AgPopover from "@/components/AgPopover.vue";
import { router } from "@/config/router";
import { useHeaderMenus } from "@/hooks/useHeaderMenus";
import { useScreen } from "@/hooks/useScreen";
import { t } from "@/lang/i18n";
import { logoutUser } from "@/services/apis/index";
import { useAppConfigStore } from "@/stores/useAppConfigStore";
import { useAppStateStore } from "@/stores/useAppStateStore";
import { useAppToolsStore } from "@/stores/useAppToolsStore";
import { useLayoutContainerStore } from "@/stores/useLayoutContainerStore";
import { AppTheme } from "@/types/const";
import { message, Modal, notification } from "ant-design-vue";
import { computed } from "vue";
import { useRoute } from "vue-router";

const route = useRoute();
const { containerState, changeDesignMode } = useLayoutContainerStore();
const {
  logoImage,
  hasCustomLogo,
  currentTheme,
  isDarkTheme,
  toggleLightDark,
  setTheme,
  particlesEnabled,
  toggleParticles
} = useAppConfigStore();
const { isAdmin, isLogged, state: appState } = useAppStateStore();
const { state: appTools } = useAppToolsStore();
const { execute: executeLogout } = logoutUser();
const { menus, appMenus, handleToPage } = useHeaderMenus();
const { isPhone } = useScreen();

/** Whether route menu item is active (current path equals or is child of this path) */
const isRouteActive = (path: string): boolean => {
  if (route.path === path) return true;
  if (path === "/") return false;
  return route.path.startsWith(path + "/");
};

const userName = computed(() => appState.userInfo?.userName ?? "");
const userInitials = computed(() => (userName.value.trim().slice(0, 2) || "U").toUpperCase());
const userRole = computed(() => (isAdmin.value ? t("TXT_CODE_cd978243") : t("TXT_CODE_eb880db2")));
const themePillLabel = computed(() =>
  isDarkTheme.value ? `☾ ${t("TXT_CODE_ag.darkShort")}` : `☀ ${t("TXT_CODE_ag.lightShort")}`
);

const designModeActions = computed(() =>
  appMenus.value.filter((item) => item.conditions && containerState.isDesignMode)
);

const handleCreateApp = () => {
  const daemonId = route.query.daemonId as string | undefined;
  router.push({
    path: "/market",
    query: daemonId ? { daemonId } : undefined
  });
};

const openProfile = (close: () => void) => {
  close();
  appTools.showUserInfoDialog = true;
};

const enableAutoTheme = (close: () => void) => {
  setTheme(AppTheme.AUTO);
  close();
};

const handleToggleParticles = () => {
  toggleParticles();
};

const enterDesignMode = (close: () => void) => {
  close();
  Modal.confirm({
    title: t("TXT_CODE_29e85f34"),
    content: t("TXT_CODE_f18f65db"),
    async onOk() {
      changeDesignMode(true);
      notification.warning({
        type: "warning",
        message: t("TXT_CODE_7b1adf35"),
        description: t("TXT_CODE_6b6f1d3")
      });
    }
  });
};

const handleLogout = (close: () => void) => {
  close();
  Modal.confirm({
    title: t("TXT_CODE_9654b91c"),
    async onOk() {
      await executeLogout();
      message.success(t("TXT_CODE_11673d8c"));
      setTimeout(() => (window.location.href = "/"), 400);
    }
  });
};
</script>

<template>
  <header class="ag-header" :class="{ 'is-phone': isPhone }">
    <div class="ag-header-inner">
      <a class="ag-brand" href="." @click.prevent="handleToPage(isAdmin ? '/instances' : '/customer')">
        <span class="ag-logo">
          <img v-if="hasCustomLogo" :src="logoImage" alt="MCSManager" class="ag-custom-logo" />
          <svg v-else width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M4.5 19.5L11.2 4.8C11.55 4.05 12.45 4.05 12.8 4.8L19.5 19.5"
              stroke="url(#agBrandGrad)"
              stroke-width="2.6"
              stroke-linecap="round"
            />
            <path
              d="M8.5 14.5C10.5 13 13.5 13 15.5 14.5"
              stroke="url(#agBrandGrad)"
              stroke-width="2.4"
              stroke-linecap="round"
            />
            <defs>
              <linearGradient
                id="agBrandGrad"
                x1="4"
                y1="4"
                x2="20"
                y2="20"
                gradientUnits="userSpaceOnUse"
              >
                <stop stop-color="#4285F4" />
                <stop offset="0.5" stop-color="#34A853" />
                <stop offset="1" stop-color="#FBBC05" />
              </linearGradient>
            </defs>
          </svg>
        </span>
        <span class="ag-brand-name">MCSManager</span>
      </a>

      <nav v-if="!isPhone && menus.length > 0" class="ag-nav" aria-label="Main navigation">
        <button
          v-for="item in menus"
          :key="item.path"
          type="button"
          class="ag-nav-btn"
          :class="[item.customClass, { active: isRouteActive(item.path) }]"
          @click="item.meta.onclick ? (item.meta.onclick as () => void)() : handleToPage(item.path)"
        >
          {{ item.name }}
        </button>
      </nav>

      <div class="ag-right">
        <template v-if="containerState.isDesignMode">
          <button
            v-for="(item, index) in designModeActions"
            :key="index"
            type="button"
            class="ag-ghost-pill"
            :class="item.customClass"
            :title="item.title"
            @click="(item.click as () => void)()"
          >
            <component :is="item.icon" v-if="item.icon" />
            <span v-if="!isPhone">{{ item.title }}</span>
          </button>
        </template>

        <template v-else>
          <button
            type="button"
            class="ag-ghost-pill"
            :aria-label="t('TXT_CODE_5d88a9b')"
            @click="toggleLightDark"
          >
            {{ themePillLabel }}
          </button>

          <AgPopover v-if="isLogged" align="right" min-width="232px">
            <template #trigger="{ open }">
              <button
                type="button"
                class="ag-ghost-pill ag-account-pill"
                :class="{ 'is-open': open }"
              >
                <span class="ag-avatar-dot">{{ userInitials }}</span>
                <span v-if="!isPhone && userName" class="ag-account-name">{{ userName }}</span>
              </button>
            </template>
            <template #default="{ close }">
              <div class="ag-pop-user-head">
                <span class="ag-avatar-lg">{{ userInitials }}</span>
                <div class="ag-pop-user-meta">
                  <div class="ag-pop-user-name">{{ userName }}</div>
                  <div class="ag-pop-user-role">{{ userRole }}</div>
                </div>
              </div>

              <div class="ag-pop-sep" />

              <button type="button" class="ag-pop-item" @click="openProfile(close)">
                <span>{{ t("TXT_CODE_8c3164c9") }}</span>
              </button>

              <button type="button" class="ag-pop-item" @click="enableAutoTheme(close)">
                <span>{{ t("TXT_CODE_dc8de4ff") }}</span>
                <span v-if="currentTheme === AppTheme.AUTO" class="ag-pop-check">✓</span>
              </button>

              <button type="button" class="ag-pop-item" @click="handleToggleParticles">
                <span>{{ t("TXT_CODE_ag.particles") }}</span>
                <span class="ag-mini-switch" :class="{ on: particlesEnabled }">
                  <i />
                </span>
              </button>

              <button
                v-if="isAdmin && !isPhone"
                type="button"
                class="ag-pop-item"
                @click="enterDesignMode(close)"
              >
                <span>{{ t("TXT_CODE_ebd2a6a1") }}</span>
              </button>

              <div class="ag-pop-sep" />

              <button type="button" class="ag-pop-item danger" @click="handleLogout(close)">
                <span>{{ t("TXT_CODE_2c69ab15") }}</span>
              </button>
            </template>
          </AgPopover>

          <button
            v-if="isAdmin"
            type="button"
            class="ag-cta-pill"
            :aria-label="t('TXT_CODE_53408064')"
            @click="handleCreateApp"
          >
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M8 3.2V12.8M3.2 8H12.8"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
              />
            </svg>
            <span v-if="!isPhone">{{ t("TXT_CODE_53408064") }}</span>
          </button>
        </template>
      </div>
    </div>
  </header>
</template>

<style lang="scss" scoped>
.ag-header {
  position: sticky;
  top: 0;
  z-index: 30;
  flex-shrink: 0;
  width: 100%;
  padding: 14px 32px;
  background: transparent;
  pointer-events: none;

  &::before {
    content: "";
    position: absolute;
    inset: 0 0 -18px 0;
    z-index: -1;
    pointer-events: none;
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    mask-image: linear-gradient(to bottom, #000 50%, transparent 100%);
    -webkit-mask-image: linear-gradient(to bottom, #000 50%, transparent 100%);
  }

  &.is-phone {
    padding: 12px 16px;
  }
}

.ag-header-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  width: 100%;
  max-width: var(--app-max-width);
  margin: 0 auto;

  > * {
    pointer-events: auto;
  }
}

.ag-brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
  color: var(--text);
  font-size: 15.5px;
  font-weight: 600;
  letter-spacing: -0.02em;
  text-decoration: none;

  &:hover {
    color: var(--text);
  }
}

.ag-logo {
  width: 26px;
  height: 26px;
  display: grid;
  place-items: center;
}

.ag-custom-logo {
  height: 22px;
  width: auto;
  object-fit: contain;
}

.ag-nav {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px;
  border-radius: var(--radius-pill);
  background: var(--surface);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid var(--border);
  box-shadow: var(--shadow-card);
  max-width: 100%;
  overflow-x: auto;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }
}

.ag-nav-btn {
  padding: 6px 15px;
  border: none;
  border-radius: var(--radius-pill);
  background: transparent;
  color: var(--text-2);
  font-family: inherit;
  font-size: 13px;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
  transition:
    background-color 0.16s ease,
    color 0.16s ease;

  &:hover {
    color: var(--text);
  }

  &.active {
    background: var(--pill-bg);
    color: var(--pill-txt);
    font-weight: 600;
  }
}

.ag-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.ag-ghost-pill {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 7px 14px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border);
  background: var(--surface);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  color: var(--text-2);
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    color 0.15s ease,
    background-color 0.15s ease;

  &:hover,
  &.is-open {
    border-color: var(--border-hover);
    color: var(--text);
  }
}

.ag-account-pill {
  padding: 5px 12px 5px 6px;
}

.ag-avatar-dot {
  width: 22px;
  height: 22px;
  border-radius: 999px;
  display: grid;
  place-items: center;
  background: var(--surface-soft);
  color: var(--text);
  font-family: var(--font-mono);
  font-size: 10px;
  font-weight: 700;
}

.ag-account-name {
  max-width: 96px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ag-pop-user-head {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
}

.ag-avatar-lg {
  width: 32px;
  height: 32px;
  border-radius: 999px;
  display: grid;
  place-items: center;
  background: var(--pill-bg);
  color: var(--pill-txt);
  font-family: var(--font-mono);
  font-size: 11.5px;
  font-weight: 700;
  flex-shrink: 0;
}

.ag-pop-user-meta {
  min-width: 0;
}

.ag-pop-user-name {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ag-pop-user-role {
  font-size: 11.5px;
  color: var(--text-3);
}

.ag-pop-sep {
  height: 1px;
  margin: 5px 8px;
  background: var(--border);
}

.ag-pop-item {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 12px;
  border: none;
  border-radius: 12px;
  background: transparent;
  color: var(--text-2);
  font-family: inherit;
  font-size: 13px;
  font-weight: 500;
  text-align: left;
  cursor: pointer;
  transition:
    background-color 0.14s ease,
    color 0.14s ease;

  &:hover {
    background: var(--surface-soft);
    color: var(--text);
  }

  &.danger {
    color: var(--danger);

    &:hover {
      background: color-mix(in srgb, var(--danger) 10%, transparent);
      color: var(--danger);
    }
  }
}

.ag-pop-check {
  font-family: var(--font-mono);
  font-size: 12px;
  font-weight: 700;
  color: var(--text);
}

.ag-mini-switch {
  width: 30px;
  height: 17px;
  padding: 2px;
  border-radius: 999px;
  background: var(--border-hover);
  display: inline-flex;
  align-items: center;
  transition: background-color 0.16s ease;

  i {
    width: 13px;
    height: 13px;
    border-radius: 999px;
    background: var(--surface-solid);
    transition: transform 0.16s var(--motion-ease);
  }

  &.on {
    background: var(--pill-bg);

    i {
      background: var(--pill-txt);
      transform: translateX(13px);
    }
  }
}

.ag-cta-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 18px;
  border: none;
  border-radius: var(--radius-pill);
  background: var(--pill-bg);
  color: var(--pill-txt);
  font-family: inherit;
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  transition:
    transform 0.16s var(--motion-ease),
    opacity 0.16s ease;

  &:hover {
    transform: translateY(-1px);
    opacity: 0.9;
  }
}

@media (max-width: 1120px) {
  .ag-nav-btn {
    padding: 6px 11px;
    font-size: 12.5px;
  }

  .ag-account-name {
    display: none;
  }

  .ag-account-pill {
    padding: 5px;
  }
}

@media (max-width: 992px) {
  .ag-cta-pill {
    padding: 8px 12px;
  }

  .ag-ghost-pill {
    padding: 6px 11px;
  }

  .ag-account-pill {
    padding: 5px;
  }
}
</style>
