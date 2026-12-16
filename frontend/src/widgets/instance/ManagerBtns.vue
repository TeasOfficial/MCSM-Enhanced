<script setup lang="ts">
import { useAppRouters } from "@/hooks/useAppRouters";
import { useInstancePermission } from "@/hooks/useInstancePermission";
import {
  TYPE_MINECRAFT_JAVA,
  TYPE_MINECRAFT_MCDR,
  TYPE_STEAM_SERVER_UNIVERSAL,
  useInstanceInfo
} from "@/hooks/useInstance";
import { useServerConfig } from "@/hooks/useServerConfig";
import { t } from "@/lang/i18n";
import { modListApi } from "@/services/apis/modManager";
import { useAppStateStore } from "@/stores/useAppStateStore";
import type { LayoutCard } from "@/types";
import {
  AppstoreAddOutlined,
  BuildOutlined,
  CodeOutlined,
  ControlOutlined,
  DashboardOutlined,
  FieldTimeOutlined,
  FolderOpenOutlined,
  UsbOutlined,
  UsergroupDeleteOutlined
} from "@ant-design/icons-vue";

import { computed, ref, watch } from "vue";
import type { RouteLocationPathRaw } from "vue-router";
import { useLayoutCardTools } from "../../hooks/useCardTools";
import { arrayFilter } from "../../tools/array";
import EventConfig from "./dialogs/EventConfig.vue";
import InstanceDetail from "./dialogs/InstanceDetail.vue";
import InstanceFundamentalDetail from "./dialogs/InstanceFundamentalDetail.vue";
import JavaManager from "./dialogs/JavaManager.vue";
import McPingSettings from "./dialogs/McPingSettings.vue";
import PingConfig from "./dialogs/PingConfig.vue";
import RconSettings from "./dialogs/RconSettings.vue";
import TermConfig from "./dialogs/TermConfig.vue";

const terminalConfigDialog = ref<InstanceType<typeof TermConfig>>();
const rconSettingsDialog = ref<InstanceType<typeof RconSettings>>();
const mcSettingsDialog = ref<InstanceType<typeof McPingSettings>>();
const javaManagerDialog = ref<InstanceType<typeof JavaManager>>();
const eventConfigDialog = ref<InstanceType<typeof EventConfig>>();
const pingConfigDialog = ref<InstanceType<typeof PingConfig>>();
const instanceDetailsDialog = ref<InstanceType<typeof InstanceDetail>>();
const instanceFundamentalDetailDialog = ref<InstanceType<typeof InstanceFundamentalDetail>>();

const { toPage: toOtherPager } = useAppRouters();

const props = defineProps<{
  card: LayoutCard;
}>();

const { isAdmin, state } = useAppStateStore();
const { hasPermission: hasInstancePermission } = useInstancePermission();

const { getMetaOrRouteValue } = useLayoutCardTools(props.card);

const instanceId = getMetaOrRouteValue("instanceId");
const daemonId = getMetaOrRouteValue("daemonId");

const { instanceInfo, execute, isGlobalTerminal } = useInstanceInfo({
  instanceId,
  daemonId,
  autoRefresh: true
});

const { serverConfigFiles, refresh: refreshServerConfig } = useServerConfig();

const folders = ref<string[]>([]);
const foldersLoaded = ref(false);

const loadFolders = async () => {
  if (!instanceId || !daemonId) return;
  if (!hasInstancePermission("mods", daemonId, instanceId)) {
    folders.value = [];
    foldersLoaded.value = true;
    return;
  }
  try {
    const { execute } = modListApi();
    const res = await execute({
      params: {
        uuid: instanceId,
        daemonId: daemonId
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
  () => [instanceId, daemonId],
  () => {
    loadFolders();
  },
  { immediate: true }
);

const toPage = (params: RouteLocationPathRaw) => {
  if (!params.query) params.query = {};
  params.query = {
    ...params.query,
    instanceId,
    daemonId
  };
  toOtherPager(params);
};

const refreshInstanceInfo = async () => {
  await execute({
    params: {
      uuid: instanceId ?? "",
      daemonId: daemonId ?? ""
    },
    forceRequest: true
  });
};

const btns = computed(() => {
  if (!instanceInfo.value) return [];
  return arrayFilter([
    {
      title: t("TXT_CODE_d07742fe"),
      icon: ControlOutlined,
      condition: () => {
        return (
          !isGlobalTerminal.value &&
          !!serverConfigFiles.value &&
          serverConfigFiles.value?.length > 0 &&
          hasInstancePermission("config", daemonId, instanceId)
        );
      },
      click: (): void => {
        toPage({
          path: "/instances/terminal/serverConfig",
          query: {
            type: instanceInfo.value?.config.type
          }
        });
      }
    },
    {
      title: t("TXT_CODE_ae533703"),
      icon: FolderOpenOutlined,
      click: () => {
        toPage({ path: "/instances/terminal/files" });
      },
      condition: () =>
        (state.settings.canFileManager || isAdmin.value) &&
        hasInstancePermission("files", daemonId, instanceId)
    },
    {
      title: t("TXT_CODE_MOD_MANAGER"),
      icon: UsbOutlined,
      click: () => {
        toPage({ path: "/instances/terminal/mods" });
      },
      condition: () => {
        const type = instanceInfo.value?.config.type || "";
        // Narrow it down to Minecraft server types only (Java, Bedrock, MCDR)
        const isMC =
          type.startsWith("minecraft/java") ||
          type.startsWith("minecraft/bedrock") ||
          type === TYPE_MINECRAFT_MCDR;
        if (!isMC) return false;
        const hasPermission =
          (state.settings.canFileManager || isAdmin.value) &&
          hasInstancePermission("mods", daemonId, instanceId);
        if (!hasPermission) return false;
        if (!foldersLoaded.value) return false;
        return folders.value && folders.value.length > 0;
      }
    },

    {
      title: t("TXT_CODE_3fee13ed"),
      icon: BuildOutlined,
      click: () => {
        javaManagerDialog.value?.openDialog();
      },
      condition: () =>
        ((instanceInfo.value?.config.type.includes(TYPE_MINECRAFT_JAVA) &&
          instanceInfo.value?.config.processType === "general") ??
          false) &&
        hasInstancePermission("config", daemonId, instanceId)
    },
    {
      title: t("TXT_CODE_656a85d8"),
      icon: BuildOutlined,
      click: () => {
        rconSettingsDialog.value?.openDialog();
      },
      condition: () =>
        (instanceInfo.value?.config.type.includes(TYPE_STEAM_SERVER_UNIVERSAL) ?? false) &&
        hasInstancePermission("config", daemonId, instanceId)
    },

    {
      title: t("TXT_CODE_b7d026f8"),
      icon: FieldTimeOutlined,
      condition: () =>
        !isGlobalTerminal.value && hasInstancePermission("schedule", daemonId, instanceId),
      click: () => {
        toPage({
          path: "/instances/schedule",
          query: {
            instanceId,
            daemonId
          }
        });
      }
    },
    {
      title: t("TXT_CODE_d341127b"),
      icon: DashboardOutlined,
      condition: () => hasInstancePermission("config", daemonId, instanceId),
      click: () => {
        eventConfigDialog.value?.openDialog();
      }
    },
    {
      title: t("TXT_CODE_d23631cb"),
      icon: CodeOutlined,
      condition: () => hasInstancePermission("config", daemonId, instanceId),
      click: () => {
        terminalConfigDialog.value?.openDialog();
      }
    },
    {
      title: t("TXT_CODE_4f34fc28"),
      icon: AppstoreAddOutlined,
      condition: () => isAdmin.value,
      click: () => {
        instanceDetailsDialog.value?.openDialog();
      }
    },
    {
      title: t("TXT_CODE_40241d8e"),
      icon: UsergroupDeleteOutlined,
      click: () => {
        mcSettingsDialog.value?.openDialog();
      },
      condition: () =>
        ((instanceInfo.value?.config.type.includes(TYPE_MINECRAFT_JAVA) ||
          instanceInfo.value?.config.type === TYPE_MINECRAFT_MCDR) ??
          false) &&
        hasInstancePermission("config", daemonId, instanceId)
    },
    {
      title: t("TXT_CODE_4f34fc28"),
      icon: AppstoreAddOutlined,
      condition: () =>
        !isAdmin.value &&
        instanceInfo.value?.config.processType === "docker" &&
        !!state.settings?.allowChangeCmd &&
        hasInstancePermission("config", daemonId, instanceId),
      click: () => {
        instanceFundamentalDetailDialog.value?.openDialog();
      }
    }
  ]);
});

watch(instanceInfo, (cfg, oldCfg) => {
  if (cfg?.config?.type && instanceId && daemonId && cfg.config.type !== oldCfg?.config?.type) {
    refreshServerConfig(cfg.config.type, instanceId, daemonId);
  }
});
</script>

<template>
  <section class="ag-hub-card">
    <header class="ag-hub-head">
      <h3 class="ag-hub-title">{{ card.title }}</h3>
    </header>

    <div class="ag-hub-grid">
      <button
        v-for="item in btns"
        :key="item.title"
        type="button"
        class="ag-hub-tile"
        @click="item.click"
      >
        <span class="ag-hub-icon">
          <component :is="item.icon" />
        </span>
        <span class="ag-hub-label">{{ item.title }}</span>
        <span class="ag-hub-arrow" aria-hidden="true">→</span>
      </button>
    </div>
  </section>

  <TermConfig
    ref="terminalConfigDialog"
    :instance-info="instanceInfo"
    :instance-id="instanceId"
    :daemon-id="daemonId"
    @update="refreshInstanceInfo"
  />

  <EventConfig
    ref="eventConfigDialog"
    :instance-info="instanceInfo"
    :instance-id="instanceId"
    :daemon-id="daemonId"
    @update="refreshInstanceInfo"
  />

  <PingConfig
    ref="pingConfigDialog"
    :instance-info="instanceInfo"
    :instance-id="instanceId"
    :daemon-id="daemonId"
    @update="refreshInstanceInfo"
  />

  <InstanceDetail
    ref="instanceDetailsDialog"
    :instance-info="instanceInfo"
    :instance-id="instanceId"
    :daemon-id="daemonId"
    @update="refreshInstanceInfo"
  />

  <InstanceFundamentalDetail
    ref="instanceFundamentalDetailDialog"
    :instance-info="instanceInfo"
    :instance-id="instanceId"
    :daemon-id="daemonId"
    @update="refreshInstanceInfo"
  />

  <RconSettings
    ref="rconSettingsDialog"
    :instance-info="instanceInfo"
    :instance-id="instanceId"
    :daemon-id="daemonId"
    @update="refreshInstanceInfo"
  />

  <McPingSettings
    ref="mcSettingsDialog"
    :instance-info="instanceInfo"
    :instance-id="instanceId"
    :daemon-id="daemonId"
    @update="refreshInstanceInfo"
  />

  <JavaManager
    ref="javaManagerDialog"
    :instance-info="instanceInfo"
    :daemon-id="daemonId"
    :instance-id="instanceId"
    @update="refreshInstanceInfo"
  />
</template>

<style lang="scss" scoped>
.ag-hub-card {
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 22px 24px;
  border-radius: var(--radius-surface);
  border: 1px solid var(--border);
  background: var(--surface);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  box-shadow: var(--shadow-card);
  text-align: left;
}

.ag-hub-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.ag-hub-title {
  margin: 0;
  font-size: 15.5px;
  font-weight: 600;
  letter-spacing: -0.02em;
  color: var(--text);
}

.ag-hub-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(195px, 1fr));
  gap: 12px;
}

.ag-hub-tile {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  border-radius: 18px;
  border: 1px solid var(--border);
  background: var(--surface-soft);
  color: var(--text);
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  transition:
    transform 180ms var(--motion-ease),
    border-color 160ms ease,
    background-color 160ms ease,
    box-shadow 180ms ease;

  &:hover {
    transform: translateY(-2px);
    border-color: var(--border-hover);
    background: var(--surface-solid);
    box-shadow: var(--shadow-card);

    .ag-hub-icon {
      background: var(--pill-bg);
      color: var(--pill-txt);
    }

    .ag-hub-arrow {
      transform: translateX(3px);
      color: var(--text);
    }
  }
}

.ag-hub-icon {
  width: 36px;
  height: 36px;
  border-radius: var(--radius-pill);
  background: var(--surface-solid);
  border: 1px solid var(--border);
  color: var(--text-2);
  display: inline-grid;
  place-items: center;
  font-size: 15px;
  flex-shrink: 0;
  transition:
    background-color 160ms ease,
    color 160ms ease;
}

.ag-hub-label {
  flex: 1;
  min-width: 0;
  font-size: 13.5px;
  font-weight: 550;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ag-hub-arrow {
  color: var(--text-3);
  font-size: 13px;
  flex-shrink: 0;
  transition:
    transform 180ms var(--motion-ease),
    color 160ms ease;
}
</style>
