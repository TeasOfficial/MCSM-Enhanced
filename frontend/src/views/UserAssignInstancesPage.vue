<script setup lang="ts">
import AgPopover from "@/components/AgPopover.vue";
import InstancePermissionEditor from "@/components/InstancePermissionEditor.vue";
import { router } from "@/config/router";
import { t } from "@/lang/i18n";
import {
  remoteInstances,
  remoteNodeList,
  updateUserInstance,
  userInfoApiAdvanced
} from "@/services/apis";
import {
  computeNodeName,
  resolveStoredRemoteNode,
  SELECTED_REMOTE_STORAGE_KEY
} from "@/tools/nodes";
import { reportErrorMsg } from "@/tools/validator";
import type { NodeStatus } from "@/types";
import { INSTANCE_STATUS } from "@/types/const";
import {
  INSTANCE_PERMISSION_ALL,
  normalizeInstancePermissions,
  type InstancePermission,
  type UserInstance
} from "@/types/user";
import { SearchOutlined } from "@ant-design/icons-vue";
import { message } from "ant-design-vue";
import { throttle } from "lodash";
import { computed, onMounted, ref } from "vue";
import { useRoute } from "vue-router";

const route = useRoute();
const userUuid = computed(() => String(route.query.uuid ?? ""));

const nodePopoverRef = ref<InstanceType<typeof AgPopover>>();
const currentRemoteNode = ref<NodeStatus>();
const selectedItems = ref<UserInstance[]>([]);
const isSaving = ref(false);
const nonDockerWarningActive = ref(false);
const nonDockerWarningConfirmed = ref(false);
const permissionEditorOpen = ref(false);
const editingInstance = ref<UserInstance>();

const operationForm = ref({
  instanceName: "",
  currentPage: 1,
  pageSize: 20,
  status: ""
});

const { execute: getNodes, state: nodes } = remoteNodeList();
const { execute: getInstances, state: instances, isLoading } = remoteInstances();

const instancesList = computed<UserInstance[]>(() => {
  const newInstances: UserInstance[] = [];
  for (const instance of instances.value?.data || []) {
    newInstances.push({
      instanceUuid: instance.instanceUuid,
      daemonId: currentRemoteNode.value?.uuid ?? "",
      hostIp: `${currentRemoteNode.value?.ip}:${currentRemoteNode.value?.port}`,
      remarks: currentRemoteNode.value?.remarks,
      status: instance.status,
      nickname: instance.config.nickname,
      ie: instance.config.ie,
      oe: instance.config.oe,
      endTime: instance.config.endTime,
      lastDatetime: instance.config.lastDatetime,
      stopCommand: instance.config.stopCommand,
      processType: instance.config.processType,
      docker: instance.config.docker,
      info: instance.info
    });
  }
  return newInstances;
});

const nonDockerInstances = computed(() =>
  selectedItems.value.filter((inst) => inst?.processType !== "docker")
);

const statusOptions = computed(() => [
  { key: "", label: t("TXT_CODE_c48f6f64") },
  ...Object.entries(INSTANCE_STATUS).map(([k, v]) => ({ key: k, label: v }))
]);

const formatStatus = (status: number | string | undefined) => {
  const map = INSTANCE_STATUS as Record<string, string>;
  return map[String(status ?? "")] || String(status ?? "--");
};

const isRunningStatus = (status: number | string | undefined) => Number(status) === 3;

const isSelected = (item: UserInstance) =>
  selectedItems.value.some(
    (i) => i.instanceUuid === item.instanceUuid && i.daemonId === item.daemonId
  );

const toggleItem = (item: UserInstance) => {
  nonDockerWarningActive.value = false;
  nonDockerWarningConfirmed.value = false;
  if (isSelected(item)) {
    selectedItems.value = selectedItems.value.filter(
      (i) => !(i.instanceUuid === item.instanceUuid && i.daemonId === item.daemonId)
    );
  } else {
    selectedItems.value.push({
      ...item,
      permissions:
        item.permissions == null
          ? [...INSTANCE_PERMISSION_ALL]
          : normalizeInstancePermissions(item.permissions)
    });
  }
};

const permissionSummary = (item?: UserInstance) => {
  const permissions = normalizeInstancePermissions(item?.permissions);
  if (permissions.length === INSTANCE_PERMISSION_ALL.length) {
    return t("TXT_CODE_INSTANCE_PERMISSION_FULL");
  }
  if (permissions.length === 0) {
    return t("TXT_CODE_INSTANCE_PERMISSION_VIEW_ONLY");
  }
  return `${permissions.length} / ${INSTANCE_PERMISSION_ALL.length}`;
};

const openPermissionEditor = (item: UserInstance) => {
  if (!isSelected(item)) toggleItem(item);
  editingInstance.value =
    selectedItems.value.find(
      (selected) =>
        selected.daemonId === item.daemonId && selected.instanceUuid === item.instanceUuid
    ) || item;
  permissionEditorOpen.value = true;
};

const saveInstancePermissions = (permissions: InstancePermission[]) => {
  if (!editingInstance.value) return;
  const target = editingInstance.value;
  selectedItems.value = selectedItems.value.map((item) =>
    item.daemonId === target.daemonId && item.instanceUuid === target.instanceUuid
      ? { ...item, permissions: [...permissions] }
      : item
  );
};

const setSelectedPermissions = (permissions: InstancePermission[]) => {
  selectedItems.value = selectedItems.value.map((item) => ({
    ...item,
    permissions: [...permissions]
  }));
};

const clearAll = () => {
  selectedItems.value = [];
  nonDockerWarningActive.value = false;
  nonDockerWarningConfirmed.value = false;
};

const goBackToResources = () => {
  router.push({
    path: "/users/resources",
    query: {
      ...route.query,
      uuid: userUuid.value
    }
  });
};

const initUserAssigned = async () => {
  if (!userUuid.value) return;
  try {
    const rawUserInfo = (
      await userInfoApiAdvanced().execute({
        params: {
          uuid: userUuid.value,
          advanced: true
        },
        forceRequest: true
      })
    ).value;
    if (rawUserInfo?.instances) {
      selectedItems.value = rawUserInfo.instances.map((instance) => ({
        ...instance,
        permissions: normalizeInstancePermissions(instance.permissions)
      }));
    }
  } catch (err: any) {
    reportErrorMsg(err?.message || err);
  }
};

const initNodes = async () => {
  await getNodes();
  nodes?.value?.sort((a, b) => (a.available === b.available ? 0 : a.available ? -1 : 1));
  if (!nodes.value?.length) {
    return reportErrorMsg(t("TXT_CODE_e3d96a26"));
  }
  currentRemoteNode.value = resolveStoredRemoteNode(
    localStorage.getItem(SELECTED_REMOTE_STORAGE_KEY),
    nodes.value ?? []
  );
};

const initInstancesData = async () => {
  if (!currentRemoteNode.value) {
    await initNodes();
  }
  if (!currentRemoteNode.value?.uuid) return;
  try {
    await getInstances({
      params: {
        daemonId: currentRemoteNode.value.uuid,
        page: operationForm.value.currentPage,
        page_size: operationForm.value.pageSize,
        status: operationForm.value.status,
        instance_name: operationForm.value.instanceName.trim()
      }
    });
  } catch {
    reportErrorMsg(t("TXT_CODE_e109c091"));
  }
};

const handleQueryInstance = throttle(async () => {
  operationForm.value.currentPage = 1;
  await initInstancesData();
}, 400);

const handleStatusFilter = (status: string) => {
  operationForm.value.status = status;
  operationForm.value.currentPage = 1;
  initInstancesData();
};

const handleChangeNode = async (item: NodeStatus) => {
  if (!item.available) return;
  nodePopoverRef.value?.close();
  operationForm.value.currentPage = 1;
  currentRemoteNode.value = item;
  await initInstancesData();
  localStorage.setItem(SELECTED_REMOTE_STORAGE_KEY, JSON.stringify(item));
};

const toNodesPage = () => {
  nodePopoverRef.value?.close();
  router.push({ path: "/node" });
};

const handleSave = async () => {
  if (!userUuid.value) return;
  if (nonDockerInstances.value.length > 0 && !nonDockerWarningConfirmed.value) {
    nonDockerWarningActive.value = true;
    return;
  }
  isSaving.value = true;
  try {
    await updateUserInstance().execute({
      data: {
        config: {
          instances: selectedItems.value
        },
        uuid: userUuid.value
      }
    });
    message.success(t("TXT_CODE_d3de39b4"));
    goBackToResources();
  } catch (err: any) {
    reportErrorMsg(err?.message || err);
  } finally {
    isSaving.value = false;
  }
};

onMounted(async () => {
  await Promise.all([initUserAssigned(), initInstancesData()]);
});
</script>

<template>
  <main class="main-layout-container ag-assign-page">
    <div class="ag-step-nav">
      <button type="button" class="ag-back-pill" @click="goBackToResources">
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <line x1="19" y1="12" x2="5" y2="12" />
          <polyline points="12 19 5 12 12 5" />
        </svg>
        <span>{{ t("TXT_CODE_76d20724") }}</span>
      </button>
    </div>

    <section class="ag-page-hero">
      <div class="ag-page-hero-lead">
        <div class="ag-title-row">
          <h1 class="ag-page-title">{{ t("TXT_CODE_8145d25a") }}</h1>
          <span class="ag-count-pill">
            {{ t("TXT_CODE_379fa48a") }} {{ selectedItems.length }} {{ t("TXT_CODE_5cd3b4bd") }}
          </span>
        </div>
        <p class="ag-page-sub">{{ t("TXT_CODE_50697989") }}</p>
      </div>

      <div class="ag-page-actions">
        <a-button v-if="selectedItems.length > 0" @click="clearAll">
          {{ t("TXT_CODE_d258ec31") }}
        </a-button>
        <a-button @click="goBackToResources">
          {{ t("TXT_CODE_a0451c97") }}
        </a-button>
        <a-button type="primary" :loading="isSaving" @click="handleSave">
          {{ t("TXT_CODE_abfe9512") }}
        </a-button>
      </div>
    </section>

    <!-- Inline non-Docker security confirmation banner (no modal) -->
    <section v-if="nonDockerWarningActive && nonDockerInstances.length > 0" class="ag-warn-banner">
      <div class="ag-warn-banner-text">
        <strong>{{ t("TXT_CODE_dd78943e") }}</strong>
        <p>
          {{ t("TXT_CODE_57e86edb") }}
          {{ nonDockerInstances.map((i) => i.nickname).join(", ") }}
        </p>
        <label class="ag-warn-check">
          <input v-model="nonDockerWarningConfirmed" type="checkbox" />
          <span>{{ t("TXT_CODE_19f697f3") }}</span>
        </label>
      </div>
      <div class="ag-warn-banner-actions">
        <a-button
          type="primary"
          :disabled="!nonDockerWarningConfirmed"
          :loading="isSaving"
          @click="handleSave"
        >
          {{ t("TXT_CODE_abfe9512") }}
        </a-button>
      </div>
    </section>

    <section class="ag-toolbar">
      <div class="ag-toolbar-left">
        <AgPopover ref="nodePopoverRef" align="left" min-width="260px">
          <template #trigger>
            <button type="button" class="ag-node-trigger">
              <i
                class="ag-node-dot"
                :class="currentRemoteNode?.available !== false ? 'is-online' : 'is-offline'"
              />
              <span class="ag-node-label">
                {{
                  computeNodeName(
                    currentRemoteNode?.ip || "",
                    currentRemoteNode?.available || true,
                    currentRemoteNode?.remarks
                  )
                }}
              </span>
              <svg
                width="12"
                height="12"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2.2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </button>
          </template>

          <div class="ag-node-menu">
            <button
              v-for="item in nodes"
              :key="item.uuid"
              type="button"
              class="ag-node-option"
              :class="{
                active: currentRemoteNode?.uuid === item.uuid,
                disabled: !item.available
              }"
              :disabled="!item.available"
              @click="handleChangeNode(item)"
            >
              <i class="ag-node-dot" :class="item.available ? 'is-online' : 'is-offline'" />
              <div class="ag-node-option-text">
                <span class="ag-node-option-name">{{ item.remarks || item.ip }}</span>
                <span class="ag-node-option-addr">{{ item.ip }}:{{ item.port }}</span>
              </div>
            </button>
            <div class="ag-node-divider" />
            <button type="button" class="ag-node-option" @click="toNodesPage">
              <span class="ag-node-option-name">{{ t("TXT_CODE_28e53fed") }}</span>
            </button>
          </div>
        </AgPopover>

        <div class="ag-search-capsule">
          <SearchOutlined class="ag-search-icon" />
          <input
            v-model.trim="operationForm.instanceName"
            type="text"
            :placeholder="t('TXT_CODE_ce132192')"
            @keyup.enter="handleQueryInstance"
            @input="handleQueryInstance"
          />
        </div>
      </div>

      <div class="ag-status-pills">
        <button
          v-for="opt in statusOptions"
          :key="opt.key"
          type="button"
          class="ag-pill-btn"
          :class="{ active: operationForm.status === opt.key }"
          @click="handleStatusFilter(opt.key)"
        >
          {{ opt.label }}
        </button>
      </div>
    </section>

    <section v-if="selectedItems.length > 0" class="ag-selected-permissions">
      <div class="ag-selected-permissions-head">
        <strong>{{ t("TXT_CODE_511aea70") }}</strong>
        <div class="ag-selected-permission-presets">
          <a-button size="small" @click="setSelectedPermissions(INSTANCE_PERMISSION_ALL)">
            {{ t("TXT_CODE_INSTANCE_PERMISSION_FULL") }}
          </a-button>
          <a-button size="small" @click="setSelectedPermissions([])">
            {{ t("TXT_CODE_INSTANCE_PERMISSION_VIEW_ONLY") }}
          </a-button>
        </div>
      </div>
      <div class="ag-selected-permission-list">
        <div
          v-for="item in selectedItems"
          :key="`${item.daemonId}-${item.instanceUuid}`"
          class="ag-selected-permission-row"
        >
          <span class="ag-selected-permission-name">{{ item.nickname }}</span>
          <span class="ag-selected-permission-summary">{{ permissionSummary(item) }}</span>
          <a-button size="small" @click="openPermissionEditor(item)">
            {{ t("TXT_CODE_16853efe") }}
          </a-button>
        </div>
      </div>
    </section>

    <section class="ag-list-surface" :class="{ 'is-loading': isLoading }">
      <div v-if="instancesList.length === 0" class="ag-empty-state">
        {{ isLoading ? "..." : t("TXT_CODE_7356e569") }}
      </div>

      <template v-else>
        <div class="ag-list-head">
          <span>{{ t("TXT_CODE_f70badb9") }}</span>
          <span class="ag-col-status">{{ t("TXT_CODE_3d602459") }}</span>
          <span class="ag-col-safe">{{ t("TXT_CODE_201bc643") }} / Docker</span>
          <span class="ag-col-ops">{{ t("TXT_CODE_fe731dfc") }}</span>
        </div>

        <div
          v-for="record in instancesList"
          :key="record.instanceUuid"
          role="button"
          tabindex="0"
          class="ag-list-row"
          :class="{ 'is-selected': isSelected(record) }"
          @click="toggleItem(record)"
          @keydown.enter="toggleItem(record)"
          @keydown.space.prevent="toggleItem(record)"
        >
          <div class="ag-row-lead">
            <span class="ag-check-box" :class="{ checked: isSelected(record) }">
              <svg
                v-if="isSelected(record)"
                width="11"
                height="11"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="3"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </span>
            <div class="ag-row-name-wrap">
              <span class="ag-row-name">{{ record.nickname }}</span>
              <span class="ag-row-uuid">{{ record.instanceUuid.slice(0, 8) }}…</span>
            </div>
          </div>

          <div class="ag-col-status">
            <span class="ag-status-pill" :class="{ 'is-running': isRunningStatus(record.status) }">
              <i class="ag-status-dot" />
              {{ formatStatus(record.status) }}
            </span>
          </div>

          <div class="ag-col-safe">
            <span
              class="ag-safe-pill"
              :class="record.processType === 'docker' ? 'is-safe' : 'is-unsafe'"
            >
              {{
                record.processType === "docker" ? t("TXT_CODE_a3f13157") : t("TXT_CODE_201bc643")
              }}
            </span>
          </div>

          <div class="ag-col-ops">
            <span class="ag-permission-summary">{{ permissionSummary(record) }}</span>
            <button
              type="button"
              class="ag-permission-btn"
              @click.stop="openPermissionEditor(record)"
            >
              {{ t("TXT_CODE_16853efe") }}
            </button>
            <span class="ag-pick-action" :class="{ 'is-picked': isSelected(record) }">
              {{ isSelected(record) ? t("TXT_CODE_65fcbd09") : t("TXT_CODE_7b2c5414") }}
            </span>
          </div>
        </div>
      </template>
    </section>

    <div v-if="instances && instances.maxPage > 1" class="ag-page-pagination">
      <a-pagination
        v-model:current="operationForm.currentPage"
        v-model:pageSize="operationForm.pageSize"
        :total="instances.maxPage * operationForm.pageSize"
        :show-size-changer="false"
        @change="initInstancesData"
      />
    </div>

    <InstancePermissionEditor
      v-model:open="permissionEditorOpen"
      :permissions="editingInstance?.permissions"
      :title="editingInstance?.nickname"
      @save="saveInstancePermissions"
    />
  </main>
</template>

<style lang="scss" scoped>
.ag-assign-page {
  padding: 10px 1px 44px;
  text-align: left;
  animation: fadeIn 0.2s ease-out;
}

.ag-step-nav {
  margin-bottom: 14px;
}

.ag-back-pill {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 34px;
  padding: 0 14px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text-2);
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s ease;

  &:hover {
    border-color: var(--border-hover);
    color: var(--text);
    background: var(--surface-solid);
  }
}

.ag-page-hero {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px 24px;
  flex-wrap: wrap;
  margin-bottom: 22px;
}

.ag-page-hero-lead {
  flex: 1 1 320px;
  min-width: 0;
}

.ag-title-row {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.ag-page-title {
  margin: 0;
  color: var(--text);
  font-size: clamp(28px, 3vw, 34px);
  font-weight: 550;
  letter-spacing: -0.04em;
  line-height: 1.1;
}

.ag-count-pill {
  padding: 3px 12px;
  border-radius: var(--radius-pill);
  background: var(--surface-soft);
  border: 1px solid var(--border);
  color: var(--text-2);
  font-family: var(--font-mono);
  font-size: 12px;
  font-weight: 600;
}

.ag-page-sub {
  margin: 8px 0 0;
  color: var(--text-3);
  font-size: 13px;
}

.ag-page-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.ag-warn-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  padding: 16px 20px;
  margin-bottom: 18px;
  border-radius: 18px;
  border: 1px solid color-mix(in srgb, var(--warn) 38%, transparent);
  background: color-mix(in srgb, var(--warn) 10%, var(--surface));

  strong {
    display: block;
    color: var(--warn);
    font-size: 13.5px;
    margin-bottom: 4px;
  }

  p {
    margin: 0 0 10px;
    color: var(--text-2);
    font-size: 12.5px;
    line-height: 1.5;
  }
}

.ag-warn-check {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
  font-weight: 500;
  color: var(--text);
  cursor: pointer;

  input {
    width: 15px;
    height: 15px;
    accent-color: var(--pill-bg);
  }
}

.ag-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 18px;
}

.ag-toolbar-left {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  flex: 1 1 360px;
}

.ag-selected-permissions {
  margin-bottom: 18px;
  padding: 16px 18px;
  border: 1px solid var(--border);
  border-radius: 18px;
  background: var(--surface);
  box-shadow: var(--shadow-card);
}

.ag-selected-permissions-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}

.ag-selected-permission-presets {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.ag-selected-permission-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.ag-selected-permission-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 12px;
  padding: 8px 10px;
  border-radius: 12px;
  background: var(--surface-soft);
}

.ag-selected-permission-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--text);
  font-size: 13px;
  font-weight: 600;
}

.ag-selected-permission-summary {
  color: var(--text-3);
  font-family: var(--font-mono);
  font-size: 11.5px;
}

.ag-node-trigger {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 38px;
  padding: 0 15px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text);
  font-family: inherit;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  max-width: 280px;
  box-shadow: var(--shadow-card);
  transition: all 0.15s ease;

  &:hover {
    border-color: var(--border-hover);
    background: var(--surface-solid);
  }
}

.ag-node-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ag-node-dot {
  width: 7px;
  height: 7px;
  border-radius: 999px;
  flex-shrink: 0;

  &.is-online {
    background: var(--ok);
  }

  &.is-offline {
    background: var(--danger);
  }
}

.ag-node-menu {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.ag-node-option {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 8px 12px;
  border: none;
  border-radius: 12px;
  background: transparent;
  color: var(--text-2);
  font-family: inherit;
  font-size: 13px;
  text-align: left;
  cursor: pointer;
  transition:
    background-color 0.14s ease,
    color 0.14s ease;

  &:hover:not(:disabled) {
    background: var(--surface-soft);
    color: var(--text);
  }

  &.active {
    background: var(--surface-soft);
    color: var(--text);
    font-weight: 600;
  }

  &.disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
}

.ag-node-option-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.ag-node-option-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ag-node-option-addr {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--text-3);
}

.ag-node-divider {
  height: 1px;
  margin: 4px 8px;
  background: var(--border);
}

.ag-search-capsule {
  display: flex;
  align-items: center;
  gap: 9px;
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

.ag-status-pills {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.ag-pill-btn {
  padding: 7px 14px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text-2);
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s ease;

  &:hover {
    border-color: var(--border-hover);
    color: var(--text);
  }

  &.active {
    background: var(--pill-bg);
    border-color: var(--pill-bg);
    color: var(--pill-txt);
    font-weight: 600;
  }
}

.ag-list-surface {
  border-radius: var(--radius-surface);
  border: 1px solid var(--border);
  background: var(--surface);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  box-shadow: var(--shadow-card);
  overflow: hidden;
  transition: opacity 0.16s ease;

  &.is-loading {
    opacity: 0.6;
  }
}

.ag-empty-state {
  padding: 56px 24px;
  text-align: center;
  color: var(--text-3);
  font-size: 13.5px;
}

.ag-list-head,
.ag-list-row {
  display: grid;
  grid-template-columns: minmax(220px, 1.8fr) 130px 140px 100px;
  align-items: center;
  gap: 14px;
  padding: 0 24px;
  width: 100%;
  text-align: left;
}

.ag-list-head {
  height: 44px;
  font-size: 12px;
  font-weight: 550;
  color: var(--text-3);
  border-bottom: 1px solid var(--border);
}

.ag-list-row {
  min-height: 60px;
  padding-top: 12px;
  padding-bottom: 12px;
  border: none;
  border-bottom: 1px solid var(--border);
  background: transparent;
  color: var(--text);
  font-family: inherit;
  cursor: pointer;
  transition: background-color 0.14s ease;

  &:last-child {
    border-bottom: none;
  }

  &:hover {
    background: var(--surface-soft);
  }

  &.is-selected {
    background: color-mix(in srgb, var(--pill-bg) 5%, transparent);
  }
}

.ag-row-lead {
  display: flex;
  align-items: center;
  gap: 14px;
  min-width: 0;
}

.ag-check-box {
  width: 18px;
  height: 18px;
  border-radius: 6px;
  border: 1.5px solid var(--border-hover);
  display: inline-grid;
  place-items: center;
  flex-shrink: 0;
  color: var(--pill-txt);
  transition: all 0.14s ease;

  &.checked {
    background: var(--pill-bg);
    border-color: var(--pill-bg);
  }
}

.ag-row-name-wrap {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.ag-row-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ag-row-uuid {
  font-family: var(--font-mono);
  font-size: 11.5px;
  color: var(--text-3);
}

.ag-status-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 10px;
  border-radius: var(--radius-pill);
  background: var(--surface-soft);
  color: var(--text-2);
  font-size: 12px;
  font-weight: 500;

  &.is-running {
    background: color-mix(in srgb, var(--ok) 12%, transparent);
    color: var(--ok);
  }
}

.ag-status-dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: currentColor;
}

.ag-safe-pill {
  display: inline-flex;
  align-items: center;
  padding: 3px 10px;
  border-radius: var(--radius-pill);
  font-size: 12px;
  font-weight: 550;

  &.is-safe {
    background: color-mix(in srgb, var(--ok) 12%, transparent);
    color: var(--ok);
  }

  &.is-unsafe {
    background: color-mix(in srgb, var(--danger) 12%, transparent);
    color: var(--danger);
  }
}

.ag-col-ops {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

.ag-permission-summary {
  color: var(--text-3);
  font-family: var(--font-mono);
  font-size: 11.5px;
  white-space: nowrap;
}

.ag-permission-btn {
  padding: 5px 10px;
  border: 1px solid var(--border);
  border-radius: var(--radius-pill);
  background: transparent;
  color: var(--text-2);
  font-family: inherit;
  font-size: 11.5px;
  cursor: pointer;

  &:hover {
    border-color: var(--border-hover);
    color: var(--text);
    background: var(--surface-solid);
  }
}

.ag-pick-action {
  padding: 5px 14px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border);
  color: var(--text-2);
  font-size: 12px;
  font-weight: 500;

  &.is-picked {
    border-color: color-mix(in srgb, var(--danger) 35%, transparent);
    color: var(--danger);
  }
}

.ag-page-pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 20px;
}

@media (max-width: 760px) {
  .ag-list-head {
    display: none;
  }

  .ag-list-row {
    grid-template-columns: 1fr auto;
    padding: 14px 18px;
  }

  .ag-col-status,
  .ag-col-safe {
    display: none;
  }
}

@keyframes fadeIn {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}
</style>
