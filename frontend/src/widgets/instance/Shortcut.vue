<script setup lang="ts">
import CardPanel from "@/components/CardPanel.vue";
import Sparkline from "@/components/Sparkline.vue";
import { openInstanceTagsEditor, useDeleteInstanceDialog } from "@/components/fc/index";
import { useAppRouters } from "@/hooks/useAppRouters";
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
import { arrayFilter } from "@/tools/array";
import { parseTimestamp } from "@/tools/time";
import { reportErrorMsg } from "@/tools/validator";
import type { InstanceDetail, LayoutCard } from "@/types/index";
import {
  CloseOutlined,
  CloudDownloadOutlined,
  CodeOutlined,
  DeleteOutlined,
  LoadingOutlined,
  MoreOutlined,
  PauseCircleOutlined,
  PlayCircleOutlined,
  RedoOutlined,
  TagsOutlined,
  UserOutlined
} from "@ant-design/icons-vue";
import { message, Modal } from "ant-design-vue";
import _ from "lodash";
import { computed, ref } from "vue";

const props = defineProps<{
  card: LayoutCard;
  targetInstanceInfo?: InstanceDetail;
  targetDaemonId?: string;
  /** Position inside the current list page, used for the U01-style slot label. */
  index?: number;
}>();

const emits = defineEmits(["refreshList"]);

const { containerState } = useLayoutContainerStore();
const { getMetaOrRouteValue } = useLayoutCardTools(props.card);
const { toPage } = useAppRouters();
const instanceId = props.targetInstanceInfo?.instanceUuid || getMetaOrRouteValue("instanceId");
const daemonId = props.targetDaemonId || getMetaOrRouteValue("daemonId");

const { statusText, isRunning, isStopped, instanceInfo, isStarting } = useInstanceInfo({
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

// v5 cards show values in a 3-column grid, so values must stay short.
const compactBytes = (bytes?: number | null): string => {
  const v = Number(bytes ?? 0);
  if (!Number.isFinite(v) || v <= 0) return "0";
  const units = ["B", "K", "M", "G", "T"];
  let n = v;
  let i = 0;
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024;
    i += 1;
  }
  const digits = i === 0 ? 0 : n >= 100 ? 0 : 1;
  return `${n.toFixed(digits)}${units[i]}`;
};

const formatUptime = (startedAt?: number): string => {
  const started = Number(startedAt ?? 0);
  if (!started) return "—";
  const minutes = Math.max(0, Math.floor((Date.now() - started) / 60000));
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ${minutes % 60}m`;
  return `${Math.floor(hours / 24)}d ${hours % 24}h`;
};

const compactPair = (usage?: number | null, limit?: number | null): string => {
  const used = compactBytes(usage);
  return limit ? `${used}/${compactBytes(limit)}` : used;
};

// Two-character badge for the type block. Keys mirror the instance type ids used by
// INSTANCE_TYPE_TRANSLATION in @/hooks/useInstance; unknown types fall back to initials.
const INSTANCE_TYPE_BADGES: Record<string, string> = {
  universal: "UN",
  "universal/web_shell": "SH",
  "universal/mcdr": "DR",
  "minecraft/java": "MC",
  "minecraft/java/bukkit": "BK",
  "minecraft/java/spigot": "SP",
  "minecraft/java/paper": "PA",
  "minecraft/java/folia": "FL",
  "minecraft/java/leaves": "LV",
  "minecraft/java/pufferfish": "PF",
  "minecraft/java/forge": "FG",
  "minecraft/java/neoforge": "NF",
  "minecraft/java/fabric": "FB",
  "minecraft/java/bungeecord": "BC",
  "minecraft/java/velocity": "VL",
  "minecraft/java/geyser": "GY",
  "minecraft/java/sponge": "SG",
  "minecraft/java/mohist": "MO",
  "minecraft/java/purpur": "PP",
  "minecraft/bedrock": "BE",
  "minecraft/bedrock/bds": "BD",
  "minecraft/bedrock/nukkit": "NK",
  hytale: "HY",
  "steam/universal": "ST",
  "steam/terraria": "TR"
};

const typeBadge = computed(() => {
  const firstTag = instanceInfo.value?.config.tag?.[0];
  if (firstTag) {
    const letters = String(firstTag)
      .replace(/[^a-z0-9]/gi, "")
      .slice(0, 2)
      .toUpperCase();
    if (letters) return letters;
  }
  const type = String(instanceInfo.value?.config.type ?? "");
  return (
    INSTANCE_TYPE_BADGES[type] ||
    type
      .replace(/[^a-z]/gi, "")
      .slice(0, 2)
      .toUpperCase() ||
    "??"
  );
});

// Card rail + status pill state. Stopping/unknown states fall back to the stopped look.
const statusKind = computed(() => {
  if (isRunning.value) return "is-running";
  if (isStarting.value) return "is-starting";
  return "is-stopped";
});

interface InstanceMetric {
  key: string;
  label: string;
  value: string;
  /** Optional sparkline series (CPU only, matching the v5 mockup). */
  series?: number[];
}

const slotLabel = computed(() =>
  props.index == null ? "" : "U" + String(props.index + 1).padStart(2, "0")
);

// Compact "MM-DD HH:mm" for the metric grid, matching the mockup's note style.
const formatMetricTime = (timestamp?: number) => parseTimestamp(timestamp).slice(5, 16);

const instanceMetrics = computed<InstanceMetric[]>(() => {
  const detail = instanceInfo.value;
  if (!detail) return [];
  const info = detail.info;
  const config = detail.config;
  const dash = "—";
  const hasCpu = info.cpuUsage != null;
  const hasMemory = info.memoryUsage != null;
  const hasDisk = info.storageUsage != null;
  const hasNetwork = info.rxRate != null || info.txRate != null;

  // Three cells keep the card compact, like the v5 mockup. Disk/bandwidth are
  // still available from the instance detail page.
  void hasDisk;
  void hasNetwork;
  return [
    {
      key: "cpu",
      label: t("TXT_CODE_b862a158"),
      value: hasCpu ? `${parseInt(String(info.cpuUsage))}%` : dash,
      series: (info.cpuMemChart ?? []).map((sample) => Number(sample.cpu))
    },
    {
      key: "memory",
      label: t("TXT_CODE_593ee330"),
      value: hasMemory ? compactPair(info.memoryUsage, info.memoryLimit) : dash
    },
    {
      key: "uptime",
      label: t("TXT_CODE_instance.uptime"),
      value:
        isRunning.value && config.lastDatetime
          ? formatUptime(config.lastDatetime)
          : config.lastDatetime
          ? formatMetricTime(config.lastDatetime)
          : dash
    }
  ];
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

const execInstanceAction = async (
  event: MouseEvent,
  actName: "start" | "stop" | "restart" | "kill" | "update"
) => {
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

const instanceOperations = computed(() =>
  arrayFilter([
    {
      title: t("TXT_CODE_57245e94"),
      icon: PlayCircleOutlined,
      click: async (event: MouseEvent) => {
        event.stopPropagation();
        await execInstanceAction(event, "start");
      },
      loading: openLoading.value,
      disabled: containerState.isDesignMode,
      condition: () => isStopped.value
    },
    {
      title: t("TXT_CODE_b1dedda3"),
      icon: PauseCircleOutlined,
      click: (event: MouseEvent) => {
        event.stopPropagation();
        Modal.confirm({
          title: t("TXT_CODE_893567ac"),
          content: t("TXT_CODE_6da85509"),
          onOk: async () => {
            execInstanceAction(event, "stop");
          }
        });
        return false;
      },
      loading: stopLoading.value,
      disabled: containerState.isDesignMode,
      condition: () => isRunning.value
    },
    {
      title: t("TXT_CODE_47dcfa5"),
      icon: RedoOutlined,
      click: async (event: MouseEvent) => {
        event.stopPropagation();
        Modal.confirm({
          title: t("TXT_CODE_893567ac"),
          content: t("TXT_CODE_f6bd907d"),
          onOk: async () => {
            execInstanceAction(event, "restart");
          }
        });
      },
      loading: restartLoading.value,
      disabled: containerState.isDesignMode,
      condition: () => isRunning.value
    },
    {
      title: t("TXT_CODE_40ca4f2"),
      icon: CloudDownloadOutlined,
      click: async (event: MouseEvent) => {
        event.stopPropagation();
        execInstanceAction(event, "update");
      },
      loading: updateLoading.value,
      disabled: containerState.isDesignMode,
      condition: () => isStopped.value
    },
    {
      title: t("TXT_CODE_7b67813a"),
      icon: CloseOutlined,
      click: async (event: MouseEvent) => {
        event.stopPropagation();
        Modal.confirm({
          title: t("TXT_CODE_893567ac"),
          content: t("TXT_CODE_ec08484"),
          onOk: async () => {
            execInstanceAction(event, "kill");
          }
        });
      },
      loading: killLoading.value,
      disabled: containerState.isDesignMode,
      danger: true,
      condition: () => !isStopped.value
    },
    {
      area: true
    },
    {
      title: t("TXT_CODE_78e88c3f"),
      icon: TagsOutlined,
      click: async (event: MouseEvent) => {
        event.stopPropagation();
        if (instanceId && daemonId) {
          const tags = instanceInfo.value?.config.tag || [];
          const newTags = await openInstanceTagsEditor(instanceId, daemonId, tags);
          if (!_.isEqual(newTags, tags)) refreshList();
        }
      },
      disabled: containerState.isDesignMode
    },
    {
      title: t("TXT_CODE_524e3036"),
      icon: CodeOutlined,
      click: (event: MouseEvent) => {
        event.stopPropagation();
        toPage({
          path: "/instances/terminal",
          query: {
            daemonId,
            instanceId
          }
        });
      },
      disabled: containerState.isDesignMode
    },
    {
      title: t("TXT_CODE_a0e19f38"),
      icon: DeleteOutlined,
      click: async (event: MouseEvent) => {
        event.stopPropagation();
        const deleteInstanceResult = await useDeleteInstanceDialog(
          instanceId || "",
          daemonId || ""
        );
        if (!deleteInstanceResult) return;
        message.success(t("TXT_CODE_f486dbb4"));
        refreshList();
      },
      danger: true,
      disabled: containerState.isDesignMode
    }
  ])
);

// Icons that stay in the footer as primary actions; everything else moves into the "more" menu.
const PRIMARY_OPERATION_ICONS: unknown[] = [
  PlayCircleOutlined,
  PauseCircleOutlined,
  RedoOutlined,
  CodeOutlined
];

const primaryOperations = computed(() =>
  instanceOperations.value.filter((item) => PRIMARY_OPERATION_ICONS.includes(item.icon))
);

const moreOperations = computed(() =>
  instanceOperations.value.filter(
    (item) => item.icon && !PRIMARY_OPERATION_ICONS.includes(item.icon)
  )
);

// a-menu reports { key, domEvent } instead of the MouseEvent the operation handlers expect.
const handleMoreMenuClick = (info: {
  key: string | number;
  domEvent: MouseEvent | KeyboardEvent;
}) => {
  const operation = moreOperations.value.find((item) => String(item.title) === String(info.key));
  const handler = operation?.click;
  if (!handler) return;
  handler(info.domEvent as MouseEvent);
};
</script>

<template>
  <CardPanel
    class="instance-card"
    :class="{
      'is-running': isRunning,
      'is-starting': isStarting,
      'is-stopped': isStopped
    }"
    style="height: 100%"
    :padding="false"
  >
    <template #body>
      <div class="instance-card-body">
        <div class="instance-card-head">
          <span v-if="slotLabel" class="instance-slotno">{{ slotLabel }}</span>
          <span class="instance-type-badge">{{ typeBadge }}</span>
          <span class="instance-name" :title="instanceInfo?.config.nickname">
            {{ instanceInfo?.config.nickname }}
          </span>
          <span class="instance-status" :class="statusKind">
            {{ statusText }}
          </span>
        </div>

        <div
          v-if="instanceInfo?.config.tag && instanceInfo.config.tag.length > 0"
          class="instance-tags"
        >
          <span v-for="item in instanceInfo.config.tag" :key="item" class="instance-tag">
            {{ item }}
          </span>
        </div>

        <div v-if="instanceInfo?.info.mcPingOnline" class="instance-tags">
          <span class="instance-tag">
            <UserOutlined style="margin-right: 4px" />{{ instanceInfo?.info.currentPlayers ?? 0 }} /
            {{ instanceInfo?.info.maxPlayers ?? 0 }}
          </span>
        </div>

        <div v-if="instanceMetrics.length > 0" class="instance-metrics">
          <div v-for="item in instanceMetrics" :key="item.key" class="instance-metric">
            <div class="instance-metric-label">{{ item.label }}</div>
            <div class="instance-metric-value" :title="item.value">{{ item.value }}</div>
            <Sparkline
              v-if="item.key === 'cpu' && (item.series?.length ?? 0) > 1"
              class="instance-metric-spark"
              :points="item.series"
              :height="14"
              :opacity="0.85"
            />
          </div>
        </div>

        <div class="instance-actions">
          <a-button
            v-for="item in primaryOperations"
            :key="item.title"
            class="instance-op"
            :loading="item.loading"
            :disabled="item.disabled"
            @click="item.click"
          >
            <component :is="item.icon" class="instance-op-icon" />
            {{ item.title }}
          </a-button>

          <a-dropdown :trigger="['click']" placement="bottomRight">
            <a-button class="instance-op instance-op-more" @click.stop>
              <MoreOutlined class="instance-op-icon" />
            </a-button>
            <template #overlay>
              <a-menu @click="handleMoreMenuClick">
                <a-menu-item
                  v-for="item in moreOperations"
                  :key="item.title"
                  :disabled="item.disabled || item.loading"
                  :style="
                    item.danger
                      ? {
                        color:
                          item.disabled || item.loading
                            ? 'var(--text-muted)'
                            : 'var(--color-danger)'
                      }
                      : undefined
                  "
                >
                  <LoadingOutlined v-if="item.loading" spin class="instance-op-icon" />
                  <component :is="item.icon" v-else class="instance-op-icon" />
                  {{ item.title }}
                </a-menu-item>
              </a-menu>
            </template>
          </a-dropdown>
        </div>
      </div>
    </template>
  </CardPanel>
</template>

<style lang="scss" scoped>
.instance-card {
  position: relative;
  height: 100%;
  min-height: 170px;
  border-radius: var(--radius-surface);
  cursor: pointer;
  transition:
    border-color 0.18s ease,
    box-shadow 0.18s ease;

  // Left status rail, anchored to the card edge (CardPanel padding is disabled).
  &::before {
    content: "";
    position: absolute;
    top: 14px;
    bottom: 14px;
    left: 0;
    width: 3px;
    border-radius: 0 2px 2px 0;
    background: var(--border-strong);
    pointer-events: none;
    transition: background-color 0.2s ease;
  }

  &.is-running::before {
    background: var(--ok-color, var(--color-success));
  }

  &.is-starting::before {
    background: var(--color-warning);
  }

  &.is-stopped::before {
    background: var(--text-muted);
  }

  &:hover {
    border-color: var(--border-strong);
    box-shadow: 0 6px 18px rgba(15, 23, 41, 0.06);
  }
}

// Keep the hover elevation soft on the dark surface.
.app-dark-theme .instance-card:hover {
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.45);
}

// CardPanel already grows this wrapper; make it a flex column so the footer sticks to the bottom.
.instance-card :deep(.card-panel-content) {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

.instance-card-body {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 10px;
  min-height: 0;
  padding: 15px 16px 13px;
}

.instance-slotno {
  font-family: ui-monospace, "SF Mono", Menlo, Consolas, monospace;
  font-size: 10px;
  letter-spacing: 0.5px;
  color: var(--text-muted);
  flex: 0 0 auto;
}

.instance-card-head {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.instance-type-badge {
  display: grid;
  flex: 0 0 auto;
  width: 34px;
  height: 34px;
  place-items: center;
  border-radius: var(--radius-control);
  background: var(--accent-soft);
  color: var(--accent-color);
  font-size: 11px;
  font-weight: 750;
  letter-spacing: 0.2px;
}

.instance-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  color: var(--text-color);
  font-size: 14.5px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.instance-status {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 5px;
  height: 22px;
  padding: 0 8px;
  border-radius: var(--radius-chip);
  background: var(--surface-hover);
  color: var(--text-muted);
  font-size: 11px;
  font-weight: 650;
  white-space: nowrap;

  &::before {
    content: "";
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: currentColor;
  }

  &.is-running {
    color: var(--color-success);
    background: var(--surface-hover);
    background: color-mix(in srgb, var(--color-success) 12%, transparent);

    &::before {
      animation: instance-status-pulse 2.4s ease-in-out infinite;
    }
  }

  &.is-starting {
    color: var(--color-warning);
    background: var(--surface-hover);
    background: color-mix(in srgb, var(--color-warning) 14%, transparent);
  }

  &.is-stopped {
    color: var(--text-muted);
    background: var(--surface-hover);
  }
}

@keyframes instance-status-pulse {
  0%,
  100% {
    opacity: 1;
  }

  50% {
    opacity: 0.35;
  }
}

.instance-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  min-width: 0;
}

.instance-tag {
  max-width: 100%;
  overflow: hidden;
  padding: 2px 7px;
  border-radius: var(--radius-chip);
  background: var(--surface-hover);
  color: var(--text-secondary);
  font-size: 11px;
  font-weight: 550;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.instance-metrics {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  overflow: hidden;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-control);
  background: var(--surface-muted);
}

.instance-metric {
  min-width: 0;
  padding: 7px 9px 8px;
}

.instance-metric-label {
  overflow: hidden;
  color: var(--text-muted);
  font-size: 10.5px;
  font-weight: 550;
  letter-spacing: 0.2px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.instance-metric-value {
  margin-top: 2px;
  overflow: hidden;
  color: var(--text-color);
  font-family: ui-monospace, "Cascadia Code", "Source Code Pro", Menlo, monospace;
  font-size: 12px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.instance-metric-spark {
  margin-top: 5px;
}

.instance-op {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 4px;
  height: 28px;
  padding: 0 8px;
  border: 1px solid transparent;
  border-radius: var(--radius-control);
  background: transparent;
  box-shadow: none;
  color: var(--text-secondary);
  font-size: 11.5px;
  white-space: nowrap;
}

.instance-op:hover {
  background: var(--surface-hover);
  color: var(--text-color);
}

.instance-op:disabled {
  background: transparent;
  color: var(--text-muted);
  opacity: 0.55;
}

// Icon-only trigger for the "more" menu, pushed to the right edge of the footer.
.instance-op-more {
  width: 28px;
  margin-left: auto;
  padding: 0;
  justify-content: center;
}

.instance-op-icon {
  font-size: 12px;
}

.instance-actions {
  display: flex;
  align-items: center;
  gap: 2px;
  margin-top: auto;
  padding-top: 9px;
  border-top: 1px solid var(--border-color);
}
</style>
