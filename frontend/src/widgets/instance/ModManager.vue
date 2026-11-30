<script setup lang="ts">
import { useLayoutCardTools } from "@/hooks/useCardTools";
import { useInstanceInfo } from "@/hooks/useInstance";
import { useScreen } from "@/hooks/useScreen";
import type { LayoutCard } from "@/types";
import {
  ReloadOutlined,
  SearchOutlined,
  UploadOutlined
} from "@ant-design/icons-vue";
import { computed, onMounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import FileEditor from "./dialogs/FileEditor.vue";
import LocalModTable from "./mod-manager/LocalModTable.vue";
import ModConfigModal from "./mod-manager/ModConfigModal.vue";
import ModFloatingTools from "./mod-manager/ModFloatingTools.vue";
import ModVersionModal from "./mod-manager/ModVersionModal.vue";
import SearchModTable from "./mod-manager/SearchModTable.vue";

import { message } from "ant-design-vue";
import { throttle } from "lodash";
import { useDeferredTasks } from "./mod-manager/useDeferredTasks";
import { useLocalMods } from "./mod-manager/useLocalMods";
import { useModConfig } from "./mod-manager/useModConfig";
import { useModSearch } from "./mod-manager/useModSearch";
import { useModUpload } from "./mod-manager/useModUpload";
import { TAB_KEY_DOWNLOAD, TAB_KEY_MODS, TAB_KEY_PLUGINS } from "./mod-manager/tabs";

const props = defineProps<{
  card: LayoutCard;
}>();

const { t } = useI18n();
const { isPhone } = useScreen();
const { getMetaOrRouteValue } = useLayoutCardTools(props.card);
const instanceId = getMetaOrRouteValue("instanceId");
const daemonId = getMetaOrRouteValue("daemonId");

const { instanceInfo, isRunning: isInstanceRunning } = useInstanceInfo({
  instanceId,
  daemonId,
  autoRefresh: true
});

const activeKey = ref(TAB_KEY_MODS);
const headerSearchQuery = ref("");

const isWindows = computed(() => {
  const config = instanceInfo.value?.config;
  // 1. Check CRLF flag (2 is Windows)
  if (config?.crlf === 2) return true;
  // 2. Check CWD path format (if it starts with C:\ or contains backslash \, it's Windows)
  const cwd = config?.cwd || "";
  if (/^[a-zA-Z]:\\/.test(cwd) || cwd.includes("\\")) return true;
  return false;
});
const isRunning = computed(() => {
  const s = instanceInfo.value?.status;
  return s === 2 || s === 3;
});

// Remove debug logs
// watch([isWindows, isRunning], ([win, run]) => { ... });

const checkAndConfirm = async (
  type: string,
  name: string,
  data: any,
  immediateFn: () => Promise<void>
) => {
  if (isWindows.value && isRunning.value) {
    const { createVNode } = await import("vue");
    const { Modal, Button } = await import("ant-design-vue");
    const { ExclamationCircleOutlined } = await import("@ant-design/icons-vue");
    Modal.confirm({
      title: t("TXT_CODE_MOD_WIN_FILE_LOCK_TITLE"),
      icon: createVNode(ExclamationCircleOutlined),
      content: t("TXT_CODE_MOD_WIN_FILE_LOCK_DESC"),
      okText: t("TXT_CODE_MOD_ADD_TO_QUEUE"),
      cancelText: t("TXT_CODE_MOD_TRY_IMMEDIATELY"),
      closable: true,
      maskClosable: true,
      footer: createVNode(
        "div",
        {
          style: {
            marginTop: "24px",
            textAlign: "right",
            display: "flex",
            justifyContent: "flex-end",
            gap: "8px"
          }
        },
        [
          createVNode(
            Button,
            {
              onClick: () => {
                Modal.destroyAll();
              }
            },
            { default: () => t("TXT_CODE_a0451c97") }
          ),
          createVNode(
            Button,
            {
              danger: true,
              onClick: () => {
                Modal.destroyAll();
                immediateFn();
              }
            },
            { default: () => t("TXT_CODE_MOD_TRY_IMMEDIATELY") }
          ),
          createVNode(
            Button,
            {
              type: "primary",
              onClick: () => {
                Modal.destroyAll();
                addDeferredTask(type, name, data);
              }
            },
            { default: () => t("TXT_CODE_MOD_ADD_TO_QUEUE") }
          )
        ]
      )
    });
  } else {
    await immediateFn();
  }
};

const {
  deferredTasks,
  autoExecute,
  isExecuting,
  addDeferredTask,
  removeDeferredTask,
  executeDeferredTask,
  executeAllDeferredTasks
} = useDeferredTasks(instanceId!, daemonId!, async () => {
  await loadMods();
});

watch(
  () => isInstanceRunning.value,
  (running) => {
    if (!running) {
      // When the server stops, refresh the list immediately to get the latest status (file locks are released)
      loadMods();
    }
  }
);

const {
  loading,
  loadingExtra,
  mods,
  folders,
  loadMods: originalLoadMods,
  onToggle,
  onDelete,
  fileStatus,
  tablePagination
} = useLocalMods(instanceId!, daemonId!, checkAndConfirm, addDeferredTask);

const getCurrentFolder = () => {
  if (activeKey.value === TAB_KEY_MODS) return "mods";
  if (activeKey.value === TAB_KEY_PLUGINS) return "plugins";
  return undefined;
};

const loadMods = async (folder?: string) => {
  const targetFolder = folder !== undefined ? folder : getCurrentFolder();
  await originalLoadMods(targetFolder, headerSearchQuery.value);
};

const searchMods = throttle(() => {
  tablePagination.current = 1;
  loadMods();
}, 600);

watch(headerSearchQuery, searchMods);

const {
  searchFilters,
  searchLoading,
  searched,
  searchResults,
  searchTotal,
  searchPage,
  searchLimit,
  mcVersions,
  loaderOptions,
  loadMcVersions,
  onSearch,
  resetSearch,
  showVersions,
  onDownload,
  showVersionModal,
  selectedMod,
  versions,
  versionsLoading,
  formatDate
} = useModSearch(instanceId!, daemonId!, () => mods.value, loadMods, folders);

const openExternal = (mod: any) => {
  const { source, id, slug, name } = mod;
  const baseUrlMap: Record<string, string> = {
    Modrinth: `https://modrinth.com/project/${slug || id}`,
    CurseForge: `https://www.curseforge.com/projects/${id}`,
    SpigotMC: `https://www.spigotmc.org/resources/${id}`,
    MCMod: `https://www.mcmod.cn/class/${id}.html`
  };
  const url = baseUrlMap[source];
  if (!url) {
    message.error(t("TXT_CODE_8d2a42a2"));
  } else {
    window.open(url, "_blank");
  }
};

const handleDownload = async (version: any) => {
  const task = await onDownload(version);
  if (task) {
    await checkAndConfirm(task.type, task.name, task.data, task.immediateFn);
  }
};

const {
  opacity,
  handleDragover,
  handleDragleave,
  handleDrop,
  onUploadClick,
  onFileChange,
  fileInput
} = useModUpload(instanceId!, daemonId!, activeKey, loadMods);

const FileEditorDialog = ref();

const { showConfigModal, currentMod, configFiles, configLoading, openConfig, editFile } =
  useModConfig(instanceId!, daemonId!, FileEditorDialog);

const hasModsFolder = computed(() => folders.value.includes("mods"));
const hasPluginsFolder = computed(() => folders.value.includes("plugins"));

watch(
  [hasModsFolder, hasPluginsFolder, loading],
  ([hasMods, hasPlugins, isLoading]) => {
    if (isLoading) return;
    // If currently on a valid tab (Mod list, Plugin list, or Download page), do not auto-jump
    if (hasMods && activeKey.value === TAB_KEY_MODS) return;
    if (hasPlugins && activeKey.value === TAB_KEY_PLUGINS) return;
    if (activeKey.value === TAB_KEY_DOWNLOAD) return;

    // Only perform initial jump if the current tab is invalid (e.g., just entered the page or folder status changed)
    if (hasMods) {
      activeKey.value = TAB_KEY_MODS;
    } else if (hasPlugins) {
      activeKey.value = TAB_KEY_PLUGINS;
    } else {
      activeKey.value = TAB_KEY_DOWNLOAD;
    }
  },
  { immediate: true }
);

const filterBySearch = (list: any[]) => {
  const query = headerSearchQuery.value.trim().toLowerCase();
  if (!query) return list;
  return list.filter(
    (m) =>
      (m.name || "").toLowerCase().includes(query) || (m.file || "").toLowerCase().includes(query)
  );
};

const filteredMods = computed(() => {
  // Backend already filters by folder, just apply local search
  return filterBySearch(mods.value);
});

const filteredPlugins = computed(() => {
  // Backend already filters by folder, just apply local search
  return filterBySearch(mods.value);
});

const columns = computed(() => {
  const cols: any[] = [
    {
      title: "",
      key: "icon",
      dataIndex: "icon",
      width: isPhone.value ? 50 : 60,
      align: "center"
    },
    {
      title: t("TXT_CODE_NAME"),
      key: "name",
      dataIndex: "name",
      sorter: (a: any, b: any) => (a.name || "").localeCompare(b.name || "")
    }
  ];

  if (!isPhone.value) {
    cols.push(
      {
        title: t("TXT_CODE_VERSION"),
        key: "version",
        dataIndex: "version",
        width: 140
      },
      {
        title: t("TXT_CODE_STATUS"),
        key: "enabled",
        dataIndex: "enabled",
        width: 100,
        align: "center",
        sorter: (a: any, b: any) => (a.enabled === b.enabled ? 0 : a.enabled ? -1 : 1)
      }
    );
  }

  cols.push({
    title: t("TXT_CODE_OPERATE"),
    key: "action",
    dataIndex: "action",
    width: isPhone.value ? 90 : 160,
    align: "center"
  });

  return cols;
});

const searchColumns = computed(() => {
  const cols: any[] = [
    { title: "", key: "icon", dataIndex: "icon", width: isPhone.value ? 50 : 60, align: "center" },
    {
      title: t("TXT_CODE_NAME"),
      key: "name",
      dataIndex: "name"
    }
  ];

  if (!isPhone.value) {
    cols.push(
      {
        title: t("TXT_CODE_VERSION"),
        key: "version",
        dataIndex: "version",
        width: 160,
        align: "left"
      },
      {
        title: t("TXT_CODE_TYPE"),
        key: "type",
        dataIndex: "type",
        width: 100,
        align: "center"
      },
      {
        title: t("TXT_CODE_SOURCE"),
        key: "source",
        dataIndex: "source",
        width: 120,
        align: "center"
      }
    );
  }

  cols.push({
    title: t("TXT_CODE_OPERATE"),
    key: "action",
    dataIndex: "action",
    width: isPhone.value ? 90 : 120,
    align: "center"
  });

  return cols;
});

const handleTableChange = (pagination: any) => {
  if (
    tablePagination.current !== pagination.current ||
    tablePagination.pageSize !== pagination.pageSize
  ) {
    tablePagination.current = pagination.current;
    tablePagination.pageSize = pagination.pageSize;
    loadMods(getCurrentFolder());
  }
};

// Handle tab change event
const handleTabChange = (newKey: string | number) => {
  tablePagination.current = 1; // Reset to first page on tab change
  if (newKey === TAB_KEY_MODS || newKey === TAB_KEY_PLUGINS) {
    loadMods(newKey === TAB_KEY_MODS ? "mods" : "plugins");
  }
};

onMounted(async () => {
  loadMods(getCurrentFolder());
  loadMcVersions();
});
</script>

<template>
  <div class="ag-mod-page">
    <section class="ag-page-hero">
      <div class="ag-page-hero-lead">
        <h1 class="ag-page-title">{{ t("TXT_CODE_MOD_MANAGER") }}</h1>
      </div>

      <div class="ag-page-actions">
        <a-button
          v-if="activeKey === TAB_KEY_MODS || activeKey === TAB_KEY_PLUGINS"
          @click="onUploadClick"
        >
          <template #icon><upload-outlined /></template>
          {{ t("TXT_CODE_ae09d79d") }}
        </a-button>
        <a-button
          v-if="activeKey !== TAB_KEY_DOWNLOAD"
          type="primary"
          :loading="loading"
          @click="() => loadMods()"
        >
          <template #icon><reload-outlined /></template>
          {{ t("TXT_CODE_REFRESH") }}
        </a-button>
      </div>
    </section>

    <section class="ag-mod-toolbar">
      <div class="ag-seg-tabs" role="tablist">
        <button
          v-if="hasModsFolder"
          type="button"
          class="ag-seg-tab"
          :class="{ active: activeKey === TAB_KEY_MODS }"
          @click="
            () => {
              activeKey = TAB_KEY_MODS;
              handleTabChange(TAB_KEY_MODS);
            }
          "
        >
          <span>{{ t("TXT_CODE_MOD_LIST") }}</span>
          <span v-if="!loading && activeKey === TAB_KEY_MODS" class="ag-tab-count">
            {{ filteredMods.length }}
          </span>
        </button>

        <button
          v-if="hasPluginsFolder"
          type="button"
          class="ag-seg-tab"
          :class="{ active: activeKey === TAB_KEY_PLUGINS }"
          @click="
            () => {
              activeKey = TAB_KEY_PLUGINS;
              handleTabChange(TAB_KEY_PLUGINS);
            }
          "
        >
          <span>{{ t("TXT_CODE_PLUGIN_LIST") }}</span>
          <span v-if="!loading && activeKey === TAB_KEY_PLUGINS" class="ag-tab-count">
            {{ filteredPlugins.length }}
          </span>
        </button>

        <button
          type="button"
          class="ag-seg-tab"
          :class="{ active: activeKey === TAB_KEY_DOWNLOAD }"
          @click="
            () => {
              activeKey = TAB_KEY_DOWNLOAD;
              handleTabChange(TAB_KEY_DOWNLOAD);
            }
          "
        >
          <span>{{ t("TXT_CODE_25bf0004") }}</span>
        </button>
      </div>

      <div
        v-if="activeKey === TAB_KEY_MODS || activeKey === TAB_KEY_PLUGINS"
        class="ag-search-capsule"
      >
        <search-outlined class="ag-search-icon" />
        <input
          v-model="headerSearchQuery"
          type="text"
          :placeholder="t('TXT_CODE_SEARCH_PLACEHOLDER')"
        />
      </div>
    </section>

    <section
      class="ag-mod-surface"
      @dragover.prevent="handleDragover"
      @dragleave.prevent="handleDragleave"
      @drop.prevent="handleDrop"
    >
      <div v-if="opacity" class="ag-drag-mask">
        <upload-outlined style="font-size: 40px; color: var(--blue)" />
        <div class="ag-drag-text">{{ t("TXT_CODE_DRAG_TO_UPLOAD") }}</div>
      </div>

      <div v-if="isWindows && isRunning" class="ag-win-alert">
        <strong>{{ t("TXT_CODE_MOD_WIN_FILE_LOCK_TITLE") }}</strong>
        <p>{{ t("TXT_CODE_MOD_WIN_RUNNING_ALERT") }}</p>
      </div>

      <div v-if="hasModsFolder && activeKey === TAB_KEY_MODS">
        <LocalModTable
          :key="TAB_KEY_MODS"
          :loading="loading"
          :data-source="filteredMods"
          :columns="columns"
          :pagination="tablePagination"
          @change="handleTableChange"
          @toggle="onToggle"
          @delete="onDelete"
          @config="openConfig"
          @open-external="openExternal"
          @refresh="loadMods"
        />
      </div>

      <div v-else-if="hasPluginsFolder && activeKey === TAB_KEY_PLUGINS">
        <LocalModTable
          :key="TAB_KEY_PLUGINS"
          :loading="loading"
          :data-source="filteredPlugins"
          :columns="columns"
          :pagination="tablePagination"
          @change="handleTableChange"
          @toggle="onToggle"
          @delete="onDelete"
          @config="openConfig"
          @open-external="openExternal"
          @refresh="loadMods"
        />
      </div>

      <div v-else>
        <a-form layout="horizontal" :model="searchFilters" class="ag-mod-search-form">
          <a-row :gutter="isPhone ? [8, 8] : [14, 0]">
            <a-col :span="isPhone ? 24 : 4">
              <a-form-item>
                <a-input
                  v-model:value="searchFilters.query"
                  :placeholder="t('TXT_CODE_SEARCH_PLACEHOLDER')"
                  @press-enter="onSearch"
                />
              </a-form-item>
            </a-col>
            <a-col :span="isPhone ? 12 : 4">
              <a-form-item>
                <a-select v-model:value="searchFilters.source">
                  <a-select-option value="all">{{ t("TXT_CODE_9693b0e1") }}</a-select-option>
                  <a-select-option value="modrinth">Modrinth</a-select-option>
                  <a-select-option value="curseforge">CurseForge</a-select-option>
                  <a-select-option value="spigotmc">SpigotMC</a-select-option>
                </a-select>
              </a-form-item>
            </a-col>
            <a-col :span="isPhone ? 12 : 4">
              <a-form-item>
                <a-select
                  v-model:value="searchFilters.version"
                  show-search
                  allow-clear
                  :placeholder="t('TXT_CODE_743b4fe7')"
                >
                  <a-select-option value="">{{ t("TXT_CODE_2af87548") }}</a-select-option>
                  <a-select-option v-for="v in mcVersions" :key="v" :value="v">{{ v }}</a-select-option>
                </a-select>
              </a-form-item>
            </a-col>
            <a-col :span="isPhone ? 12 : 4">
              <a-form-item>
                <a-select v-model:value="searchFilters.type">
                  <a-select-option value="all">{{ t("TXT_CODE_cc4db8f0") }}</a-select-option>
                  <a-select-option value="mod">{{ t("TXT_CODE_MOD") }}</a-select-option>
                  <a-select-option value="plugin">{{ t("TXT_CODE_PLUGIN") }}</a-select-option>
                </a-select>
              </a-form-item>
            </a-col>
            <a-col :span="isPhone ? 12 : 4">
              <a-form-item>
                <a-select v-model:value="searchFilters.environment">
                  <a-select-option value="all">{{ t("TXT_CODE_74e77b4c") }}</a-select-option>
                  <a-select-option value="server">{{ t("TXT_CODE_SERVER") }}</a-select-option>
                  <a-select-option value="client">{{ t("TXT_CODE_CLIENT") }}</a-select-option>
                </a-select>
              </a-form-item>
            </a-col>
            <a-col :span="isPhone ? 12 : 4">
              <a-form-item>
                <a-select
                  v-model:value="searchFilters.loader"
                  show-search
                  allow-clear
                  :options="loaderOptions"
                  option-filter-prop="label"
                  style="width: 100%"
                  :placeholder="t('TXT_CODE_SELECT_LOADER')"
                />
              </a-form-item>
            </a-col>
          </a-row>
          <div class="flex gap-8 justify-end mb-14">
            <a-button type="primary" :loading="searchLoading" @click="onSearch">
              <template #icon><search-outlined /></template>
              {{ t("TXT_CODE_SEARCH") }}
            </a-button>
            <a-button @click="resetSearch">{{ t("TXT_CODE_880fedf7") }}</a-button>
          </div>
        </a-form>

        <SearchModTable
          :loading="searchLoading"
          :data-source="searchResults"
          :columns="searchColumns"
          :mods="mods"
          :pagination="{
            current: searchPage,
            pageSize: searchLimit,
            total: searchTotal,
            showSizeChanger: true,
            pageSizeOptions: ['10', '20', '50'],
            showTotal: (total: number) => t('TXT_CODE_TOTAL_ITEMS', { total })
          }"
          @change="(p: any) => onSearch(p.current, p.pageSize)"
          @show-versions="showVersions"
          @open-external="openExternal"
          @download="handleDownload"
        />
      </div>

      <ModVersionModal
        v-model:visible="showVersionModal"
        :selected-mod="selectedMod"
        :versions="versions"
        :versions-loading="versionsLoading"
        :search-filters="searchFilters"
        :mods="mods"
        @download="handleDownload"
      />

      <ModConfigModal
        v-model:visible="showConfigModal"
        :current-mod="currentMod"
        :config-files="configFiles"
        :config-loading="configLoading"
        @edit="editFile"
      />

      <FileEditor
        ref="FileEditorDialog"
        :daemon-id="daemonId!"
        :instance-id="instanceId!"
      />
    </section>

    <ModFloatingTools
      v-model:deferred-tasks="deferredTasks"
      v-model:auto-execute="autoExecute"
      :instance-id="instanceId!"
      :daemon-id="daemonId!"
      :file-status="fileStatus"
      :is-executing="isExecuting"
      @execute-task="executeDeferredTask"
      @execute-all="executeAllDeferredTasks"
      @remove-task="removeDeferredTask"
      @refresh="loadMods"
    />

    <input
      ref="fileInput"
      type="file"
      multiple
      style="display: none"
      accept=".jar,.zip"
      @change="onFileChange"
    />
  </div>
</template>

<style lang="scss" scoped>
.ag-mod-page {
  padding-top: 6px;
  padding-bottom: 40px;
  text-align: left;
}

.ag-page-hero {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  margin-bottom: 18px;
}

.ag-page-title {
  margin: 0;
  color: var(--text);
  font-size: clamp(26px, 2.8vw, 33px);
  font-weight: 550;
  letter-spacing: -0.04em;
  line-height: 1.1;
}

.ag-page-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.ag-mod-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 16px;
}

.ag-seg-tabs {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border);
  background: var(--surface);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  box-shadow: var(--shadow-card);
}

.ag-seg-tab {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 6px 15px;
  border: none;
  border-radius: var(--radius-pill);
  background: transparent;
  color: var(--text-2);
  font-family: inherit;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.16s ease;

  &:hover {
    color: var(--text);
  }

  &.active {
    background: var(--pill-bg);
    color: var(--pill-txt);
    font-weight: 600;

    .ag-tab-count {
      background: rgba(128, 128, 128, 0.25);
      color: inherit;
    }
  }
}

.ag-tab-count {
  padding: 1px 7px;
  border-radius: var(--radius-pill);
  background: var(--surface-soft);
  color: var(--text-2);
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 600;
}

.ag-search-capsule {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 38px;
  padding: 0 15px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border);
  background: var(--surface);
  box-shadow: var(--shadow-card);
  flex: 0 1 280px;
  min-width: 200px;

  &:focus-within {
    border-color: var(--border-hover);
    background: var(--surface-solid);
  }

  input {
    flex: 1;
    min-width: 0;
    border: none;
    outline: none;
    background: transparent;
    color: var(--text);
    font-family: inherit;
    font-size: 13px;

    &::placeholder {
      color: var(--text-3);
    }
  }
}

.ag-search-icon {
  color: var(--text-3);
  font-size: 13px;
}

.ag-mod-surface {
  position: relative;
  border-radius: var(--radius-surface);
  border: 1px solid var(--border);
  background: var(--surface);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  box-shadow: var(--shadow-card);
  padding: 20px 22px;
  overflow: hidden;
}

.ag-drag-mask {
  position: absolute;
  inset: 0;
  z-index: 100;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  background: var(--surface-soft);
  border: 2px dashed var(--blue);
  border-radius: var(--radius-surface);
  pointer-events: none;
}

.ag-drag-text {
  font-size: 15px;
  font-weight: 600;
  color: var(--blue);
}

.ag-win-alert {
  margin-bottom: 16px;
  padding: 12px 16px;
  border-radius: 16px;
  border: 1px solid color-mix(in srgb, var(--warn) 35%, transparent);
  background: color-mix(in srgb, var(--warn) 10%, transparent);

  strong {
    display: block;
    color: var(--warn);
    font-size: 13px;
    margin-bottom: 2px;
  }

  p {
    margin: 0;
    font-size: 12px;
    color: var(--text-2);
  }
}

.ag-mod-search-form {
  :deep(.ant-form-item) {
    margin-bottom: 12px;
  }
}

@media (max-width: 720px) {
  .ag-search-capsule {
    flex: 1 1 100%;
  }

  .ag-mod-surface {
    padding: 14px;
  }
}
</style>
