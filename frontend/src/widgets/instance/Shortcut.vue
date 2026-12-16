<script setup lang="ts">
import AgPopover from "@/components/AgPopover.vue";
import Sparkline from "@/components/Sparkline.vue";
import { openInstanceTagsEditor, useDeleteInstanceDialog } from "@/components/fc/index";
import { useAppRouters } from "@/hooks/useAppRouters";
import { useInstancePermission } from "@/hooks/useInstancePermission";
import { useLayoutCardTools } from "@/hooks/useCardTools";
import { useInstanceInfo, verifyEULA } from "@/hooks/useInstance";
import { t } from "@/lang/i18n";
import {
  killInstance,
  openInstance,
  restartInstance,
  stopInstance,
  updateInstance
} from "@/services/apis/instance";
import { useLayoutContainerStore } from "@/stores/useLayoutContainerStore";
import { useAppStateStore } from "@/stores/useAppStateStore";
import { arrayFilter } from "@/tools/array";
import { reportErrorMsg } from "@/tools/validator";
import type { InstanceDetail, LayoutCard } from "@/types/index";
import { message, Modal } from "ant-design-vue";
import _ from "lodash";
import { computed, ref } from "vue";

const props = defineProps<{
  card: LayoutCard;
  targetInstanceInfo?: InstanceDetail;
  targetDaemonId?: string;
  index?: number;
}>();

const emits = defineEmits(["refreshList"]);

const { containerState } = useLayoutContainerStore();
const { isAdmin } = useAppStateStore();
const { hasPermission: hasInstancePermission } = useInstancePermission();
const { getMetaOrRouteValue } = useLayoutCardTools(props.card);
const { toPage } = useAppRouters();
const instanceId = props.targetInstanceInfo?.instanceUuid || getMetaOrRouteValue("instanceId");
const daemonId = props.targetDaemonId || getMetaOrRouteValue("daemonId");

const { statusText, isRunning, isStopped, isStarting, instanceInfo, instanceTypeText } =
  useInstanceInfo({
    instanceId: props.targetInstanceInfo ? undefined : instanceId,
    daemonId: props.targetInstanceInfo ? undefined : daemonId,
    autoRefresh: props.targetInstanceInfo ? false : true,
    instanceInfo: props.targetInstanceInfo ? ref(props.targetInstanceInfo) : undefined
  });

const operationConfig = {
  params: {
    uuid: instanceId || "",
    daemonId: daemonId || ""
  }
};

const { isLoading: openLoading, execute: executeOpen } = openInstance();
const { isLoading: stopLoading, execute: executeStop } = stopInstance();
const { isLoading: restartLoading, execute: executeRestart } = restartInstance();
const { isLoading: killLoading, execute: executeKill } = killInstance();
const { isLoading: updateLoading, execute: executeUpdate } = updateInstance();

const compactBytes = (bytes?: number | null): string => {
  const v = Number(bytes ?? 0);
  if (!Number.isFinite(v) || v <= 0) return "0M";
  const units = ["B", "K", "M", "G", "T"];
  let n = v;
  let i = 0;
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024;
    i += 1;
  }
  const digits = i === 0 ? 0 : n >= 100 || Number.isInteger(n) ? 0 : 1;
  return `${n.toFixed(digits)}${units[i]}`;
};

const formatUptime = (startedAt?: number): string => {
  const started = Number(startedAt ?? 0);
  if (!started) return "";
  const minutes = Math.max(0, Math.floor((Date.now() - started) / 60000));
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ${minutes % 60}m`;
  return `${Math.floor(hours / 24)}d ${hours % 24}h`;
};

const subtitleText = computed(() => {
  const detail = instanceInfo.value;
  if (!detail) return "";
  const parts: string[] = [];
  const tags = (detail.config.tag ?? []).filter(Boolean).slice(0, 2);
  if (tags.length > 0) {
    parts.push(...tags);
  } else if (instanceTypeText.value) {
    parts.push(instanceTypeText.value);
  }
  if (detail.info?.mcPingOnline) {
    parts.push(`${detail.info.currentPlayers ?? 0}/${detail.info.maxPlayers ?? 0}`);
  }
  if (isRunning.value && detail.config.lastDatetime) {
    const up = formatUptime(detail.config.lastDatetime);
    if (up) parts.push(up);
  }
  return parts.join(" · ");
});

const cpuText = computed(() => {
  const val = instanceInfo.value?.info?.cpuUsage;
  if (val == null || !Number.isFinite(Number(val))) return "—";
  return `${parseInt(String(val))}%`;
});

const cpuSeries = computed<number[]>(() => {
  const raw = instanceInfo.value?.info?.cpuMemChart;
  if (!Array.isArray(raw)) return [];
  return raw.map((sample) => Number(sample.cpu)).filter(Number.isFinite);
});

const memoryPct = computed(() => {
  const info = instanceInfo.value?.info;
  if (!info) return 0;
  if (info.memoryUsage != null && info.memoryLimit && info.memoryLimit > 0) {
    return Math.min(100, Math.max(0, Math.round((info.memoryUsage / info.memoryLimit) * 100)));
  }
  if (info.memoryUsagePercent != null && Number.isFinite(Number(info.memoryUsagePercent))) {
    return Math.min(100, Math.max(0, Math.round(Number(info.memoryUsagePercent))));
  }
  return 0;
});

const memoryText = computed(() => {
  const info = instanceInfo.value?.info;
  if (!info || info.memoryUsage == null) return "—";
  const used = compactBytes(info.memoryUsage);
  return info.memoryLimit && info.memoryLimit > 0
    ? `${used} / ${compactBytes(info.memoryLimit)}`
    : used;
});

const isHighMemory = computed(() => isRunning.value && memoryPct.value >= 85);

const statusDotClass = computed(() => {
  if (isHighMemory.value) return "warn";
  if (isRunning.value) return "run";
  if (isStarting.value) return "warn";
  return "stop";
});

const statusBadgeText = computed(() => {
  if (isHighMemory.value) {
    return t("TXT_CODE_ag.memoryAlert", { pct: memoryPct.value });
  }
  return statusText.value;
});

const refreshList = () => {
  setTimeout(() => {
    emits("refreshList");
  }, 500);
};

const actions = {
  start: async () => {
    const flag = await verifyEULA(instanceId ?? "", daemonId ?? "");
    if (!flag) return;
    await executeOpen(operationConfig);
    message.success(t("TXT_CODE_e13abbb1"));
  },
  stop: async () => {
    await executeStop(operationConfig);
    message.success(t("TXT_CODE_efb6d377"));
  },
  restart: async () => {
    await executeRestart(operationConfig);
    message.success(t("TXT_CODE_efb6d377"));
  },
  kill: async () => {
    await executeKill(operationConfig);
    message.success(t("TXT_CODE_efb6d377"));
  },
  update: async () => {
    await executeUpdate({
      params: {
        uuid: instanceId || "",
        daemonId: daemonId || "",
        task_name: "update"
      },
      data: {
        time: new Date().getTime()
      }
    });
    message.success(t("TXT_CODE_b1600db0"));
  }
};

const execInstanceAction = async (actName: "start" | "stop" | "restart" | "kill" | "update") => {
  const action = actions[actName];
  try {
    if (action) {
      await action();
      refreshList();
    }
  } catch (error) {
    reportErrorMsg(error);
  }
};

const workspacePath = computed(() => {
  if (hasInstancePermission("terminal", daemonId, instanceId)) return "/instances/terminal";
  if (hasInstancePermission("files", daemonId, instanceId)) return "/instances/terminal/files";
  if (hasInstancePermission("config", daemonId, instanceId)) {
    return "/instances/terminal/serverConfig";
  }
  if (hasInstancePermission("schedule", daemonId, instanceId)) return "/instances/schedule";
  if (hasInstancePermission("mods", daemonId, instanceId)) return "/instances/terminal/mods";
  return "";
});

const handleOpenWorkspace = (event: MouseEvent) => {
  if (containerState.isDesignMode) return;
  event.stopPropagation();
  if (!workspacePath.value) return;
  toPage({
    path: workspacePath.value,
    query: {
      daemonId,
      instanceId
    }
  });
};

const handleStart = async (event: MouseEvent) => {
  event.stopPropagation();
  if (containerState.isDesignMode) return;
  await execInstanceAction("start");
};

const handleRestart = (event: MouseEvent) => {
  event.stopPropagation();
  if (containerState.isDesignMode) return;
  Modal.confirm({
    title: t("TXT_CODE_893567ac"),
    content: t("TXT_CODE_f6bd907d"),
    onOk: async () => {
      await execInstanceAction("restart");
    }
  });
};

const handleStop = (event: MouseEvent) => {
  event.stopPropagation();
  if (containerState.isDesignMode) return;
  Modal.confirm({
    title: t("TXT_CODE_893567ac"),
    content: t("TXT_CODE_6da85509"),
    onOk: async () => {
      await execInstanceAction("stop");
    }
  });
};

const moreOperations = computed(() =>
  arrayFilter([
    {
      key: "update",
      title: t("TXT_CODE_40ca4f2"),
      click: async (): Promise<void> => {
        await execInstanceAction("update");
      },
      loading: updateLoading.value,
      disabled: containerState.isDesignMode,
      danger: false,
      condition: () => isStopped.value && hasInstancePermission("update", daemonId, instanceId)
    },
    {
      key: "kill",
      title: t("TXT_CODE_7b67813a"),
      click: async (): Promise<void> => {
        Modal.confirm({
          title: t("TXT_CODE_893567ac"),
          content: t("TXT_CODE_ec08484"),
          onOk: async () => {
            await execInstanceAction("kill");
          }
        });
      },
      loading: killLoading.value,
      disabled: containerState.isDesignMode,
      danger: true,
      condition: () => !isStopped.value && hasInstancePermission("kill", daemonId, instanceId)
    },
    {
      key: "tags",
      title: t("TXT_CODE_78e88c3f"),
      click: async (): Promise<void> => {
        if (instanceId && daemonId) {
          const tags = instanceInfo.value?.config.tag || [];
          const newTags = await openInstanceTagsEditor(instanceId, daemonId, tags);
          if (!_.isEqual(newTags, tags)) refreshList();
        }
      },
      loading: false,
      danger: false,
      disabled: containerState.isDesignMode,
      condition: () => isAdmin.value
    },
    {
      key: "delete",
      title: t("TXT_CODE_a0e19f38"),
      click: async (): Promise<void> => {
        const deleteInstanceResult = await useDeleteInstanceDialog(
          instanceId || "",
          daemonId || ""
        );
        if (!deleteInstanceResult) return;
        message.success(t("TXT_CODE_f486dbb4"));
        refreshList();
      },
      loading: false,
      danger: true,
      disabled: containerState.isDesignMode,
      condition: () => isAdmin.value
    }
  ])
);

const runMoreOp = (op: (typeof moreOperations.value)[number], close: () => void) => {
  close();
  op.click();
};
</script>

<template>
  <article
    class="ag-card"
    :class="{
      'warn-card': isHighMemory,
      'is-running': isRunning,
      'is-stopped': isStopped
    }"
  >
    <div class="ag-card-top">
      <div class="ag-card-identity">
        <div class="ag-card-title" :title="instanceInfo?.config.nickname">
          {{ instanceInfo?.config.nickname }}
        </div>
        <div v-if="subtitleText" class="ag-card-meta" :title="subtitleText">
          {{ subtitleText }}
        </div>
      </div>

      <span class="ag-status-pill" :class="{ 'is-warn': isHighMemory }">
        <span class="ag-dot" :class="statusDotClass" />
        {{ statusBadgeText }}
      </span>
    </div>

    <div class="ag-metrics">
      <div class="ag-metric-col">
        <div class="ag-m-k">
          CPU · <span class="ag-m-inline">{{ cpuText }}</span>
        </div>
        <Sparkline
          v-if="cpuSeries.length >= 2"
          class="ag-cpu-spark"
          :points="cpuSeries"
          :height="18"
          color="var(--blue)"
          :opacity="0.92"
        />
      </div>

      <div class="ag-metric-col">
        <div class="ag-m-k">{{ t("TXT_CODE_ag.memoryShort") }}</div>
        <div class="ag-m-v" :class="{ warn: isHighMemory }" :title="memoryText">
          {{ memoryText }}
        </div>
        <div class="ag-track" aria-hidden="true">
          <div
            class="ag-fill"
            :class="{ warn: isHighMemory }"
            :style="{ width: `${memoryPct}%` }"
          />
        </div>
      </div>
    </div>

    <div class="ag-card-foot">
      <button
        type="button"
        class="ag-launch"
        :disabled="containerState.isDesignMode || !workspacePath"
        @click="handleOpenWorkspace"
      >
        {{
          workspacePath
            ? t("TXT_CODE_INSTANCE_OPEN_WORKSPACE")
            : t("TXT_CODE_INSTANCE_PERMISSION_VIEW_ONLY")
        }}
        →
      </button>

      <div class="ag-mini-acts">
        <template
          v-if="
            isRunning &&
              (hasInstancePermission('restart', daemonId, instanceId) ||
                hasInstancePermission('stop', daemonId, instanceId))
          "
        >
          <button
            v-if="hasInstancePermission('restart', daemonId, instanceId)"
            type="button"
            class="ag-circle-btn"
            :title="t('TXT_CODE_47dcfa5')"
            :disabled="containerState.isDesignMode || restartLoading"
            :aria-label="t('TXT_CODE_47dcfa5')"
            @click="handleRestart"
          >
            <span v-if="restartLoading" class="ag-spin-dot" />
            <svg v-else width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M13 8A5 5 0 1 1 11.4 4.3M13 2.8V5.6H10.2"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
          </button>

          <button
            v-if="hasInstancePermission('stop', daemonId, instanceId)"
            type="button"
            class="ag-circle-btn danger"
            :title="t('TXT_CODE_b1dedda3')"
            :disabled="containerState.isDesignMode || stopLoading"
            :aria-label="t('TXT_CODE_b1dedda3')"
            @click="handleStop"
          >
            <span v-if="stopLoading" class="ag-spin-dot" />
            <svg v-else width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
              <rect x="2.2" y="2.2" width="7.6" height="7.6" rx="1.6" fill="currentColor" />
            </svg>
          </button>
        </template>

        <template v-else-if="isStopped && hasInstancePermission('start', daemonId, instanceId)">
          <button
            type="button"
            class="ag-circle-btn"
            :title="t('TXT_CODE_57245e94')"
            :disabled="containerState.isDesignMode || openLoading"
            :aria-label="t('TXT_CODE_57245e94')"
            @click="handleStart"
          >
            <span v-if="openLoading" class="ag-spin-dot" />
            <svg v-else width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
              <path d="M3.2 2.2L9.8 6L3.2 9.8V2.2Z" fill="currentColor" />
            </svg>
          </button>
        </template>

        <AgPopover align="right" min-width="164px" :disabled="containerState.isDesignMode">
          <template #trigger="{ open }">
            <button
              type="button"
              class="ag-circle-btn"
              :class="{ 'is-open': open }"
              :title="t('TXT_CODE_fe731dfc')"
              :disabled="containerState.isDesignMode"
              :aria-label="t('TXT_CODE_fe731dfc')"
            >
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <circle cx="8" cy="3.5" r="1.2" fill="currentColor" />
                <circle cx="8" cy="8" r="1.2" fill="currentColor" />
                <circle cx="8" cy="12.5" r="1.2" fill="currentColor" />
              </svg>
            </button>
          </template>
          <template #default="{ close }">
            <button
              v-for="item in moreOperations"
              :key="item.key"
              type="button"
              class="ag-card-menu-item"
              :class="{ danger: item.danger }"
              :disabled="item.disabled || item.loading"
              @click="runMoreOp(item, close)"
            >
              <span>{{ item.title }}</span>
            </button>
          </template>
        </AgPopover>
      </div>
    </div>
  </article>
</template>

<style lang="scss" scoped>
.ag-card {
  position: relative;
  height: 100%;
  text-align: left;
  background: var(--surface);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  border: 1px solid var(--border);
  border-radius: var(--radius-surface);
  padding: 20px 22px 18px;
  box-shadow: var(--shadow-card);
  display: flex;
  flex-direction: column;
  gap: 16px;
  cursor: pointer;
  transition:
    transform 220ms var(--motion-ease),
    box-shadow 220ms ease,
    border-color 220ms ease;

  &:hover {
    transform: translateY(-4px);
    box-shadow: var(--shadow-lift);
    border-color: var(--border-hover);
    z-index: 2;
  }

  &:has(.ag-popover-panel) {
    z-index: 30;
  }

  &.warn-card {
    border-color: color-mix(in srgb, var(--warn) 48%, transparent);

    &:hover {
      border-color: color-mix(in srgb, var(--warn) 72%, transparent);
    }
  }
}

.ag-card-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.ag-card-identity {
  min-width: 0;
  flex: 1;
}

.ag-card-title {
  color: var(--text);
  font-size: 16px;
  font-weight: 600;
  letter-spacing: -0.02em;
  line-height: 1.3;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ag-card-meta {
  color: var(--text-3);
  font-family: var(--font-mono);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  margin-top: 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ag-status-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--text-2);
  padding: 4px 10px;
  border-radius: var(--radius-pill);
  background: var(--surface-soft);
  white-space: nowrap;
  flex-shrink: 0;
  font-variant-numeric: tabular-nums;

  &.is-warn {
    color: var(--warn);
  }
}

.ag-dot {
  width: 7px;
  height: 7px;
  border-radius: 999px;
  display: inline-block;
  flex-shrink: 0;

  &.run {
    background: var(--ok);
  }

  &.warn {
    background: var(--warn);
  }

  &.stop {
    background: var(--text-3);
  }
}

/* Borderless 2-column metrics — zero inner boxes, top-baseline aligned */
.ag-metrics {
  display: grid;
  grid-template-columns: 1fr 1.15fr;
  gap: 16px;
  align-items: start;
}

.ag-metric-col {
  min-width: 0;
}

.ag-m-k {
  font-size: 11px;
  color: var(--text-3);
  margin-bottom: 5px;
  white-space: nowrap;
}

.ag-m-inline {
  color: var(--text);
  font-family: var(--font-mono);
  font-size: 12.5px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.ag-cpu-spark {
  margin-top: 4px;
}

.ag-m-v {
  color: var(--text);
  font-family: var(--font-mono);
  font-size: 13.5px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;

  &.warn {
    color: var(--warn);
  }
}

.ag-track {
  height: 4px;
  border-radius: var(--radius-pill);
  background: var(--border);
  overflow: hidden;
  margin-top: 7px;
}

.ag-fill {
  height: 100%;
  border-radius: var(--radius-pill);
  background: var(--text);
  transition: width 0.25s ease;

  &.warn {
    background: var(--warn);
  }
}

.ag-card-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 12px;
  border-top: 1px solid var(--border);
  margin-top: auto;
}

.ag-launch {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  border: none;
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text);
  padding: 6px 13px;
  border-radius: var(--radius-pill);
  background: var(--surface-soft);
  cursor: pointer;
  transition:
    background-color 0.16s ease,
    color 0.16s ease;

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
}

.ag-card:hover .ag-launch:not(:disabled) {
  background: var(--pill-bg);
  color: var(--pill-txt);
}

.ag-mini-acts {
  display: flex;
  align-items: center;
  gap: 4px;
}

.ag-circle-btn {
  width: 30px;
  height: 30px;
  border: none;
  border-radius: var(--radius-pill);
  display: grid;
  place-items: center;
  color: var(--text-3);
  background: transparent;
  cursor: pointer;
  transition:
    background-color 0.14s ease,
    color 0.14s ease;

  &:hover:not(:disabled),
  &.is-open {
    background: var(--surface-soft);
    color: var(--text);
  }

  &.danger:hover:not(:disabled) {
    color: var(--danger);
  }

  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
}

.ag-spin-dot {
  width: 12px;
  height: 12px;
  border: 1.8px solid var(--border-hover);
  border-top-color: var(--text);
  border-radius: 50%;
  animation: ag-spin 0.75s linear infinite;
}

@keyframes ag-spin {
  to {
    transform: rotate(360deg);
  }
}

.ag-card-menu-item {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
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

  &:hover:not(:disabled) {
    background: var(--surface-soft);
    color: var(--text);
  }

  &.danger {
    color: var(--danger);

    &:hover:not(:disabled) {
      background: color-mix(in srgb, var(--danger) 10%, transparent);
    }
  }

  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
}
</style>
