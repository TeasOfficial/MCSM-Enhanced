<script setup lang="ts">
import { t } from "@/lang/i18n";
import { useLocalStorage } from "@vueuse/core";
import prettyBytes, { type Options as PrettyOptions } from "pretty-bytes";
import { computed } from "vue";

interface TerminalRuntimeInfo {
  cpuUsage?: number;
  memoryUsage?: number;
  memoryLimit?: number;
  memoryUsagePercent?: number;
  rxBytes?: number;
  txBytes?: number;
  rxRate?: number;
  txRate?: number;
  networkInterfaces?: string[];
  networkStatsSource?: "docker";
  storageUsage?: number;
  storageLimit?: number;
}

interface PerfPillItem {
  key: string;
  label: string;
  value: string;
  tone: "blue" | "ok" | "warn" | "danger" | "neutral";
  clickable?: boolean;
  onClick?: () => void;
}

const props = withDefaults(
  defineProps<{
    info?: TerminalRuntimeInfo | null;
    isStopped: boolean;
    variant?: "default" | "chrome";
  }>(),
  {
    variant: "default"
  }
);

const useByteUnit = useLocalStorage("useByteUnit", true);
const prettyBytesConfig: PrettyOptions = {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  binary: true
};

const formatMemoryUsage = (usage?: number, limit?: number) => {
  const fUsage = prettyBytes(usage ?? 0, prettyBytesConfig);
  const fLimit = prettyBytes(limit ?? 0, prettyBytesConfig);
  return limit ? `${fUsage} / ${fLimit}` : fUsage;
};

const formatNetworkSpeed = (bytes?: number) =>
  useByteUnit.value
    ? prettyBytes(bytes ?? 0, { ...prettyBytesConfig, binary: false }) + "/s"
    : prettyBytes((bytes ?? 0) * 8, { ...prettyBytesConfig, bits: true, binary: false }).replace(
        /bit$/,
        "b"
      ) + "ps";

const formatTrafficUsage = (bytes?: number) =>
  prettyBytes(bytes ?? 0, { ...prettyBytesConfig, binary: false });

const cards = computed<PerfPillItem[]>(() => {
  const info = props.info;
  if (!info || props.isStopped) return [];

  const {
    cpuUsage,
    memoryUsage,
    memoryLimit,
    memoryUsagePercent,
    rxBytes,
    txBytes,
    rxRate,
    txRate,
    storageUsage,
    storageLimit
  } = info;

  const cpuTone: PerfPillItem["tone"] =
    cpuUsage != null && cpuUsage > 600
      ? "danger"
      : cpuUsage != null && cpuUsage > 200
        ? "warn"
        : "blue";

  const memTone: PerfPillItem["tone"] =
    memoryUsagePercent != null && memoryUsagePercent >= 85 ? "warn" : "ok";

  const items: (PerfPillItem | null)[] = [
    cpuUsage != null
      ? {
          key: "cpu",
          label: t("TXT_CODE_b862a158"),
          value: `${parseInt(String(cpuUsage))}%`,
          tone: cpuTone
        }
      : null,

    memoryUsage != null
      ? {
          key: "memory",
          label: t("TXT_CODE_593ee330"),
          value: formatMemoryUsage(memoryUsage, memoryLimit),
          tone: memTone
        }
      : null,

    storageUsage
      ? {
          key: "disk",
          label: t("TXT_CODE_DISK_USAGE"),
          value: formatMemoryUsage(storageUsage || 0, storageLimit || 0),
          tone: "neutral"
        }
      : null,

    rxRate != null || txRate != null
      ? {
          key: "network-bandwidth",
          label: `${t("TXT_CODE_NETWORK_CURRENT")}`,
          value: `↓${formatNetworkSpeed(rxRate)} ↑${formatNetworkSpeed(txRate)}`,
          tone: "neutral",
          clickable: true,
          onClick: () => {
            useByteUnit.value = !useByteUnit.value;
          }
        }
      : null,

    rxBytes != null || txBytes != null
      ? {
          key: "network-traffic",
          label: `${t("TXT_CODE_NETWORK_TOTAL")}`,
          value: `↓${formatTrafficUsage(rxBytes)} ↑${formatTrafficUsage(txBytes)}`,
          tone: "neutral"
        }
      : null
  ];

  if (typeof window !== "undefined" && window.innerWidth < 660) {
    return items.filter(Boolean).slice(0, 2) as PerfPillItem[];
  }

  return items.filter(Boolean) as PerfPillItem[];
});
</script>

<template>
  <div
    v-if="cards.length > 0"
    class="ag-telemetry-strip"
    :class="{ 'is-chrome': variant === 'chrome' }"
  >
    <span
      v-for="card in cards"
      :key="card.key"
      class="ag-telemetry-pill"
      :class="[`is-${card.tone}`, { 'is-clickable': card.clickable }]"
      @click="card.onClick?.()"
    >
      <i class="ag-telemetry-dot" />
      <span class="ag-telemetry-label">{{ card.label }}</span>
      <strong class="ag-telemetry-val">{{ card.value }}</strong>
    </span>
  </div>
</template>

<style scoped lang="scss">
.ag-telemetry-strip {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;

  &.is-chrome {
    flex-wrap: nowrap;
    gap: 6px;
    max-width: 100%;
    overflow-x: auto;
    scrollbar-width: none;

    &::-webkit-scrollbar {
      display: none;
    }

    .ag-telemetry-pill {
      flex-shrink: 0;
      padding: 3px 10px;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.09);
      backdrop-filter: none;
      -webkit-backdrop-filter: none;
      box-shadow: none;
      font-size: 11.5px;

      &.is-clickable:hover {
        background: rgba(255, 255, 255, 0.1);
        border-color: rgba(255, 255, 255, 0.18);
      }
    }

    .ag-telemetry-label {
      color: rgba(255, 255, 255, 0.52);
    }

    .ag-telemetry-val {
      color: rgba(255, 255, 255, 0.9);
      font-size: 11.5px;
    }
  }
}

.ag-telemetry-pill {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 5px 13px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border);
  background: var(--surface);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  box-shadow: var(--shadow-card);
  font-size: 12px;
  line-height: 1.3;
  user-select: none;
  transition: border-color 0.15s ease, background-color 0.15s ease;

  &.is-clickable {
    cursor: pointer;

    &:hover {
      border-color: var(--border-hover);
      background: var(--surface-solid);
    }
  }
}

.ag-telemetry-dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  flex-shrink: 0;
  background: var(--text-3);

  .is-blue & {
    background: var(--blue);
  }
  .is-ok & {
    background: var(--ok);
  }
  .is-warn & {
    background: var(--warn);
  }
  .is-danger & {
    background: var(--danger);
  }
}

.ag-telemetry-label {
  color: var(--text-3);
  font-weight: 500;
}

.ag-telemetry-val {
  color: var(--text);
  font-family: var(--font-mono);
  font-size: 12px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
</style>
