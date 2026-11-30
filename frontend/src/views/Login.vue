<script setup lang="ts">
import type { LayoutCard } from "@/types";
import { useAppConfigStore } from "@/stores/useAppConfigStore";
import { t } from "@/lang/i18n";
import LoginCard from "@/widgets/LoginCard.vue";
import { useScreen } from "../hooks/useScreen";
import LayoutContainer from "./LayoutContainer.vue";

defineProps<{
  card: LayoutCard;
}>();

const { isPhone } = useScreen();
const { loginLayout, sidebarPosition } = useAppConfigStore();

const skeletonConfigs = [
  { span: 6, rows: 4 },
  { span: 6, rows: 4 },
  { span: 6, rows: 4 },
  { span: 6, rows: 4 },
  { span: 24, rows: 9 },
  { span: 8, rows: 6 },
  { span: 16, rows: 6 },
  { span: 8, rows: 6 },
  { span: 16, rows: 6 }
];
</script>

<template>
  <div
    v-if="loginLayout === 'page'"
    class="login-full-page"
    :class="{ 'is-top-layout': sidebarPosition === 'right' }"
  >
    <aside class="login-full-sidebar">
      <div class="login-full-brand">
        <span class="login-full-brand-mark"></span>
        <span>MCSMANAGER</span>
      </div>
      <div class="login-full-copy">
        <h1>{{ t("TXT_CODE_LOGIN_FULL_HEADLINE") }}</h1>
        <p>{{ t("TXT_CODE_LOGIN_FULL_DESCRIPTION") }}</p>
        <ul>
          <li>{{ t("TXT_CODE_LOGIN_FULL_POINT_INSTANCES") }}</li>
          <li>{{ t("TXT_CODE_LOGIN_FULL_POINT_FILES") }}</li>
        </ul>
      </div>
      <div class="login-full-status">
        <span></span>
        {{ t("TXT_CODE_LOGIN_FULL_STATUS") }}
      </div>
    </aside>
    <main class="login-full-main">
      <header class="login-full-header">
        <span class="login-mobile-brand">
          <span class="login-full-brand-mark"></span>
          <span>MCSMANAGER</span>
        </span>
        <span>{{ card?.title || "MCSManager Panel" }}</span>
        <span class="login-full-header-status">
          {{ t("TXT_CODE_LOGIN_FULL_HEADER_STATUS") }}
        </span>
      </header>
      <div class="login-full-content">
        <div class="login-full-card">
          <LoginCard :card="card"></LoginCard>
        </div>
      </div>
    </main>
  </div>
  <div v-else-if="!isPhone">
    <div class="main-layout-container">
      <a-row :gutter="[24, 24]">
        <a-col v-for="(config, index) in skeletonConfigs" :key="index" :span="config.span">
          <CardPanel>
            <template #body>
              <a-skeleton :paragraph="{ rows: config.rows }" />
            </template>
          </CardPanel>
        </a-col>
      </a-row>
    </div>
    <div class="login-page-container">
      <div class="login-page-body">
        <LayoutContainer></LayoutContainer>
      </div>
    </div>
  </div>
  <div v-else>
    <LoginCard></LoginCard>
  </div>
</template>

<style lang="scss" scoped>
.login-full-page {
  position: fixed;
  inset: 0;
  z-index: 30;
  display: grid;
  grid-template-columns: 232px minmax(0, 1fr);
  overflow: auto;
  background: var(--background-color);
  animation: login-page-in 0.3s ease-out both;
}

.login-full-sidebar {
  position: relative;
  display: flex;
  flex-direction: column;
  min-height: 100svh;
  padding: 18px 14px;
  background: var(--sidebar-bg);
  color: var(--sidebar-text);
}

.login-full-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 4px 8px;
  color: var(--sidebar-text-strong);
  font-family: ui-monospace, "Cascadia Code", "Source Code Pro", Menlo, monospace;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 1.4px;
}

.login-full-brand-mark {
  width: 22px;
  height: 22px;
  flex: 0 0 auto;
  border: 2px solid currentColor;
  border-radius: var(--radius-chip);
  background:
    linear-gradient(var(--accent-color), var(--accent-color)) 4px 4px / 5px 5px no-repeat,
    linear-gradient(var(--accent-color), var(--accent-color)) 13px 4px / 5px 5px no-repeat,
    linear-gradient(var(--accent-color), var(--accent-color)) 4px 13px / 14px 5px no-repeat;
}

.login-full-copy {
  margin-top: 14vh;
  padding: 0 10px;

  h1 {
    margin: 0 0 14px;
    color: var(--sidebar-text-strong);
    font-size: 24px;
    line-height: 1.35;
  }

  p {
    margin: 0 0 22px;
    color: var(--sidebar-text-muted);
    font-size: 13px;
    line-height: 1.7;
  }

  ul {
    display: grid;
    gap: 12px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    position: relative;
    padding-left: 18px;
    color: var(--sidebar-text);
    font-size: 13px;

    &::before {
      position: absolute;
      top: 7px;
      left: 0;
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: var(--accent-color);
      content: "";
    }
  }
}

.login-full-status {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: auto;
  padding: 12px 10px;
  border-top: 1px solid var(--sidebar-border);
  color: var(--sidebar-text-muted);
  font-size: 12px;

  span {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--color-success);
  }
}

.login-full-main {
  display: flex;
  min-width: 0;
  min-height: 100svh;
  flex-direction: column;
}

.login-full-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex: 0 0 60px;
  padding: 0 24px;
  border-bottom: 1px solid var(--border-color);
  background: var(--surface-color);
  color: var(--text-secondary);
  font-size: 13px;
}

.login-full-header-status {
  padding: 7px 10px;
  border: 1px solid var(--border-color);
  border-radius: 999px;
  background: var(--surface-muted);
  color: var(--text-secondary);
  font-size: 12px;
}

.login-mobile-brand {
  display: none;
  align-items: center;
  gap: 8px;
  color: var(--text-color);
  font-family: ui-monospace, "Cascadia Code", "Source Code Pro", Menlo, monospace;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 1px;
}

.login-full-content {
  display: grid;
  place-items: center;
  flex: 1;
  padding: 32px 20px;
}

.login-full-card {
  width: min(100%, 460px);
  animation: login-card-in 0.38s ease-out 0.06s both;
}

.login-full-page :deep(.login-panel) {
  border-radius: var(--radius-surface);
  min-height: 348px;
}

.login-full-page.is-top-layout {
  grid-template-columns: 1fr;
}

.login-full-page.is-top-layout .login-full-sidebar {
  display: none;
}

.login-full-page.is-top-layout .login-mobile-brand {
  display: flex;
}

.login-full-page.is-top-layout .login-full-header > span:nth-child(2) {
  display: none;
}

@keyframes login-page-in {
  from {
    opacity: 0;
  }

  to {
    opacity: 1;
  }
}

@keyframes login-card-in {
  from {
    opacity: 0;
    transform: translateY(8px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@media (max-width: 980px) {
  .login-full-page {
    grid-template-columns: 1fr;
  }

  .login-full-sidebar {
    display: none;
  }

  .login-mobile-brand {
    display: flex;
  }

  .login-full-header > span:nth-child(2) {
    display: none;
  }
}

@media (max-width: 576px) {
  .login-full-header {
    padding: 0 14px;
  }

  .login-full-header-status {
    display: none;
  }

  .login-full-content {
    place-items: start center;
    padding: 32px 14px 24px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .login-full-page,
  .login-full-card {
    animation: none;
  }
}
</style>

<style lang="scss">
@keyframes scaleAnimation {
  0% {
    transform: scale(1);
  }
  20% {
    transform: scale(0.9);
    opacity: 1;
  }
  100% {
    transform: scale(1.6);
    opacity: 0;
  }
}

.login-page-container {
  position: fixed;
  left: 0px;
  right: 0px;
  bottom: 0px;
  top: 0px;

  background-color: var(--login-overlay-bg);
  backdrop-filter: none;
  transition: background-color 0.2s ease;
  overflow-y: auto;
  overflow-x: hidden;

  .login-page-body {
    padding: 12px;
    padding-top: 84px;
    max-width: 1260px !important;
    margin: 0 auto;
    height: 100%;
    position: relative;
    .main-flex-center {
      margin-top: 0 !important;
      position: absolute;
      left: 0px;
      right: 0px;
      bottom: 0px;
      top: 0px;
      display: flex;
      justify-content: center;
      align-items: center;
      text-align: left !important;
    }
  }
}
</style>
