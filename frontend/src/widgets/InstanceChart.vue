<script setup lang="ts">
import { useOverviewInfo } from "@/hooks/useOverviewInfo";
import { t } from "@/lang/i18n";
import { getRandomId } from "@/tools/randId";
import type { LayoutCard } from "@/types";
import { watch } from "vue";
import { useOverviewChart } from "../hooks/useOverviewChart";

defineProps<{
  card: LayoutCard;
}>();

const domId = getRandomId();
const { state } = useOverviewInfo();
const chart = useOverviewChart(domId);

watch(
  [state, chart.instance],
  ([overview, chartInstance]) => {
    const source = overview?.chart.request;
    if (!chartInstance || !source?.length) return;
    const maxTime = source.length - 1;
    const points = source.map((item, index) => ({
      time: `${maxTime - index}s`,
      runningInstance: Number(item.runningInstance)
    }));
    const total = Number(overview?.totalInstance ?? 0);

    chart.setOption({
      xAxis: {
        data: points.map((item) => item.time)
      },
      yAxis: {
        max: total <= 1 ? 1 : total
      },
      series: [
        {
          data: points.map((item) => item.runningInstance)
        }
      ]
    });
  },
  { immediate: true }
);
</script>

<template>
  <CardPanel class="overview-chart-card" :padding="false" style="height: 100%">
    <template #body>
      <div class="overview-chart-card__body">
        <div class="overview-chart-card__head">
          <span>{{ card.title }}</span>
          <span class="overview-chart-card__live">
            <i />
            {{ t("TXT_CODE_OVERVIEW_LIVE") }}
          </span>
        </div>
        <div
          :id="domId"
          class="overview-chart-card__canvas"
          role="img"
          :aria-label="card.title"
        />
      </div>
    </template>
  </CardPanel>
</template>

<style lang="scss" scoped>
.overview-chart-card {
  height: 100%;
  border-radius: var(--radius-surface);
  box-shadow: var(--shadow-card);

  :deep(.card-panel-content) {
    flex: 1;
    min-height: 0;
  }

  &__body {
    display: flex;
    height: 100%;
    min-height: 0;
    flex-direction: column;
    padding: 14px 16px 9px;
  }

  &__head {
    display: flex;
    flex: 0 0 auto;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding-bottom: 8px;
    color: var(--text-color);
    font-size: 13px;
    font-weight: 650;
  }

  &__live {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    color: var(--text-muted);
    font-size: 10.5px;
    font-weight: 550;

    i {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: var(--ok-color);
      box-shadow: 0 0 0 3px color-mix(in srgb, var(--ok-color) 12%, transparent);
    }
  }

  &__canvas {
    flex: 1;
    width: 100%;
    min-height: 120px;
  }
}
</style>
