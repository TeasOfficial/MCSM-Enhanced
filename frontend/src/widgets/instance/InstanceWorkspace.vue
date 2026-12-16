<script setup lang="ts">
import AgPopover from "@/components/AgPopover.vue";
import { openInstanceReinstallDialog, openRenewalDialog } from "@/components/fc";
import TelemetryAreaChart from "@/components/TelemetryAreaChart.vue";
import TerminalCore from "@/components/TerminalCore.vue";
import TerminalTopTags from "@/components/TerminalTopTags.vue";
import { GLOBAL_INSTANCE_NAME } from "@/config/const";
import { useAppRouters } from "@/hooks/useAppRouters";
import { useInstancePermission } from "@/hooks/useInstancePermission";
import {
  INSTANCE_TYPE_TRANSLATION,
  TYPE_MINECRAFT_JAVA,
  TYPE_MINECRAFT_MCDR,
  TYPE_STEAM_SERVER_UNIVERSAL,
  useInstanceInfo,
  verifyEULA
} from "@/hooks/useInstance";
import { useScreen } from "@/hooks/useScreen";
import { useServerConfig } from "@/hooks/useServerConfig";
import { useTerminal } from "@/hooks/useTerminal";
import { t } from "@/lang/i18n";
import {
  killInstance,
  openInstance,
  restartInstance,
  stopInstance,
  updateInstance
} from "@/services/apis/instance";
import { modListApi } from "@/services/apis/modManager";
import { useAppStateStore } from "@/stores/useAppStateStore";
import { arrayFilter } from "@/tools/array";
import { sleep } from "@/tools/common";
import { parseTimestamp } from "@/tools/time";
import { reportErrorMsg } from "@/tools/validator";
import { INSTANCE_CRASH_TIMEOUT, INSTANCE_STATUS, INSTANCE_STATUS_CODE } from "@/types/const";
import {
  AppstoreAddOutlined,
  ArrowLeftOutlined,
  BuildOutlined,
  CloseOutlined,
  CloudDownloadOutlined,
  CodeOutlined,
  ControlOutlined,
  CopyOutlined,
  DashboardOutlined,
  DownOutlined,
  FieldTimeOutlined,
  FolderOpenOutlined,
  InfoCircleOutlined,
  InteractionOutlined,
  LaptopOutlined,
  MoneyCollectOutlined,
  PauseCircleOutlined,
  PlayCircleOutlined,
  RedoOutlined,
  SettingOutlined,
  UsbOutlined,
  UsergroupDeleteOutlined
} from "@ant-design/icons-vue";
import { useLocalStorage, useMediaQuery } from "@vueuse/core";
import { message, Modal } from "ant-design-vue";
import prettyBytes, { type Options as PrettyOptions } from "pretty-bytes";
import { computed, h, onUnmounted, ref, watch, type Ref } from "vue";
import { useRoute, type RouteLocationPathRaw } from "vue-router";
import DockerInfo from "./dialogs/DockerInfo.vue";
import EventConfig from "./dialogs/EventConfig.vue";
import InstanceDetail from "./dialogs/InstanceDetail.vue";
import InstanceFundamentalDetail from "./dialogs/InstanceFundamentalDetail.vue";
import JavaManager from "./dialogs/JavaManager.vue";
import McPingSettings from "./dialogs/McPingSettings.vue";
import PingConfig from "./dialogs/PingConfig.vue";
import RconSettings from "./dialogs/RconSettings.vue";
import TermConfig from "./dialogs/TermConfig.vue";

const props = defineProps<{
  mode: "console" | "subpage";
  instanceId: string;
  daemonId: string;
}>();

const route = useRoute();
const { toPage: toOtherPager } = useAppRouters();
const { isPhone } = useScreen();
const isWideDesktop = useMediaQuery("(min-width: 1100px)");
const { state, isAdmin } = useAppStateStore();
const { hasPermission: hasInstancePermission } = useInstancePermission();

const terminalHook = props.mode === "console" ? useTerminal() : null;
const polledInstance = useInstanceInfo({
  instanceId: props.instanceId,
  daemonId: props.daemonId,
  autoRefresh: props.mode === "subpage"
});

const activeInstanceInfo = computed(() =>
  props.mode === "console"
    ? terminalHook?.state.value ?? polledInstance.instanceInfo.value
    : polledInstance.instanceInfo.value
);

const isRunning = computed(() => activeInstanceInfo.value?.status === INSTANCE_STATUS_CODE.RUNNING);
const isStopped = computed(() => activeInstanceInfo.value?.status === INSTANCE_STATUS_CODE.STOPPED);
const isBuys = computed(() => activeInstanceInfo.value?.status === INSTANCE_STATUS_CODE.BUSY);
const isGlobalTerminal = computed(
  () => activeInstanceInfo.value?.config.nickname === GLOBAL_INSTANCE_NAME
);
const isDockerMode = computed(() => activeInstanceInfo.value?.config.processType === "docker");

const instanceTypeText = computed(() => {
  const type = activeInstanceInfo.value?.config.type;
  return type ? INSTANCE_TYPE_TRANSLATION[type] || t("TXT_CODE_da7a0328") : "";
});

const instanceStatusText = computed(() => {
  const status = activeInstanceInfo.value?.status;
  return status != null ? INSTANCE_STATUS[status] : "";
});

const getInstanceName = computed(() => {
  if (activeInstanceInfo.value?.config.nickname === GLOBAL_INSTANCE_NAME) {
    return t("TXT_CODE_5bdaf23d");
  }
  return activeInstanceInfo.value?.config.nickname || "--";
});

const refreshInstanceInfo = async () => {
  await polledInstance.execute({
    params: {
      uuid: props.instanceId,
      daemonId: props.daemonId
    },
    forceRequest: true
  });
};

// Rolling 60-sample telemetry history for live area charts
const MAX_SAMPLES = 60;
const cpuHistory = ref<number[]>([]);
const memHistory = ref<number[]>([]);
const netRxHistory = ref<number[]>([]);
const netTxHistory = ref<number[]>([]);
const diskHistory = ref<number[]>([]);

const appendSample = (buf: Ref<number[]>, rawVal: number) => {
  const val = Number.isFinite(rawVal) ? Math.max(0, rawVal) : 0;
  if (buf.value.length === 0) {
    buf.value = [val, val];
    return;
  }
  const next = [...buf.value, val];
  buf.value = next.length > MAX_SAMPLES ? next.slice(-MAX_SAMPLES) : next;
};

const resetTelemetryHistory = () => {
  cpuHistory.value = [];
  memHistory.value = [];
  netRxHistory.value = [];
  netTxHistory.value = [];
  diskHistory.value = [];
};

watch(
  () => props.instanceId,
  () => {
    resetTelemetryHistory();
  }
);

watch(
  () => [activeInstanceInfo.value?.info, isStopped.value] as const,
  ([info, stopped]) => {
    if (props.mode !== "console") return;
    if (stopped || !info) {
      resetTelemetryHistory();
      return;
    }
    appendSample(cpuHistory, Number(info.cpuUsage ?? 0));
    appendSample(memHistory, Number(info.memoryUsage ?? 0));
    appendSample(netRxHistory, Number(info.rxRate ?? 0));
    appendSample(netTxHistory, Number(info.txRate ?? 0));
    appendSample(diskHistory, Number(info.storageUsage ?? 0));
  },
  { immediate: true }
);

// Mod folders & server config files for workspace tabs
const { serverConfigFiles, refresh: refreshServerConfig } = useServerConfig();
const folders = ref<string[]>([]);
const foldersLoaded = ref(false);

const loadFolders = async () => {
  if (!props.instanceId || !props.daemonId) return;
  if (!hasInstancePermission("mods", props.daemonId, props.instanceId)) {
    folders.value = [];
    foldersLoaded.value = true;
    return;
  }
  try {
    const { execute } = modListApi();
    const res = await execute({
      params: {
        uuid: props.instanceId,
        daemonId: props.daemonId
      }
    });
    folders.value = res.value?.folders || [];
  } catch (err) {
    console.error("Failed to load folders:", err);
  } finally {
    foldersLoaded.value = true;
  }
};

watch(
  () => [props.instanceId, props.daemonId],
  () => {
    loadFolders();
  },
  { immediate: true }
);

watch(
  () => activeInstanceInfo.value?.config?.type,
  (type, oldType) => {
    if (type && props.instanceId && props.daemonId && type !== oldType) {
      refreshServerConfig(type, props.instanceId, props.daemonId);
    }
  },
  { immediate: true }
);

// Power & lifecycle operations
const { execute: requestOpenInstance, isLoading: isOpenInstanceLoading } = openInstance();
let checkRunningTimer: NodeJS.Timeout;

const clearConsoleOutput = () => {
  terminalHook?.clearTerminal();
};

const toOpenInstance = async () => {
  if (checkRunningTimer) clearTimeout(checkRunningTimer);
  clearConsoleOutput();
  try {
    if (activeInstanceInfo.value?.config?.type?.startsWith("minecraft/java")) {
      const flag = await verifyEULA(props.instanceId, props.daemonId);
      if (!flag) return;
      await sleep(1000);
    }

    await requestOpenInstance({
      params: {
        uuid: props.instanceId,
        daemonId: props.daemonId
      }
    });

    if (props.mode === "console") {
      checkRunningTimer = setTimeout(() => {
        if (isStopped.value) {
          Modal.error({
            title: t("TXT_CODE_ac405b50"),
            content: h("div", [
              h("p", t("TXT_CODE_3409258a")),
              h(
                "p",
                `${t("TXT_CODE_973414e1")}：${activeInstanceInfo.value?.config.startCommand || ""}`
              ),
              isDockerMode.value &&
                h(
                  "p",
                  `${t("TXT_CODE_44b585c7")}：${
                    activeInstanceInfo.value?.config.docker.image || ""
                  }`
                )
            ])
          });
        }
      }, INSTANCE_CRASH_TIMEOUT);
    }
  } catch (error: any) {
    reportErrorMsg(error);
  }
};

const updateCmd = computed(() => Boolean(activeInstanceInfo.value?.config.updateCommand));

interface PowerActionItem {
  title: string;
  icon: unknown;
  type: "default" | "danger";
  class?: string;
  noConfirm?: boolean;
  click: () => void | Promise<void>;
  condition: () => boolean;
}

const quickOperations = computed<PowerActionItem[]>(() =>
  arrayFilter<PowerActionItem>([
    {
      title: t("TXT_CODE_57245e94"),
      icon: PlayCircleOutlined,
      noConfirm: false,
      type: "default",
      class: "button-color-success",
      click: toOpenInstance,
      condition: () =>
        isStopped.value && hasInstancePermission("start", props.daemonId, props.instanceId)
    },
    {
      title: t("TXT_CODE_b1dedda3"),
      icon: PauseCircleOutlined,
      type: "default",
      click: async () => {
        try {
          await stopInstance().execute({
            params: {
              uuid: props.instanceId,
              daemonId: props.daemonId
            }
          });
        } catch (error: any) {
          reportErrorMsg(error);
        }
      },
      condition: () =>
        isRunning.value && hasInstancePermission("stop", props.daemonId, props.instanceId)
    }
  ])
);

const instanceOperations = computed<PowerActionItem[]>(() =>
  arrayFilter<PowerActionItem>([
    {
      title: t("TXT_CODE_47dcfa5"),
      icon: RedoOutlined,
      type: "default",
      noConfirm: false,
      click: async () => {
        try {
          await restartInstance().execute({
            params: {
              uuid: props.instanceId,
              daemonId: props.daemonId
            }
          });
        } catch (error: any) {
          reportErrorMsg(error);
        }
      },
      condition: () =>
        isRunning.value && hasInstancePermission("restart", props.daemonId, props.instanceId)
    },
    {
      title: t("TXT_CODE_7b67813a"),
      icon: CloseOutlined,
      type: "danger",
      click: async () => {
        try {
          await killInstance().execute({
            params: {
              uuid: props.instanceId,
              daemonId: props.daemonId
            }
          });
        } catch (error: any) {
          reportErrorMsg(error);
        }
      },
      condition: () =>
        !isStopped.value && hasInstancePermission("kill", props.daemonId, props.instanceId)
    },
    {
      title: t("TXT_CODE_40ca4f2"),
      icon: CloudDownloadOutlined,
      type: "default",
      click: async () => {
        try {
          clearConsoleOutput();
          await updateInstance().execute({
            params: {
              uuid: props.instanceId,
              daemonId: props.daemonId,
              task_name: "update"
            },
            data: {
              time: new Date().getTime()
            }
          });
        } catch (error: any) {
          reportErrorMsg(error);
        }
      },
      condition: () =>
        isStopped.value &&
        updateCmd.value &&
        hasInstancePermission("update", props.daemonId, props.instanceId)
    },
    {
      title: t("TXT_CODE_b19ed1dd"),
      icon: InteractionOutlined,
      type: "default",
      noConfirm: true,
      click: async () => {
        try {
          clearConsoleOutput();
          await openInstanceReinstallDialog(props.daemonId, props.instanceId, {
            autoInstall: true,
            onlyDockerTemplate: isDockerMode.value
          });
        } catch {
          // ignore
        }
      },
      condition: () =>
        isStopped.value &&
        (state.settings.allowUsePreset || isAdmin.value) &&
        !isGlobalTerminal.value &&
        hasInstancePermission("update", props.daemonId, props.instanceId)
    },
    {
      title: t("TXT_CODE_f77093c8"),
      icon: MoneyCollectOutlined,
      type: "default",
      noConfirm: true,
      click: async () => {
        await openRenewalDialog(
          activeInstanceInfo.value?.instanceUuid ?? "",
          props.daemonId,
          activeInstanceInfo.value?.config.category ?? 0
        );
      },
      condition: () => Boolean(activeInstanceInfo.value?.config?.category)
    }
  ])
);

// Workspace navigation
const goBackToList = () => {
  toOtherPager({
    path: isAdmin.value ? "/instances" : "/customer"
  });
};

const toSubpage = (params: RouteLocationPathRaw) => {
  toOtherPager({
    ...params,
    query: {
      ...(params.query || {}),
      instanceId: props.instanceId,
      daemonId: props.daemonId
    }
  });
};

const workspaceTabs = computed(() =>
  arrayFilter([
    {
      key: "console",
      title: t("TXT_CODE_4ccdd3a0"),
      icon: CodeOutlined,
      active: () => route.path === "/instances/terminal",
      condition: () => hasInstancePermission("terminal", props.daemonId, props.instanceId),
      click: () => toSubpage({ path: "/instances/terminal" })
    },
    {
      key: "files",
      title: t("TXT_CODE_ae533703"),
      icon: FolderOpenOutlined,
      active: () => route.path === "/instances/terminal/files",
      condition: () =>
        (state.settings.canFileManager || isAdmin.value) &&
        hasInstancePermission("files", props.daemonId, props.instanceId),
      click: () => toSubpage({ path: "/instances/terminal/files" })
    },
    {
      key: "schedule",
      title: t("TXT_CODE_b7d026f8"),
      icon: FieldTimeOutlined,
      active: () => route.path === "/instances/schedule",
      condition: () =>
        !isGlobalTerminal.value &&
        hasInstancePermission("schedule", props.daemonId, props.instanceId),
      click: () => toSubpage({ path: "/instances/schedule" })
    },
    {
      key: "serverConfig",
      title: t("TXT_CODE_d07742fe"),
      icon: ControlOutlined,
      active: () =>
        route.path === "/instances/terminal/serverConfig" ||
        route.path === "/instances/terminal/serverConfig/fileEdit",
      condition: () =>
        !isGlobalTerminal.value &&
        !!serverConfigFiles.value &&
        serverConfigFiles.value.length > 0 &&
        hasInstancePermission("config", props.daemonId, props.instanceId),
      click: () =>
        toSubpage({
          path: "/instances/terminal/serverConfig",
          query: { type: activeInstanceInfo.value?.config.type }
        })
    },
    {
      key: "mods",
      title: t("TXT_CODE_MOD_MANAGER"),
      icon: UsbOutlined,
      active: () => route.path === "/instances/terminal/mods",
      condition: () => {
        const type = activeInstanceInfo.value?.config.type || "";
        const isMC =
          type.startsWith("minecraft/java") ||
          type.startsWith("minecraft/bedrock") ||
          type === TYPE_MINECRAFT_MCDR;
        if (!isMC) return false;
        const hasPermission =
          (state.settings.canFileManager || isAdmin.value) &&
          hasInstancePermission("mods", props.daemonId, props.instanceId);
        if (!hasPermission || !foldersLoaded.value) return false;
        return folders.value && folders.value.length > 0;
      },
      click: () => toSubpage({ path: "/instances/terminal/mods" })
    }
  ])
);

// Settings dialogs
const terminalConfigDialog = ref<InstanceType<typeof TermConfig>>();
const rconSettingsDialog = ref<InstanceType<typeof RconSettings>>();
const mcSettingsDialog = ref<InstanceType<typeof McPingSettings>>();
const javaManagerDialog = ref<InstanceType<typeof JavaManager>>();
const eventConfigDialog = ref<InstanceType<typeof EventConfig>>();
const pingConfigDialog = ref<InstanceType<typeof PingConfig>>();
const instanceDetailsDialog = ref<InstanceType<typeof InstanceDetail>>();
const instanceFundamentalDetailDialog = ref<InstanceType<typeof InstanceFundamentalDetail>>();
const DockerInfoDialog = ref<InstanceType<typeof DockerInfo>>();

const settingActions = computed(() =>
  arrayFilter([
    {
      key: "instance-detail",
      title: t("TXT_CODE_4f34fc28"),
      icon: AppstoreAddOutlined,
      condition: () => isAdmin.value,
      click: () => instanceDetailsDialog.value?.openDialog()
    },
    {
      key: "instance-fundamental",
      title: t("TXT_CODE_4f34fc28"),
      icon: AppstoreAddOutlined,
      condition: () =>
        !isAdmin.value &&
        activeInstanceInfo.value?.config.processType === "docker" &&
        Boolean(state.settings?.allowChangeCmd) &&
        hasInstancePermission("config", props.daemonId, props.instanceId),
      click: () => instanceFundamentalDetailDialog.value?.openDialog()
    },
    {
      key: "term-config",
      title: t("TXT_CODE_d23631cb"),
      icon: CodeOutlined,
      condition: () => hasInstancePermission("config", props.daemonId, props.instanceId),
      click: () => terminalConfigDialog.value?.openDialog()
    },
    {
      key: "event-config",
      title: t("TXT_CODE_d341127b"),
      icon: DashboardOutlined,
      condition: () => hasInstancePermission("config", props.daemonId, props.instanceId),
      click: () => eventConfigDialog.value?.openDialog()
    },
    {
      key: "docker-info",
      title: `${t("TXT_CODE_8f8103b7")} ${t("TXT_CODE_f1b166e7")}`,
      icon: InfoCircleOutlined,
      condition: () => isDockerMode.value,
      click: () => DockerInfoDialog.value?.openDialog()
    },
    {
      key: "java-manager",
      title: t("TXT_CODE_3fee13ed"),
      icon: BuildOutlined,
      condition: () =>
        ((activeInstanceInfo.value?.config.type.includes(TYPE_MINECRAFT_JAVA) &&
          activeInstanceInfo.value?.config.processType === "general") ??
          false) &&
        hasInstancePermission("config", props.daemonId, props.instanceId),
      click: () => javaManagerDialog.value?.openDialog()
    },
    {
      key: "rcon-settings",
      title: t("TXT_CODE_656a85d8"),
      icon: BuildOutlined,
      condition: () =>
        (activeInstanceInfo.value?.config.type.includes(TYPE_STEAM_SERVER_UNIVERSAL) ?? false) &&
        hasInstancePermission("config", props.daemonId, props.instanceId),
      click: () => rconSettingsDialog.value?.openDialog()
    },
    {
      key: "mc-ping",
      title: t("TXT_CODE_40241d8e"),
      icon: UsergroupDeleteOutlined,
      condition: () =>
        ((activeInstanceInfo.value?.config.type.includes(TYPE_MINECRAFT_JAVA) ||
          activeInstanceInfo.value?.config.type === TYPE_MINECRAFT_MCDR) ??
          false) &&
        hasInstancePermission("config", props.daemonId, props.instanceId),
      click: () => mcSettingsDialog.value?.openDialog()
    }
  ])
);

const triggerSettingAction = (action: { click: () => void }, close?: () => void) => {
  close?.();
  action.click();
};

// Inspector / Telemetry rail toggle
const inspectorOpen = useLocalStorage("ag_terminal_inspector_open", true);
const mobileInspectorOpen = ref(false);

const isInspectorShown = computed(() =>
  isWideDesktop.value ? inspectorOpen.value : mobileInspectorOpen.value
);

const toggleInspector = () => {
  if (isWideDesktop.value) {
    inspectorOpen.value = !inspectorOpen.value;
  } else {
    mobileInspectorOpen.value = !mobileInspectorOpen.value;
  }
};

// Telemetry formatting helpers
const useByteUnit = useLocalStorage("useByteUnit", true);
const prettyBytesConfig: PrettyOptions = {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  binary: true
};

const formatMemory = (val?: number) => prettyBytes(val ?? 0, prettyBytesConfig);
const formatNetSpeed = (bytes?: number) =>
  useByteUnit.value
    ? prettyBytes(bytes ?? 0, { ...prettyBytesConfig, binary: false }) + "/s"
    : prettyBytes((bytes ?? 0) * 8, { ...prettyBytesConfig, bits: true, binary: false }).replace(
        /bit$/,
        "b"
      ) + "ps";
const formatTraffic = (bytes?: number) =>
  prettyBytes(bytes ?? 0, { ...prettyBytesConfig, binary: false });

const cpuDisplayText = computed(() => {
  if (isStopped.value || !activeInstanceInfo.value?.info) return "--";
  const raw = Number(activeInstanceInfo.value.info.cpuUsage ?? 0);
  if (!Number.isFinite(raw)) return "--";
  return `${raw.toFixed(1).replace(/\.0$/, "")}%`;
});

const instanceGameServerInfo = computed(() => {
  const info = activeInstanceInfo.value?.info;
  if (info?.mcPingOnline) {
    return {
      players: `${info.currentPlayers} / ${info.maxPlayers}`,
      version: info.version
    };
  }
  return null;
});

const shortId = (id?: string) => {
  if (!id) return "--";
  return id.length > 12 ? `${id.slice(0, 8)}…${id.slice(-4)}` : id;
};

const stripColon = (label: string) => label.replace(/[:：]\s*$/, "");

const copyText = async (val?: string) => {
  if (!val) return;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(val);
    }
    message.success(t("TXT_CODE_b858d78a"));
  } catch {
    // ignore
  }
};

onUnmounted(() => {
  if (checkRunningTimer) clearTimeout(checkRunningTimer);
});
</script>

<template>
  <div class="ag-workspace" :class="{ 'is-subpage': mode === 'subpage' }">
    <!-- Row 1: 2-Line Instance Identity Header -->
    <header class="ag-ws-head">
      <div class="ag-ws-head-left">
        <button
          type="button"
          class="ag-ws-back"
          :title="t('TXT_CODE_e21473bc')"
          :aria-label="t('TXT_CODE_e21473bc')"
          @click="goBackToList"
        >
          <ArrowLeftOutlined />
        </button>

        <div class="ag-ws-head-stack">
          <div class="ag-ws-title-line">
            <h1 class="ag-ws-title" :title="getInstanceName">{{ getInstanceName }}</h1>
            <span
              v-if="instanceStatusText"
              class="ag-status-pill"
              :class="{
                'is-running': isRunning,
                'is-busy': isBuys,
                'is-stopped': !isRunning && !isBuys
              }"
            >
              <i class="ag-status-dot" />
              {{ instanceStatusText }}
            </span>
            <span v-if="instanceTypeText" class="ag-type-pill">
              {{ instanceTypeText }}
            </span>
            <span v-if="activeInstanceInfo?.config.endTime" class="ag-expiry-pill ag-mono">
              {{ parseTimestamp(activeInstanceInfo.config.endTime) }}
            </span>
            <a-tooltip
              v-if="activeInstanceInfo?.watcher && activeInstanceInfo.watcher > 1 && !isPhone"
            >
              <template #title>{{ t("TXT_CODE_4a37ec9c") }}</template>
              <span class="ag-type-pill ag-mono">
                <LaptopOutlined />
                {{ activeInstanceInfo.watcher }}
              </span>
            </a-tooltip>
          </div>

          <!-- Subtitle Metadata Strip -->
          <div class="ag-ws-meta-strip">
            <button
              type="button"
              class="ag-ws-meta-copy"
              :title="activeInstanceInfo?.instanceUuid || instanceId"
              @click="copyText(activeInstanceInfo?.instanceUuid || instanceId)"
            >
              <span class="ag-mono">{{
                shortId(activeInstanceInfo?.instanceUuid || instanceId)
              }}</span>
              <CopyOutlined class="ag-ws-copy-ico" />
            </button>

            <span class="ag-ws-meta-sep" aria-hidden="true">·</span>

            <button
              type="button"
              class="ag-ws-meta-copy"
              :title="daemonId"
              @click="copyText(daemonId)"
            >
              <span class="ag-mono">{{ shortId(daemonId) }}</span>
              <CopyOutlined class="ag-ws-copy-ico" />
            </button>

            <template v-if="isDockerMode && activeInstanceInfo?.config.docker?.image">
              <span class="ag-ws-meta-sep" aria-hidden="true">·</span>
              <span class="ag-ws-meta-img ag-mono" :title="activeInstanceInfo.config.docker.image">
                {{ activeInstanceInfo.config.docker.image }}
              </span>
              <button type="button" class="ag-ws-meta-link" @click="DockerInfoDialog?.openDialog()">
                {{ t("TXT_CODE_8f8103b7") }} ↗
              </button>
            </template>

            <span class="ag-ws-meta-sep" aria-hidden="true">·</span>
            <span class="ag-ws-meta-stat">
              {{ stripColon(t("TXT_CODE_ad30f3c5")) }}
              <strong class="ag-mono">{{ activeInstanceInfo?.started ?? 0 }}</strong>
            </span>

            <template v-if="instanceGameServerInfo">
              <span class="ag-ws-meta-sep" aria-hidden="true">·</span>
              <span class="ag-ws-meta-stat ag-mono">
                {{ instanceGameServerInfo.players }} · {{ instanceGameServerInfo.version }}
              </span>
            </template>
          </div>
        </div>
      </div>

      <div class="ag-ws-actions">
        <template v-if="!isPhone">
          <template v-for="item in [...quickOperations, ...instanceOperations]" :key="item.title">
            <a-button
              v-if="item.noConfirm"
              :type="item.class === 'button-color-success' ? 'primary' : 'default'"
              :danger="item.type === 'danger'"
              :disabled="isOpenInstanceLoading"
              @click="item.click"
            >
              <component :is="item.icon" />
              {{ item.title }}
            </a-button>
            <a-popconfirm v-else :title="t('TXT_CODE_276756b2')" @confirm="item.click">
              <a-button
                :type="item.class === 'button-color-success' ? 'primary' : 'default'"
                :danger="item.type === 'danger'"
              >
                <component :is="item.icon" />
                {{ item.title }}
              </a-button>
            </a-popconfirm>
          </template>
        </template>

        <a-dropdown v-else>
          <template #overlay>
            <a-menu>
              <a-menu-item
                v-for="item in [...quickOperations, ...instanceOperations]"
                :key="item.title"
                @click="item.click"
              >
                <component :is="item.icon" />
                <span>&nbsp;{{ item.title }}</span>
              </a-menu-item>
            </a-menu>
          </template>
          <a-button type="primary">
            {{ t("TXT_CODE_fe731dfc") }}
            <DownOutlined />
          </a-button>
        </a-dropdown>
      </div>
    </header>

    <!-- Row 2: Full-Width Underline Tab Rail -->
    <nav class="ag-ws-nav" :aria-label="t('TXT_CODE_d2bbb2f1')">
      <div class="ag-ws-tabs">
        <button
          v-for="tab in workspaceTabs"
          :key="tab.key"
          type="button"
          class="ag-ws-tab"
          :class="{ 'is-active': tab.active() }"
          @click="tab.click"
        >
          <component :is="tab.icon" />
          <span>{{ tab.title }}</span>
        </button>
      </div>

      <div class="ag-ws-nav-actions">
        <AgPopover align="right" min-width="220px">
          <template #trigger="{ open }">
            <button type="button" class="ag-ws-tool-btn" :class="{ 'is-open': open }">
              <SettingOutlined />
              <span>{{ t("TXT_CODE_b5c7b82d") }}</span>
            </button>
          </template>
          <template #default="{ close }">
            <button
              v-for="action in settingActions"
              :key="action.key"
              type="button"
              class="ag-ws-pop-item"
              @click="triggerSettingAction(action, close)"
            >
              <component :is="action.icon" class="ag-ws-pop-icon" />
              <span>{{ action.title }}</span>
            </button>
          </template>
        </AgPopover>

        <button
          v-if="mode === 'console'"
          type="button"
          class="ag-ws-tool-btn"
          :class="{ 'is-active': isInspectorShown }"
          @click="toggleInspector"
        >
          <InfoCircleOutlined />
          <span>{{ t("TXT_CODE_f1b166e7") }}</span>
        </button>
      </div>
    </nav>

    <!-- Row 3: 2-Column Console + Live Telemetry Chart Stack -->
    <section
      v-if="mode === 'console' && terminalHook"
      class="ag-ws-body"
      :class="{ 'has-inspector': isWideDesktop && inspectorOpen }"
    >
      <div class="ag-ws-console-col">
        <TerminalCore
          v-if="hasInstancePermission('terminal', daemonId, instanceId)"
          :use-terminal-hook="terminalHook"
          :instance-id="instanceId"
          :daemon-id="daemonId"
          height="100%"
          fill-height
        >
          <template #chrome-center>
            <TerminalTopTags
              v-if="!(isWideDesktop && inspectorOpen)"
              variant="chrome"
              :info="activeInstanceInfo?.info"
              :is-stopped="isStopped"
            />
          </template>
        </TerminalCore>
        <a-alert
          v-else
          type="warning"
          show-icon
          :message="t('TXT_CODE_permission.forbiddenInstanceAction')"
        />
      </div>

      <Teleport to="body" :disabled="isWideDesktop">
        <div
          v-if="isInspectorShown"
          :class="isWideDesktop ? 'ag-ws-telemetry-host' : 'ag-ws-drawer-backdrop'"
          @click.self="!isWideDesktop && (mobileInspectorOpen = false)"
        >
          <aside class="ag-ws-telemetry-rail" :class="{ 'is-drawer': !isWideDesktop }">
            <div v-if="!isWideDesktop" class="ag-ws-drawer-head">
              <span class="ag-ws-metric-k">{{ t("TXT_CODE_f1b166e7") }}</span>
              <button
                type="button"
                class="ag-ws-drawer-close"
                aria-label="Close"
                @click="mobileInspectorOpen = false"
              >
                <CloseOutlined />
              </button>
            </div>

            <!-- 1. CPU Chart Card -->
            <section class="ag-ws-metric-card">
              <header class="ag-ws-metric-head">
                <span class="ag-ws-metric-k">{{ t("TXT_CODE_b862a158") }}</span>
                <strong class="ag-ws-metric-v ag-mono">{{ cpuDisplayText }}</strong>
              </header>
              <TelemetryAreaChart
                :series="[{ points: cpuHistory, color: '#4d8ef7' }]"
                :height="76"
              />
            </section>

            <!-- 2. Memory Chart Card -->
            <section class="ag-ws-metric-card">
              <header class="ag-ws-metric-head">
                <span class="ag-ws-metric-k">{{ t("TXT_CODE_593ee330") }}</span>
                <span class="ag-ws-metric-v ag-mono">
                  <template v-if="!isStopped && activeInstanceInfo?.info?.memoryUsage != null">
                    {{ formatMemory(activeInstanceInfo.info.memoryUsage) }}
                    <span v-if="activeInstanceInfo.info.memoryLimit" class="is-limit">
                      / {{ formatMemory(activeInstanceInfo.info.memoryLimit) }}
                    </span>
                  </template>
                  <template v-else>--</template>
                </span>
              </header>
              <TelemetryAreaChart
                :series="[{ points: memHistory, color: '#22b8cf' }]"
                :max="activeInstanceInfo?.info?.memoryLimit || undefined"
                :height="76"
              />
            </section>

            <!-- 3. Network Chart Card -->
            <section class="ag-ws-metric-card">
              <header class="ag-ws-metric-head">
                <span class="ag-ws-metric-k">{{ t("TXT_CODE_NETWORK_CURRENT") }}</span>
                <button
                  v-if="
                    !isStopped &&
                      (activeInstanceInfo?.info?.rxRate != null ||
                        activeInstanceInfo?.info?.txRate != null)
                  "
                  type="button"
                  class="ag-ws-metric-toggle ag-mono"
                  @click="useByteUnit = !useByteUnit"
                >
                  <span>↓{{ formatNetSpeed(activeInstanceInfo?.info?.rxRate) }}</span>
                  <span class="ag-ws-net-sep">/</span>
                  <span class="is-up">↑{{ formatNetSpeed(activeInstanceInfo?.info?.txRate) }}</span>
                </button>
                <span v-else class="ag-ws-metric-v ag-mono">--</span>
              </header>

              <div
                v-if="
                  !isStopped &&
                    (activeInstanceInfo?.info?.rxBytes != null ||
                      activeInstanceInfo?.info?.txBytes != null)
                "
                class="ag-ws-metric-sub ag-mono"
              >
                <span>↓{{ formatTraffic(activeInstanceInfo?.info?.rxBytes) }}</span>
                <span>·</span>
                <span>↑{{ formatTraffic(activeInstanceInfo?.info?.txBytes) }}</span>
              </div>

              <TelemetryAreaChart
                :series="[
                  { points: netRxHistory, color: '#4d8ef7' },
                  { points: netTxHistory, color: '#34d399' }
                ]"
                :height="76"
              />
            </section>

            <!-- 4. Disk Chart Card (when daemon reports storageUsage) -->
            <section
              v-if="
                !isStopped &&
                  activeInstanceInfo?.info?.storageUsage != null &&
                  activeInstanceInfo.info.storageUsage > 0
              "
              class="ag-ws-metric-card"
            >
              <header class="ag-ws-metric-head">
                <span class="ag-ws-metric-k">{{ t("TXT_CODE_DISK_USAGE") }}</span>
                <span class="ag-ws-metric-v ag-mono">
                  {{ formatMemory(activeInstanceInfo.info.storageUsage) }}
                  <span v-if="activeInstanceInfo.info.storageLimit" class="is-limit">
                    / {{ formatMemory(activeInstanceInfo.info.storageLimit) }}
                  </span>
                </span>
              </header>
              <TelemetryAreaChart
                :series="[{ points: diskHistory, color: '#a78bfa' }]"
                :max="activeInstanceInfo.info.storageLimit || undefined"
                :height="76"
              />
            </section>

            <!-- 5. Compact Runtime & Ports Card -->
            <section class="ag-ws-metric-card ag-ws-runtime-card">
              <dl class="ag-ws-specs">
                <div class="ag-ws-spec-row">
                  <dt>{{ stripColon(t("TXT_CODE_8b8e08a6")) }}</dt>
                  <dd class="ag-mono">
                    {{ parseTimestamp(activeInstanceInfo?.config.createDatetime) || "--" }}
                  </dd>
                </div>
                <div class="ag-ws-spec-row">
                  <dt>{{ stripColon(t("TXT_CODE_46f575ae")) }}</dt>
                  <dd class="ag-mono">
                    {{ parseTimestamp(activeInstanceInfo?.config.lastDatetime) || "--" }}
                  </dd>
                </div>
                <div
                  v-if="isDockerMode && activeInstanceInfo?.config.docker"
                  class="ag-ws-spec-row"
                >
                  <dt>{{ t("TXT_CODE_efcef926") }}</dt>
                  <dd class="ag-mono">
                    {{ activeInstanceInfo.config.docker.networkMode || "--" }}
                  </dd>
                </div>
              </dl>

              <div
                v-if="Number(activeInstanceInfo?.info?.allocatedPorts?.length) > 0"
                class="ag-ws-ports"
              >
                <span class="ag-ws-metric-k">{{ stripColon(t("TXT_CODE_2e4469f6")) }}</span>
                <div class="ag-ws-port-list">
                  <span
                    v-for="(item, index) in activeInstanceInfo?.info?.allocatedPorts"
                    :key="index"
                    class="ag-ws-port-chip"
                  >
                    <b>{{ item.protocol.toUpperCase() }}</b>
                    <span>{{ item.host }} → {{ item.container }}</span>
                  </span>
                </div>
              </div>
            </section>
          </aside>
        </div>
      </Teleport>
    </section>

    <!-- Mounted Instance Configuration Dialogs -->
    <TermConfig
      ref="terminalConfigDialog"
      :instance-info="activeInstanceInfo"
      :instance-id="instanceId"
      :daemon-id="daemonId"
      @update="refreshInstanceInfo"
    />
    <EventConfig
      ref="eventConfigDialog"
      :instance-info="activeInstanceInfo"
      :instance-id="instanceId"
      :daemon-id="daemonId"
      @update="refreshInstanceInfo"
    />
    <PingConfig
      ref="pingConfigDialog"
      :instance-info="activeInstanceInfo"
      :instance-id="instanceId"
      :daemon-id="daemonId"
      @update="refreshInstanceInfo"
    />
    <InstanceDetail
      ref="instanceDetailsDialog"
      :instance-info="activeInstanceInfo"
      :instance-id="instanceId"
      :daemon-id="daemonId"
      @update="refreshInstanceInfo"
    />
    <InstanceFundamentalDetail
      ref="instanceFundamentalDetailDialog"
      :instance-info="activeInstanceInfo"
      :instance-id="instanceId"
      :daemon-id="daemonId"
      @update="refreshInstanceInfo"
    />
    <RconSettings
      ref="rconSettingsDialog"
      :instance-info="activeInstanceInfo"
      :instance-id="instanceId"
      :daemon-id="daemonId"
      @update="refreshInstanceInfo"
    />
    <McPingSettings
      ref="mcSettingsDialog"
      :instance-info="activeInstanceInfo"
      :instance-id="instanceId"
      :daemon-id="daemonId"
      @update="refreshInstanceInfo"
    />
    <JavaManager
      ref="javaManagerDialog"
      :instance-info="activeInstanceInfo"
      :daemon-id="daemonId"
      :instance-id="instanceId"
      @update="refreshInstanceInfo"
    />
    <DockerInfo ref="DockerInfoDialog" :docker-info="activeInstanceInfo?.config.docker" />
  </div>
</template>

<style lang="scss" scoped>
.ag-workspace {
  text-align: left;

  &.is-subpage {
    margin-bottom: 18px;
  }
}

.ag-ws-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px 18px;
  flex-wrap: wrap;
  margin-bottom: 10px;
}

.ag-ws-head-left {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  min-width: 0;
  flex: 1 1 340px;
}

.ag-ws-back {
  width: 34px;
  height: 34px;
  margin-top: 2px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text-2);
  display: inline-grid;
  place-items: center;
  cursor: pointer;
  flex-shrink: 0;
  transition: all 0.16s ease;

  &:hover {
    border-color: var(--border-hover);
    background: var(--surface-solid);
    color: var(--text);
    transform: translateX(-2px);
  }
}

.ag-ws-head-stack {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}

.ag-ws-title-line {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  min-width: 0;
}

.ag-ws-title {
  margin: 0;
  color: var(--text);
  font-size: clamp(19px, 2.1vw, 22px);
  font-weight: 600;
  letter-spacing: -0.025em;
  line-height: 1.2;
  max-width: 440px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ag-status-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 2px 10px;
  border-radius: var(--radius-pill);
  background: var(--surface-soft);
  border: 1px solid var(--border);
  color: var(--text-2);
  font-size: 12px;
  font-weight: 550;

  &.is-running {
    background: color-mix(in srgb, var(--ok) 13%, transparent);
    border-color: color-mix(in srgb, var(--ok) 25%, transparent);
    color: var(--ok);
  }

  &.is-busy {
    background: color-mix(in srgb, var(--warn) 14%, transparent);
    border-color: color-mix(in srgb, var(--warn) 28%, transparent);
    color: var(--warn);
  }
}

.ag-status-dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: currentColor;
}

.ag-type-pill,
.ag-expiry-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 10px;
  border-radius: var(--radius-pill);
  background: var(--surface);
  border: 1px solid var(--border);
  color: var(--text-2);
  font-size: 12px;
  font-weight: 500;
}

.ag-expiry-pill {
  background: color-mix(in srgb, var(--ok) 10%, transparent);
  border-color: color-mix(in srgb, var(--ok) 22%, transparent);
  color: var(--ok);
}

.ag-ws-meta-strip {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 12px;
  color: var(--text-3);
  line-height: 1.4;
}

.ag-ws-meta-copy {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 5px;
  margin: 0 -5px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--text-2);
  font-size: 12px;
  cursor: pointer;
  transition:
    background-color 0.14s ease,
    color 0.14s ease;

  &:hover {
    background: var(--surface-soft);
    color: var(--text);
  }
}

.ag-ws-copy-ico {
  font-size: 11px;
  opacity: 0.65;
}

.ag-ws-meta-sep {
  opacity: 0.45;
  user-select: none;
}

.ag-ws-meta-img {
  max-width: 240px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--text-2);
}

.ag-ws-meta-link {
  padding: 0;
  border: none;
  background: transparent;
  color: var(--blue);
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;

  &:hover {
    text-decoration: underline;
  }
}

.ag-ws-meta-stat {
  color: var(--text-3);

  strong {
    font-weight: 550;
    color: var(--text-2);
  }
}

.ag-mono {
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
}

.ag-ws-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  flex-shrink: 0;
}

.ag-ws-nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  border-bottom: 1px solid var(--border);
  margin-bottom: 14px;
}

.ag-ws-tabs {
  display: flex;
  align-items: center;
  gap: 20px;
  min-width: 0;
  overflow-x: auto;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }
}

.ag-ws-tab {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 9px 2px 11px;
  margin-bottom: -1px;
  border: none;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: var(--text-3);
  font-family: inherit;
  font-size: 13.5px;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
  transition:
    color 0.16s ease,
    border-color 0.16s ease;

  &:hover {
    color: var(--text);
  }

  &.is-active {
    color: var(--text);
    font-weight: 600;
    border-bottom-color: var(--blue);
  }
}

.ag-ws-nav-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  padding-bottom: 6px;
  flex-shrink: 0;
}

.ag-ws-tool-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 12px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border);
  background: var(--surface);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  color: var(--text-2);
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.16s ease;

  &:hover,
  &.is-open {
    border-color: var(--border-hover);
    background: var(--surface-solid);
    color: var(--text);
  }

  &.is-active {
    border-color: var(--border-hover);
    background: var(--surface-solid);
    color: var(--text);

    .anticon {
      color: var(--blue);
    }
  }
}

.ag-ws-pop-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 8px 12px;
  border: none;
  border-radius: 12px;
  background: transparent;
  color: var(--text-2);
  font-family: inherit;
  font-size: 13px;
  text-align: left;
  cursor: pointer;
  transition: all 0.14s ease;

  &:hover {
    background: var(--surface-soft);
    color: var(--text);
  }
}

.ag-ws-pop-icon {
  font-size: 14px;
  opacity: 0.78;
}

.ag-ws-body {
  height: calc(100svh - 190px);
  min-height: 520px;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 14px;

  &.has-inspector {
    grid-template-columns: minmax(0, 1fr) 316px;
  }
}

.ag-ws-console-col {
  min-width: 0;
  min-height: 0;
  height: 100%;
}

.ag-ws-telemetry-host {
  min-width: 0;
  min-height: 0;
  height: 100%;
}

.ag-ws-telemetry-rail {
  height: 100%;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 12px;
  text-align: left;
  padding-right: 2px;
  scrollbar-width: thin;
  scrollbar-color: var(--border-hover) transparent;

  &::-webkit-scrollbar {
    width: 5px;
  }

  &::-webkit-scrollbar-track {
    background: transparent;
  }

  &::-webkit-scrollbar-thumb {
    border-radius: 999px;
    background: var(--border-hover);
  }

  &.is-drawer {
    width: min(348px, calc(100vw - 24px));
    height: 100%;
    padding: 16px;
    border-radius: var(--radius-surface);
    border: 1px solid var(--border);
    background: var(--surface-solid);
    box-shadow: 0 24px 64px rgba(0, 0, 0, 0.28);
  }
}

.ag-ws-drawer-backdrop {
  position: fixed;
  inset: 0;
  z-index: 120;
  padding: 16px;
  background: rgba(11, 12, 16, 0.42);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  display: flex;
  justify-content: flex-end;
}

.ag-ws-drawer-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--border);
}

.ag-ws-drawer-close {
  width: 28px;
  height: 28px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border);
  background: var(--surface-soft);
  color: var(--text-2);
  display: inline-grid;
  place-items: center;
  cursor: pointer;

  &:hover {
    color: var(--text);
    border-color: var(--border-hover);
  }
}

.ag-ws-metric-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 16px;
  padding: 14px 16px;
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  box-shadow: var(--shadow-card);
  display: flex;
  flex-direction: column;
  gap: 10px;
  flex-shrink: 0;
}

.ag-ws-metric-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.ag-ws-metric-k {
  font-size: 12px;
  font-weight: 550;
  color: var(--text-3);
}

.ag-ws-metric-v {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--text);
  text-align: right;

  .is-limit {
    color: var(--ok);
    font-weight: 500;
  }
}

.ag-ws-metric-toggle {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 1px 6px;
  margin: 0 -6px;
  border: none;
  border-radius: 6px;
  background: transparent;
  font-size: 13px;
  font-weight: 600;
  color: var(--text);
  cursor: pointer;
  transition: background-color 0.14s ease;

  &:hover {
    background: var(--surface-soft);
  }

  .ag-ws-net-sep {
    color: var(--text-3);
    font-weight: 400;
  }

  .is-up {
    color: var(--ok);
  }
}

.ag-ws-metric-sub {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  color: var(--text-3);
  margin-top: -6px;
}

.ag-ws-runtime-card {
  gap: 10px;
}

.ag-ws-specs {
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.ag-ws-spec-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  font-size: 12px;

  dt {
    margin: 0;
    color: var(--text-3);
    flex-shrink: 0;
  }

  dd {
    margin: 0;
    color: var(--text);
    text-align: right;
    min-width: 0;
  }
}

.ag-ws-ports {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-top: 6px;
  border-top: 1px solid var(--border);
}

.ag-ws-port-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.ag-ws-port-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 8px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: var(--surface-soft);
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--text-2);

  b {
    color: var(--ok);
  }
}

@media (max-width: 992px) {
  .ag-ws-body {
    height: calc(100svh - 240px);
    min-height: 420px;
  }
}
</style>
