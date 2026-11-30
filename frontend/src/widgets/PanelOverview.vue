<script setup lang="ts">
import DataStatistic from "@/components/DataStatistic.vue";
import { useOverviewInfo } from "@/hooks/useOverviewInfo";
import { t } from "@/lang/i18n";
import { arrayFilter } from "@/tools/array";
import type { LayoutCard } from "@/types";
import {
  ApiOutlined,
  AppstoreOutlined,
  ClockCircleOutlined,
  CloudServerOutlined,
  CodeOutlined,
  DesktopOutlined,
  GlobalOutlined,
  LaptopOutlined,
  LockOutlined,
  SafetyCertificateOutlined,
  UserOutlined
} from "@ant-design/icons-vue";
import type { Component } from "vue";
import { computed } from "vue";

interface OverviewTextItem {
  type: "text";
  title: string;
  value: string;
  icon?: Component;
  condition?: () => boolean;
}

interface OverviewMemoryItem {
  type: "memory";
  title: string;
  used: number;
  total: number;
  condition?: () => boolean;
}

interface OverviewCpuItem {
  type: "cpu";
  title: string;
  percent: number;
  condition?: () => boolean;
}

interface OverviewLoadAvgItem {
  type: "loadavg";
  title: string;
  values: [number, number, number];
  condition?: () => boolean;
}

type OverviewItem = OverviewTextItem | OverviewMemoryItem | OverviewCpuItem | OverviewLoadAvgItem;

defineProps<{
  card: LayoutCard;
}>();

const { state } = useOverviewInfo();

const overviewList = computed(() => {
  if (!state.value) {
    return [
      {
        type: "text" as const,
        title: t("TXT_CODE_b197be11"),
        value: ""
      }
    ];
  }

  const { system, version, record, specifiedDaemonVersion, process } = state.value;
  const free = Number((system.freemem / 1024 / 1024 / 1024).toFixed(1));
  const totalMem = Number((system.totalmem / 1024 / 1024 / 1024).toFixed(1));
  const usedMem = Number(Number(totalMem) - Number(free));
  const cpuPercent = Math.min(100, Math.round((state.value as { cpu?: number }).cpu ?? 0));

  const items: (OverviewItem & { condition?: () => boolean })[] = [
    {
      type: "text",
      title: t("TXT_CODE_413b9c01"),
      value: system.node,
      icon: CodeOutlined
    },
    {
      type: "text",
      title: t("TXT_CODE_af21e6b"),
      value: version,
      icon: AppstoreOutlined
    },
    {
      type: "text",
      title: t("TXT_CODE_a0e70887"),
      value: specifiedDaemonVersion,
      icon: ApiOutlined
    },
    {
      type: "text",
      title: t("TXT_CODE_fdb6c369"),
      value: system.user.username,
      icon: UserOutlined
    },
    {
      type: "text",
      title: t("TXT_CODE_f54e6d1f"),
      value: new Date(system.time).toLocaleString(),
      icon: ClockCircleOutlined
    },
    {
      type: "text",
      title: t("TXT_CODE_4ab6a0b5"),
      value: new Date().toLocaleString(),
      icon: GlobalOutlined
    },
    {
      type: "text",
      title: t("TXT_CODE_856bd2f3"),
      value: String(record.banips),
      icon: SafetyCertificateOutlined
    },
    {
      type: "text",
      title: t("TXT_CODE_da8f97a7"),
      value: String(record.illegalAccess),
      icon: LockOutlined
    },
    {
      type: "memory",
      title: t("TXT_CODE_593ee330"),
      used: usedMem,
      total: totalMem
    },
    {
      type: "cpu",
      title: "CPU",
      percent: cpuPercent
    },
    {
      type: "loadavg",
      title: t("TXT_CODE_190ecd56"),
      values: system.loadavg.map((v) => Number(Number(v).toFixed(2))) as [number, number, number],
      condition: () => !system.type.toLowerCase().includes("windows")
    },
    {
      type: "text",
      title: t("TXT_CODE_77d038f7"),
      value: `${(process.memory / 1024 / 1024).toFixed(1)}MB`,
      icon: DesktopOutlined
    },
    {
      type: "text",
      title: t("TXT_CODE_4df7e9bd"),
      value: system.hostname,
      icon: CloudServerOutlined
    },
    {
      type: "text",
      title: t("TXT_CODE_b4d8588"),
      value: `${
        system.version.length > 16 ? system.version.slice(0, 16) + "..." : system.version
      } ${system.release}`,
      icon: CodeOutlined
    },
    {
      type: "text",
      title: t("TXT_CODE_edf84830"),
      value: `${system.type} ${system.platform}`,
      icon: LaptopOutlined
    }
  ];

  return arrayFilter(items);
});
</script>

<template>
  <div class="panel-overview">
    <CardPanel style="height: 100%">
      <template #title>{{ card.title }}</template>
      <template #body>
        <div class="ag-spec-grid">
          <div
            v-for="(item, index) in overviewList"
            :key="`${item.title}-${index}`"
            class="ag-spec-cell"
          >
            <!-- Memory -->
            <div v-if="item.type === 'memory'" class="overview-item">
              <div class="overview-item__title">{{ item.title }}</div>
              <div class="overview-item__value">
                <span class="overview-item__percent">
                  {{ item.total > 0 ? Math.round((item.used / item.total) * 100) : 0 }}%
                </span>
                <span class="overview-item__unit">
                  {{ item.used.toFixed(1) }} / {{ item.total.toFixed(1) }} GB
                </span>
              </div>
              <div class="overview-item__track" aria-hidden="true">
                <i
                  :style="{
                    width: `${item.total > 0 ? Math.min(100, Math.round((item.used / item.total) * 100)) : 0}%`
                  }"
                />
              </div>
            </div>

            <!-- CPU -->
            <div v-else-if="item.type === 'cpu'" class="overview-item">
              <div class="overview-item__title">{{ item.title }}</div>
              <div class="overview-item__value">
                <span class="overview-item__percent">{{ item.percent }}%</span>
              </div>
              <div class="overview-item__track" aria-hidden="true">
                <i :style="{ width: `${Math.min(100, Math.max(0, item.percent))}%` }" />
              </div>
            </div>

            <!-- Load Average -->
            <div v-else-if="item.type === 'loadavg'" class="overview-item overview-item--loadavg">
              <div class="overview-item__title">{{ item.title }}</div>
              <div class="loadavg-pills">
                <span v-for="(v, i) in item.values" :key="i" class="loadavg-pill">
                  {{ v.toFixed(2) }}
                </span>
              </div>
            </div>

            <!-- Other -->
            <DataStatistic v-else :title="item.title" :value="item.value" />
          </div>
        </div>
      </template>
    </CardPanel>
  </div>
</template>

<style lang="scss" scoped>
.panel-overview {
  height: 100%;
}

.ag-spec-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 20px 28px;
}

.ag-spec-cell {
  min-width: 0;
  padding-top: 2px;
}

.overview-item {
  &__title {
    color: var(--text-3);
    font-size: 12px;
    font-weight: 500;
    margin-bottom: 6px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__value {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 8px;
    color: var(--text);
    font-family: var(--font-mono);
    font-size: 14.5px;
    font-variant-numeric: tabular-nums;

    .overview-item__percent {
      font-weight: 600;
      font-variant-numeric: tabular-nums;
    }

    .overview-item__unit {
      color: var(--text-3);
      font-size: 12px;
    }
  }

  &__track {
    margin-top: 8px;
    height: 3px;
    border-radius: var(--radius-pill);
    background: var(--border);
    overflow: hidden;

    i {
      display: block;
      height: 100%;
      border-radius: inherit;
      background: var(--blue);
      transition: width 0.25s ease;
    }
  }

  &--loadavg {
    .loadavg-pills {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
    }

    .loadavg-pill {
      padding: 2px 9px;
      border-radius: var(--radius-pill);
      background: var(--surface-soft);
      color: var(--text);
      font-family: var(--font-mono);
      font-size: 12px;
      font-weight: 550;
      font-variant-numeric: tabular-nums;
    }
  }
}

@media (max-width: 992px) {
  .ag-spec-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px 20px;
  }
}
</style>
