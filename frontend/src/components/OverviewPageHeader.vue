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
  align-items: flex-start;
  gap: 20px;
  padding: 6px 0 18px;

  &__copy {
    min-width: 0;
  }

  h1 {
    margin: 0;
    color: var(--text-color);
    font-size: 27px;
    font-weight: 690;
    letter-spacing: -0.5px;
    line-height: 1.2;
  }

  &__meta {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 7px;
    color: var(--text-muted);
    font-size: 12.5px;
    line-height: 1.45;

    i {
      width: 3px;
      height: 3px;
      border-radius: 50%;
      background: var(--border-strong);
    }
  }

  &__refresh {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 36px;
    margin-left: auto;
    padding: 0 13px;
    border-radius: var(--radius-control);
    box-shadow: var(--shadow-card);
    color: var(--text-secondary);
    font-size: 12.5px;
    font-weight: 550;
  }
}

@media (max-width: 768px) {
  .overview-page-head {
    align-items: center;
    padding-bottom: 14px;

    h1 {
      font-size: 23px;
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
