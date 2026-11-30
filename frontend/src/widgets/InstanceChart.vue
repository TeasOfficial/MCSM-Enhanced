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
    display: flex;
    flex-direction: column;
    flex: 1;
    min-height: 0;
  }

  &__body {
    display: flex;
    flex: 1;
    height: 100%;
    min-height: 0;
    flex-direction: column;
    padding: 18px 20px 14px;
  }

  &__head {
    display: flex;
    flex: 0 0 auto;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding-bottom: 10px;
    color: var(--text);
    font-size: 14px;
    font-weight: 600;
    letter-spacing: -0.01em;
  }

  &__live {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 3px 10px;
    border-radius: var(--radius-pill);
    background: var(--surface-soft);
    color: var(--text-2);
    font-family: var(--font-mono);
    font-size: 11px;
    font-weight: 500;

    i {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: var(--ok);
    }
  }

  &__canvas {
    flex: 1;
    width: 100%;
    height: 180px;
    min-height: 180px;
  }
}
</style>
