<script setup lang="ts">
import { useLayoutCardTools } from "@/hooks/useCardTools";
import { useOverviewInfo } from "@/hooks/useOverviewInfo";
import { t } from "@/lang/i18n";
import type { LayoutCard } from "@/types";
import {
  AppstoreOutlined,
  FlagOutlined,
  HddOutlined,
  NodeExpandOutlined
} from "@ant-design/icons-vue";
import type { Component } from "vue";
import { computed } from "vue";

const props = defineProps<{
  card: LayoutCard;
}>();

const { state } = useOverviewInfo();
const { getMetaValue } = useLayoutCardTools(props.card);
const type = getMetaValue<string>("type");

interface BaseStatusItem {
  type: string;
  icon: Component;
}

interface NodeStatusItem extends BaseStatusItem {
  type: "node";
  available: number;
  total: number;
}

interface InstanceStatusItem extends BaseStatusItem {
  type: "instance";
  running: number;
  total: number;
}

interface UsersStatusItem extends BaseStatusItem {
  type: "users";
  loginFailed: number;
  logined: number;
}

interface SystemStatusItem extends BaseStatusItem {
  type: "system";
  cpuPercent: number;
  memUsedPercent: number;
  memUsedGB: number;
  memTotalGB: number;
}

interface StatusBarView {
  label: string;
  value: string;
  percent: number;
  color: string;
}

interface StatusCardView {
  value: string;
  unit: string;
  chip: string;
  tone: "good" | "warn" | "neutral";
  icon: Component;
  bars: StatusBarView[];
}

type StatusItem = NodeStatusItem | InstanceStatusItem | UsersStatusItem | SystemStatusItem;

const computedStatusList = computed<StatusItem[]>(() => {
  if (!state.value) return [];

  const s = state.value;
  const memUsedPercent = Math.round(100 - Number(s.mem));
  const memTotalGB = Number((s.system.totalmem / 1024 / 1024 / 1024).toFixed(1));
  const memUsedGB = Number((memTotalGB - s.system.freemem / 1024 / 1024 / 1024).toFixed(1));

  return [
    {
      type: "node",
      icon: NodeExpandOutlined,
      available: s.remoteCount?.available ?? 0,
      total: s.remoteCount?.total ?? 0
    },
    {
      type: "instance",
      icon: AppstoreOutlined,
      running: s.runningInstance,
      total: s.totalInstance
    },
    {
      type: "users",
      icon: FlagOutlined,
      loginFailed: s.record.loginFailed,
      logined: s.record.logined
    },
    {
      type: "system",
      icon: HddOutlined,
      cpuPercent: s.cpu,
      memUsedPercent,
      memUsedGB,
      memTotalGB
    }
  ];
});

const realStatus = computed(() => computedStatusList.value.find((item) => item.type === type));

const percent = (value: number, total: number) => {
  if (!total) return 0;
  return Math.min(100, Math.max(0, Math.round((value / total) * 100)));
};

const statusView = computed<StatusCardView | undefined>(() => {
  const status = realStatus.value;
  if (!status) return undefined;

  if (status.type === "node") {
    const onlinePercent = percent(status.available, status.total);
    return {
      value: String(status.available),
      unit: `/ ${status.total}`,
      chip: `${onlinePercent}%`,
      tone: onlinePercent === 100 ? "good" : onlinePercent === 0 ? "warn" : "neutral",
      icon: status.icon,
      bars: [
        {
          label: t("TXT_CODE_823bfe63"),
          value: String(status.available),
          percent: onlinePercent,
          color: "var(--ok-color)"
        },
        {
          label: t("TXT_CODE_66ce073e"),
          value: String(Math.max(0, status.total - status.available)),
          percent: 100 - onlinePercent,
          color: "var(--text-muted)"
        }
      ]
    };
  }

  if (status.type === "instance") {
    const runningPercent = percent(status.running, status.total);
    return {
      value: String(status.running),
      unit: `/ ${status.total}`,
      chip: `${runningPercent}%`,
      tone: runningPercent > 0 ? "good" : "neutral",
      icon: status.icon,
      bars: [
        {
          label: t("TXT_CODE_instance.running"),
          value: String(status.running),
          percent: runningPercent,
          color: "var(--ok-color)"
        },
        {
          label: t("TXT_CODE_instance.stopped"),
          value: String(Math.max(0, status.total - status.running)),
          percent: 100 - runningPercent,
          color: "var(--text-muted)"
        }
      ]
    };
  }

  if (status.type === "users") {
    const attempts = status.loginFailed + status.logined;
    const successPercent = percent(status.logined, attempts);
    return {
      value: String(status.logined),
      unit: "",
      chip: `${status.loginFailed} ${t("TXT_CODE_56c686f8")}`,
      tone: status.loginFailed > 0 ? "warn" : "good",
      icon: status.icon,
      bars: [
        {
          label: t("TXT_CODE_43fcaf94"),
          value: String(status.logined),
          percent: successPercent,
          color: "var(--ok-color)"
        },
        {
          label: t("TXT_CODE_56c686f8"),
          value: String(status.loginFailed),
          percent: 100 - successPercent,
          color: "var(--color-danger)"
        }
      ]
    };
  }

  const hottest = Math.max(status.cpuPercent, status.memUsedPercent);
  return {
    value: String(status.cpuPercent),
    unit: "% CPU",
    chip: `${status.memUsedPercent}% RAM`,
    tone: hottest >= 85 ? "warn" : "good",
    icon: status.icon,
    bars: [
      {
        label: "CPU",
        value: `${status.cpuPercent}%`,
        percent: status.cpuPercent,
        color:
          status.cpuPercent >= 85
            ? "var(--color-danger)"
            : status.cpuPercent >= 60
              ? "var(--color-warning)"
              : "var(--accent-color)"
      },
      {
        label: t("TXT_CODE_instance.memory"),
        value: `${status.memUsedGB} / ${status.memTotalGB} GB`,
        percent: status.memUsedPercent,
        color:
          status.memUsedPercent >= 85
            ? "var(--color-danger)"
            : status.memUsedPercent >= 60
              ? "var(--color-warning)"
              : "var(--accent-color)"
      }
    ]
  };
});
</script>

<template>
  <CardPanel class="status-stat-card" :padding="false" style="height: 100%">
    <template #body>
      <div v-if="statusView" class="status-stat-card__body">
        <div class="status-stat-card__top">
          <span class="status-stat-card__label">
            {{ card.title }}
          </span>
          <span class="status-stat-card__chip" :class="`is-${statusView.tone}`">
            {{ statusView.chip }}
          </span>
        </div>

        <div class="status-stat-card__value">
          {{ statusView.value }}
          <small v-if="statusView.unit">{{ statusView.unit }}</small>
        </div>

        <div class="status-stat-card__bars">
          <div v-for="bar in statusView.bars" :key="bar.label" class="status-stat-card__bar">
            <div class="status-stat-card__track" aria-hidden="true">
              <i :style="{ width: `${bar.percent}%`, background: bar.color }" />
            </div>
            <div class="status-stat-card__legend">
              <span>
                <i :style="{ background: bar.color }" />
                {{ bar.label }}
              </span>
              <b>{{ bar.value }}</b>
            </div>
          </div>
        </div>
      </div>
      <a-skeleton v-else active :title="false" :paragraph="{ rows: 2 }" />
    </template>
  </CardPanel>
</template>

<style lang="scss" scoped>
.status-stat-card {
  position: relative;
  height: 100%;
  border-radius: var(--radius-surface);
  box-shadow: var(--shadow-card);
  transition:
    transform 220ms var(--motion-ease),
    border-color 220ms ease,
    box-shadow 220ms ease;

  &:hover {
    transform: translateY(-4px);
    border-color: var(--border-hover);
    box-shadow: var(--shadow-lift);
  }

  :deep(.card-panel-content) {
    display: flex;
    flex: 1;
    min-height: 0;
  }

  &__body {
    display: flex;
    flex: 1;
    min-width: 0;
    flex-direction: column;
    padding: 20px 22px 18px;
  }

  &__top {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
  }

  &__label {
    display: inline-flex;
    min-width: 0;
    align-items: center;
    overflow: hidden;
    color: var(--text-3);
    font-size: 12px;
    font-weight: 550;
    letter-spacing: 0.01em;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__chip {
    flex: 0 0 auto;
    margin-left: auto;
    padding: 2px 9px;
    border-radius: var(--radius-pill);
    background: var(--surface-soft);
    color: var(--text-2);
    font-family: var(--font-mono);
    font-size: 11px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    line-height: 1.55;

    &.is-good {
      background: color-mix(in srgb, var(--ok) 11%, transparent);
      color: var(--ok);
    }

    &.is-warn {
      background: color-mix(in srgb, var(--warn) 13%, transparent);
      color: var(--warn);
    }
  }

  &__value {
    margin-top: 10px;
    color: var(--text);
    font-family: var(--font-mono);
    font-size: 30px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    letter-spacing: -0.04em;
    line-height: 1.1;

    small {
      margin-left: 5px;
      color: var(--text-3);
      font-size: 13px;
      font-weight: 500;
      letter-spacing: 0;
    }
  }

  &__bars {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin-top: auto;
    padding-top: 14px;
  }

  &__track {
    height: 3px;
    overflow: hidden;
    border-radius: var(--radius-pill);
    background: var(--border);

    i {
      display: block;
      height: 100%;
      min-width: 0;
      border-radius: inherit;
      transition: width 0.25s ease;
    }
  }

  &__legend {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    color: var(--text-3);
    font-size: 11.5px;
    margin-top: 4px;

    span {
      display: inline-flex;
      min-width: 0;
      align-items: center;
      gap: 6px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;

      i {
        width: 5px;
        height: 5px;
        flex: 0 0 auto;
        border-radius: 999px;
      }
    }

    b {
      overflow: hidden;
      color: var(--text-2);
      font-family: var(--font-mono);
      font-weight: 550;
      font-variant-numeric: tabular-nums;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }
}
</style>
