<script setup lang="ts">
import { t } from "@/lang/i18n";
import { useAppConfigStore } from "@/stores/useAppConfigStore";
import type { LayoutCard } from "@/types";
import LoginCard from "@/widgets/LoginCard.vue";
import { computed } from "vue";
import { useScreen } from "../hooks/useScreen";
import LayoutContainer from "./LayoutContainer.vue";

defineProps<{
  card: LayoutCard;
}>();

const { isPhone } = useScreen();
const { loginLayout, isDarkTheme, toggleLightDark, logoImage, hasCustomLogo } =
  useAppConfigStore();

const themePillLabel = computed(() =>
  isDarkTheme.value ? `☾ ${t("TXT_CODE_ag.darkShort")}` : `☀ ${t("TXT_CODE_ag.lightShort")}`
);

const skeletonConfigs = [
  { span: 6, rows: 4 },
  { span: 6, rows: 4 },
  { span: 6, rows: 4 },
  { span: 6, rows: 4 },
  { span: 24, rows: 9 },
  { span: 8, rows: 6 },
  { span: 16, rows: 6 }
];
</script>

<template>
  <div v-if="loginLayout === 'page'" class="ag-login-page">
    <header class="ag-login-header">
      <div class="ag-login-brand">
        <span class="ag-login-logo">
          <img v-if="hasCustomLogo" :src="logoImage" alt="MCSManager" class="ag-custom-logo" />
          <svg v-else width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M4.5 19.5L11.2 4.8C11.55 4.05 12.45 4.05 12.8 4.8L19.5 19.5"
              stroke="url(#agLoginGrad)"
              stroke-width="2.6"
              stroke-linecap="round"
            />
            <path
              d="M8.5 14.5C10.5 13 13.5 13 15.5 14.5"
              stroke="url(#agLoginGrad)"
              stroke-width="2.4"
              stroke-linecap="round"
            />
            <defs>
              <linearGradient
                id="agLoginGrad"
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
        <span>MCSManager</span>
      </div>

      <div class="ag-login-header-right">
        <span class="ag-login-status-pill">
          <span class="ag-login-dot" />
          {{ t("TXT_CODE_LOGIN_FULL_HEADER_STATUS") }}
        </span>
        <button type="button" class="ag-login-theme-pill" @click="toggleLightDark">
          {{ themePillLabel }}
        </button>
      </div>
    </header>

    <div class="ag-login-stage">
      <div class="ag-login-copy">
        <h1>{{ t("TXT_CODE_LOGIN_FULL_HEADLINE") }}</h1>
        <p>{{ t("TXT_CODE_LOGIN_FULL_DESCRIPTION") }}</p>
      </div>
      <div class="ag-login-card-wrap">
        <LoginCard :card="card" />
      </div>
    </div>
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
        <LayoutContainer />
      </div>
    </div>
  </div>

  <div v-else class="ag-login-mobile-fallback">
    <LoginCard :card="card" />
  </div>
</template>

<style lang="scss" scoped>
.ag-login-page {
  position: relative;
  z-index: 10;
  min-height: 100svh;
  display: flex;
  flex-direction: column;
  animation: login-page-in 0.28s ease-out both;
}

.ag-login-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  width: 100%;
  max-width: var(--app-max-width);
  margin: 0 auto;
  padding: 18px 32px;
}

.ag-login-brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  color: var(--text);
  font-size: 16px;
  font-weight: 600;
  letter-spacing: -0.02em;
}

.ag-login-logo {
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

.ag-login-header-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.ag-login-status-pill {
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
  font-family: var(--font-mono);
  font-size: 11.5px;
}

.ag-login-dot {
  width: 7px;
  height: 7px;
  border-radius: 999px;
  background: var(--ok);
}

.ag-login-theme-pill {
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
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    color 0.15s ease;

  &:hover {
    border-color: var(--border-hover);
    color: var(--text);
  }
}

.ag-login-stage {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 24px;
  padding: 20px 20px 56px;
}

.ag-login-copy {
  text-align: center;
  max-width: 600px;

  h1 {
    margin: 0 0 10px;
    color: var(--text);
    font-size: 32px;
    font-weight: 550;
    letter-spacing: -0.04em;
    line-height: 1.15;
    text-wrap: balance;
  }

  p {
    margin: 0;
    color: var(--text-2);
    font-size: 14px;
    line-height: 1.65;
  }
}

.ag-login-card-wrap {
  width: min(100%, 440px);
  animation: login-card-in 0.34s var(--motion-ease) 0.04s both;
}

.ag-login-page :deep(.login-panel) {
  border-radius: var(--radius-panel);
  box-shadow: var(--shadow-lift);
}

.ag-login-mobile-fallback {
  padding: 24px 16px;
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
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@media (max-width: 640px) {
  .ag-login-header {
    padding: 14px 16px;
  }

  .ag-login-status-pill {
    display: none;
  }

  .ag-login-copy h1 {
    font-size: 26px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ag-login-page,
  .ag-login-card-wrap {
    animation: none;
  }
}
</style>

<style lang="scss">
.login-page-container {
  position: fixed;
  inset: 0;
  background-color: var(--login-overlay-bg);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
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
      inset: 0;
      display: flex;
      justify-content: center;
      align-items: center;
      text-align: left !important;
    }
  }
}
</style>
