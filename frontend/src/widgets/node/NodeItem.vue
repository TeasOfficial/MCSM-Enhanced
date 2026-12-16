<script setup lang="ts">
import IconBtn from "@/components/IconBtn.vue";
import NodeSimpleChart from "@/components/NodeSimpleChart.vue";
import { GLOBAL_INSTANCE_UUID } from "@/config/const";
import { useAppRouters } from "@/hooks/useAppRouters";
import { useLayoutCardTools } from "@/hooks/useCardTools";
import { useOverviewInfo, type ComputedNodeInfo } from "@/hooks/useOverviewInfo";
import { getCurrentLang, t } from "@/lang/i18n";
import {
  connectNode,
  getDaemonUpgradeInfo,
  upgradeDaemon,
  type IUpgradeInfo
} from "@/services/apis";
import { arrayFilter } from "@/tools/array";
import { pickLocalizedNotes } from "@/tools/localizedNotes";
import { reportErrorMsg } from "@/tools/validator";
import { hasVersionUpdate } from "@/tools/version";
import type { LayoutCard } from "@/types";
import {
  BlockOutlined,
  CloudUploadOutlined,
  CodeOutlined,
  FolderOpenOutlined,
  InfoCircleOutlined,
  ReloadOutlined,
  SettingOutlined
} from "@ant-design/icons-vue";
import { message, Modal } from "ant-design-vue";
import { computed, onMounted, ref, watch, type FunctionalComponent } from "vue";
import NodeDetailDialog from "./NodeDetailDialog.vue";

const nodeDetailDialog = ref<InstanceType<typeof NodeDetailDialog>>();

const props = defineProps<{
  item?: ComputedNodeInfo;
  card?: LayoutCard;
}>();

const { state: AllDaemonData } = useOverviewInfo();

const itemDaemonId = ref<string>();
const specifiedDaemonVersion = computed(() => AllDaemonData.value?.specifiedDaemonVersion);

const remoteNode = computed(() => {
  const myDaemon = AllDaemonData.value?.remote.find((node) => {
    return node.uuid === itemDaemonId.value;
  });
  return myDaemon ?? props.item;
});

if (props.card) {
  const { getMetaOrRouteValue } = useLayoutCardTools(props.card);
  const daemonId = getMetaOrRouteValue("daemonId");
  if (daemonId) {
    itemDaemonId.value = daemonId;
  }
}

const tryConnectNode = async (uuid: string, showMsg = true) => {
  const { execute } = connectNode();
  try {
    await execute({
      params: {
        uuid: uuid
      }
    });
    if (showMsg) message.success(t("TXT_CODE_7f0c746d"));
  } catch (error: any) {
    reportErrorMsg(t("TXT_CODE_6a365d01"));
  }
};

// Self-update the daemon: download the latest package and overlay it. The new
// build only takes effect after a manual daemon restart (no auto-restart).
const triggerDaemonUpdate = (uuid: string) => {
  Modal.confirm({
    title: t("TXT_CODE_AUTOUPDATE_DAEMON_BTN"),
    content: t("TXT_CODE_AUTOUPDATE_DAEMON_CONFIRM"),
    okText: t("TXT_CODE_AUTOUPDATE_BTN_OK"),
    cancelText: t("TXT_CODE_AUTOUPDATE_BTN_CANCEL"),
    onOk: async () => {
      try {
        const { execute } = upgradeDaemon();
        const res = await execute({ params: { uuid } });
        if (res.value?.started) {
          Modal.success({
            content: t("TXT_CODE_AUTOUPDATE_DAEMON_STARTED", { v: res.value?.onlineVersion })
          });
        } else {
          message.info(res.value?.message || t("TXT_CODE_AUTOUPDATE_ALREADY_LATEST"));
        }
      } catch (error: any) {
        reportErrorMsg(error?.message ? error.message : t("TXT_CODE_AUTOUPDATE_DAEMON_FAILED"));
      }
    }
  });
};

const { toPage } = useAppRouters();

const daemonUpgradeInfo = ref<IUpgradeInfo>();

const daemonUpdateAvailable = computed(() =>
  Boolean(remoteNode.value?.available && daemonUpgradeInfo.value?.updateAvailable)
);

const daemonUpdateNotes = computed(() =>
  pickLocalizedNotes(daemonUpgradeInfo.value?.onlineNotes, getCurrentLang())
);

const daemonUpdateTip = computed(() => {
  if (!daemonUpdateAvailable.value) return undefined;
  const tip = t("TXT_CODE_AUTOUPDATE_DAEMON_UPDATE_TIP", {
    v: daemonUpgradeInfo.value?.onlineVersion ?? ""
  });
  return daemonUpdateNotes.value ? `${tip}\n${daemonUpdateNotes.value}` : tip;
});

const refreshDaemonUpgradeInfo = async () => {
  const uuid = remoteNode.value?.uuid;
  if (!uuid || !remoteNode.value?.available) return;
  try {
    const { execute } = getDaemonUpgradeInfo();
    daemonUpgradeInfo.value = (await execute({ params: { uuid } })).value;
  } catch (error: any) {
    // silent: keep last known state
  }
};

const isVersionMismatch = (node: ComputedNodeInfo) =>
  hasVersionUpdate(specifiedDaemonVersion.value, node.version) && node.available;

const copyDaemonId = async (uuid?: string) => {
  if (!uuid) return;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(uuid);
    }
    message.success(t("TXT_CODE_b858d78a"));
  } catch {
    reportErrorMsg("Copy failed");
  }
};

const shortUuid = (uuid?: string) => {
  if (!uuid) return "--";
  return uuid.length > 10 ? `${uuid.slice(0, 8)}…` : uuid;
};

interface NodeOperation {
  title: string;
  icon: FunctionalComponent;
  // eslint-disable-next-line no-unused-vars -- type param name
  click: (node: ComputedNodeInfo) => void;
  condition?: () => boolean;
  warning?: boolean;
  tooltip?: string;
}

const nodeOperations = computed(() =>
  arrayFilter<NodeOperation>([
    {
      title: t("TXT_CODE_ae533703"),
      icon: FolderOpenOutlined,
      click: (item: ComputedNodeInfo) => {
        const daemonId = item.uuid;
        const instanceId = GLOBAL_INSTANCE_UUID;
        toPage({
          path: "/instances/terminal/files",
          query: {
            daemonId,
            instanceId
          }
        });
      },
      condition: () => remoteNode.value!.available
    },
    {
      title: t("TXT_CODE_524e3036"),
      icon: CodeOutlined,
      click: (item: ComputedNodeInfo) => {
        const daemonId = item.uuid;
        const instanceId = GLOBAL_INSTANCE_UUID;
        toPage({
          path: "/instances/terminal",
          query: {
            daemonId,
            instanceId
          }
        });
      },
      condition: () => remoteNode.value!.available
    },
    {
      title: t("TXT_CODE_e6c30866"),
      icon: BlockOutlined,
      click: (item: ComputedNodeInfo) => {
        const daemonId = item.uuid;
        toPage({
          path: "/node/image",
          query: {
            daemonId
          }
        });
      },
      condition: () => remoteNode.value!.available
    },
    {
      title: t("TXT_CODE_AUTOUPDATE_DAEMON_BTN"),
      icon: CloudUploadOutlined,
      click: (item: ComputedNodeInfo) => {
        triggerDaemonUpdate(item.uuid);
      },
      condition: () => remoteNode.value!.available,
      warning: daemonUpdateAvailable.value,
      tooltip: daemonUpdateTip.value
    },
    {
      title: t("TXT_CODE_f8b28901"),
      icon: ReloadOutlined,
      click: async (node: ComputedNodeInfo) => {
        await tryConnectNode(node.uuid);
      },
      condition: () => !remoteNode.value!.available
    },
    {
      title: t("TXT_CODE_b5c7b82d"),
      icon: SettingOutlined,
      click: (node: ComputedNodeInfo) => {
        nodeDetailDialog.value?.openDialog(node, node.uuid);
      }
    }
  ])
);

onMounted(() => {
  refreshDaemonUpgradeInfo();
});

watch(
  () => [remoteNode.value?.version, remoteNode.value?.available] as const,
  () => refreshDaemonUpgradeInfo()
);
</script>

<template>
  <article v-if="remoteNode" class="ag-node-card" :class="{ 'is-offline': !remoteNode.available }">
    <header class="ag-node-head">
      <div class="ag-node-title-group">
        <span class="ag-node-name" :class="{ 'color-danger': !remoteNode.available }">
          {{ remoteNode.remarks || remoteNode.ip }}
        </span>
        <span class="ag-node-status-pill" :class="remoteNode.available ? 'is-online' : 'is-offline'">
          <i class="ag-node-dot" />
          {{ remoteNode.available ? t("TXT_CODE_823bfe63") : t("TXT_CODE_66ce073e") }}
        </span>
      </div>

      <div class="ag-node-ops">
        <IconBtn
          v-for="operation in nodeOperations"
          :key="operation.title"
          :icon="operation.icon"
          :title="operation.title"
          :warning="operation.warning"
          :tooltip="operation.tooltip"
          @click="remoteNode && operation.click(remoteNode)"
        />
      </div>
    </header>

    <div class="ag-node-meta-grid">
      <div class="ag-node-meta">
        <span class="ag-node-meta-label">{{ t("TXT_CODE_f52079a0") }}</span>
        <span class="ag-node-meta-val" :title="`${remoteNode.ip}:${remoteNode.port}`">
          {{ remoteNode.ip }}:{{ remoteNode.port }}
        </span>
      </div>

      <div class="ag-node-meta">
        <span class="ag-node-meta-label">{{ t("TXT_CODE_3d602459") }}</span>
        <span class="ag-node-meta-val">{{ remoteNode.instanceStatus || "--" }}</span>
      </div>

      <div class="ag-node-meta">
        <span class="ag-node-meta-label">{{ t("TXT_CODE_3d0885c0") }}</span>
        <span class="ag-node-meta-val">{{ remoteNode.platformText || "--" }}</span>
      </div>

      <div class="ag-node-meta">
        <span class="ag-node-meta-label">{{ t("TXT_CODE_81634069") }}</span>
        <span class="ag-node-meta-val">
          <a-tooltip v-if="isVersionMismatch(remoteNode) && remoteNode.version">
            <template #title>{{ t("TXT_CODE_e520908a") }}</template>
            <span class="color-danger ag-version-warn">
              <InfoCircleOutlined /> {{ remoteNode.version }}
            </span>
          </a-tooltip>
          <span v-else>{{ remoteNode.version || "--" }}</span>
        </span>
      </div>

      <div class="ag-node-meta">
        <span class="ag-node-meta-label">Daemon ID</span>
        <button
          type="button"
          class="ag-id-chip"
          :title="remoteNode.uuid"
          @click="copyDaemonId(remoteNode.uuid)"
        >
          <span>{{ shortUuid(remoteNode.uuid) }}</span>
          <svg
            width="11"
            height="11"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
          </svg>
        </button>
      </div>
    </div>

    <div class="ag-node-charts">
      <NodeSimpleChart
        :cpu-usage="remoteNode.cpuInfo ?? ''"
        :mem-usage="remoteNode.memText ?? ''"
        :cpu-data="remoteNode.cpuChartData ?? []"
        :mem-data="remoteNode.memChartData ?? []"
      />
    </div>
  </article>
  <NodeDetailDialog ref="nodeDetailDialog" />
</template>

<style lang="scss" scoped>
.ag-node-card {
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding: 22px 24px 20px;
  border-radius: var(--radius-surface);
  border: 1px solid var(--border);
  background: var(--surface);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  box-shadow: var(--shadow-card);
  text-align: left;
  transition:
    transform 220ms var(--motion-ease),
    border-color 220ms ease,
    box-shadow 220ms ease;

  &:hover {
    transform: translateY(-4px);
    border-color: var(--border-hover);
    box-shadow: var(--shadow-lift);
  }

  &.is-offline {
    border-color: color-mix(in srgb, var(--danger) 28%, var(--border));
  }
}

.ag-node-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.ag-node-title-group {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  flex: 1;
}

.ag-node-name {
  font-size: 16px;
  font-weight: 600;
  letter-spacing: -0.02em;
  color: var(--text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ag-node-status-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 2px 10px;
  border-radius: var(--radius-pill);
  font-size: 11.5px;
  font-weight: 550;
  flex-shrink: 0;

  &.is-online {
    background: color-mix(in srgb, var(--ok) 12%, transparent);
    color: var(--ok);
  }

  &.is-offline {
    background: color-mix(in srgb, var(--danger) 12%, transparent);
    color: var(--danger);
  }
}

.ag-node-dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: currentColor;
}

.ag-node-ops {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.ag-node-meta-grid {
  display: grid;
  grid-template-columns: minmax(120px, 1.4fr) repeat(4, minmax(0, 1fr));
  gap: 12px 16px;
  padding-top: 2px;
}

.ag-node-meta {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.ag-node-meta-label {
  font-size: 11.5px;
  color: var(--text-3);
  font-weight: 500;
}

.ag-node-meta-val {
  font-family: var(--font-mono);
  font-size: 13px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  color: var(--text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ag-version-warn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.ag-id-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  width: fit-content;
  max-width: 100%;
  padding: 2px 8px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border);
  background: var(--surface-soft);
  color: var(--text-2);
  font-family: var(--font-mono);
  font-size: 11.5px;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    color 0.15s ease,
    background-color 0.15s ease;

  span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &:hover {
    border-color: var(--border-hover);
    color: var(--text);
    background: var(--surface-solid);
  }
}

.ag-node-charts {
  padding-top: 14px;
  border-top: 1px solid var(--border);
}

@media (max-width: 680px) {
  .ag-node-card {
    padding: 18px;
  }

  .ag-node-meta-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
