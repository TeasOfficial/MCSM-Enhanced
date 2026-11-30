<script setup lang="ts">
import { requestOverviewRefresh } from "@/hooks/useOverviewInfo";
import { t } from "@/lang/i18n";
import { ReloadOutlined } from "@ant-design/icons-vue";
import { onUnmounted, ref } from "vue";

const refreshing = ref(false);
let refreshTimer: ReturnType<typeof setTimeout> | undefined;

const refresh = () => {
  if (refreshing.value) return;
  refreshing.value = true;
  requestOverviewRefresh();
  refreshTimer = setTimeout(() => {
    refreshing.value = false;
    refreshTimer = undefined;
  }, 450);
};

onUnmounted(() => {
  if (refreshTimer) clearTimeout(refreshTimer);
});
</script>

<template>
  <header class="overview-page-head">
    <div class="overview-page-head__copy">
      <h1>{{ t("TXT_CODE_84fbe277") }}</h1>
      <div class="overview-page-head__meta">
        <span>{{ t("TXT_CODE_2498e4ed") }}</span>
        <i />
        <span>{{ t("TXT_CODE_OVERVIEW_AUTO_REFRESH") }}</span>
      </div>
    </div>
    <a-button class="overview-page-head__refresh" :loading="refreshing" @click="refresh">
      <ReloadOutlined v-if="!refreshing" />
      {{ t("TXT_CODE_REFRESH") }}
    </a-button>
  </header>
</template>

<style lang="scss" scoped>
.overview-page-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
  padding: 14px 0 24px;

  &__copy {
    min-width: 0;
  }

  h1 {
    margin: 0;
    color: var(--text);
    font-size: 35px;
    font-weight: 550;
    letter-spacing: -0.04em;
    line-height: 1.1;
  }

  &__meta {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 8px;
    color: var(--text-2);
    font-family: var(--font-mono);
    font-size: 12px;
    line-height: 1.45;

    i {
      width: 4px;
      height: 4px;
      border-radius: 50%;
      background: var(--ok);
    }
  }

  &__refresh {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 36px;
    margin-left: auto;
    padding: 0 16px;
    border-radius: var(--radius-pill);
    background: var(--surface);
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    border: 1px solid var(--border);
    box-shadow: var(--shadow-card);
    color: var(--text-2);
    font-size: 12.5px;
    font-weight: 550;
  }
}

@media (max-width: 768px) {
  .overview-page-head {
    align-items: center;
    padding-bottom: 18px;

    h1 {
      font-size: 28px;
    }

    &__meta {
      flex-wrap: wrap;
      gap: 5px 7px;
      font-size: 11.5px;
    }

    &__refresh {
      flex: 0 0 auto;
    }
  }
}
</style>
