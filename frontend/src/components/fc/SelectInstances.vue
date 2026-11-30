<script setup lang="ts">
import AgPopover from "@/components/AgPopover.vue";
import { router } from "@/config/router";
import { t } from "@/lang/i18n";
import { remoteInstances, remoteNodeList } from "@/services/apis";
import {
  computeNodeName,
  resolveStoredRemoteNode,
  SELECTED_REMOTE_STORAGE_KEY
} from "@/tools/nodes";
import { reportErrorMsg } from "@/tools/validator";
import type { MountComponent, NodeStatus } from "@/types";
import type { AntColumnsType } from "@/types/ant";
import { INSTANCE_STATUS } from "@/types/const";
import type { UserInstance } from "@/types/user";
import { SearchOutlined } from "@ant-design/icons-vue";
import _, { throttle } from "lodash";
import { computed, onMounted, ref } from "vue";
import AppConfigProvider from "../AppConfigProvider.vue";

interface Props extends MountComponent {
  title: string;
  keyTitle?: string;
  valueTitle?: string;
  data: UserInstance[];
  columns?: AntColumnsType[];
}

const props = defineProps<Props>();

const open = ref(false);
const nodePopoverRef = ref<InstanceType<typeof AgPopover>>();

const cancel = async () => {
  open.value = false;
  if (props.destroyComponent) props.destroyComponent(1000);
};

const operationForm = ref({
  instanceName: "",
  currentPage: 1,
  pageSize: 10,
  status: ""
});

const currentRemoteNode = ref<NodeStatus>();

const { execute: getNodes, state: nodes } = remoteNodeList();
const { execute: getInstances, state: instances, isLoading } = remoteInstances();

const instancesList = computed(() => {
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
  try {
    await getInstances({
      params: {
        daemonId: currentRemoteNode.value?.uuid ?? "",
        page: operationForm.value.currentPage,
        page_size: operationForm.value.pageSize,
        status: operationForm.value.status,
        instance_name: operationForm.value.instanceName.trim()
      }
    });
  } catch (err) {
    return reportErrorMsg(t("TXT_CODE_e109c091"));
  }
};

const selectedItems = ref<UserInstance[]>(
  props.data instanceof Array ? _.cloneDeep(props.data) : []
);

const findItem = (item: UserInstance) => {
  return selectedItems.value.find((i) => i.instanceUuid === item.instanceUuid);
};

const toggleItem = (item: UserInstance) => {
  if (findItem(item)) {
    selectedItems.value = selectedItems.value.filter((i) => i.instanceUuid !== item.instanceUuid);
  } else {
    selectedItems.value.push(item);
  }
};

const clearAll = () => (selectedItems.value = []);

const submit = async () => {
  if (props.emitResult) props.emitResult(selectedItems.value);
  await cancel();
};

const handleQueryInstance = throttle(async () => {
  operationForm.value.currentPage = 1;
  await initInstancesData();
}, 400);

const handleChangeNode = async (item: NodeStatus) => {
  if (!item.available) return;
  try {
    nodePopoverRef.value?.close();
    operationForm.value.currentPage = 1;
    currentRemoteNode.value = item;
    await initInstancesData();
    localStorage.setItem(SELECTED_REMOTE_STORAGE_KEY, JSON.stringify(item));
  } catch (err: any) {
    console.error(err.message);
  }
};

const toNodesPage = () => {
  nodePopoverRef.value?.close();
  router.push({
    path: "/node"
  });
  cancel();
};

onMounted(async () => {
  open.value = true;
  await initInstancesData();
});
</script>

<template>
  <AppConfigProvider>
    <a-modal
      v-model:open="open"
      centered
      width="680px"
      :mask-closable="false"
      :title="props.title"
      @cancel="cancel"
    >
      <div class="ag-picker">
        <p class="ag-picker-sub">{{ t("TXT_CODE_50697989") }}</p>

        <div class="ag-picker-toolbar">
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

          <a-select
            v-model:value="operationForm.status"
            class="ag-status-select"
            @change="handleQueryInstance"
          >
            <a-select-option value="">{{ t("TXT_CODE_c48f6f64") }}</a-select-option>
            <a-select-option v-for="(p, i) in INSTANCE_STATUS" :key="i" :value="i">
              {{ p }}
            </a-select-option>
          </a-select>
        </div>

        <div class="ag-picker-meta">
          <span class="ag-selected-badge">
            {{ t("TXT_CODE_379fa48a") }} <b>{{ selectedItems.length }}</b>
            {{ t("TXT_CODE_5cd3b4bd") }}
          </span>
          <a-pagination
            v-if="instances && instances.maxPage > 1"
            v-model:current="operationForm.currentPage"
            v-model:pageSize="operationForm.pageSize"
            :total="instances.maxPage * operationForm.pageSize"
            size="small"
            :show-size-changer="false"
            @change="initInstancesData"
          />
        </div>

        <div class="ag-picker-list" :class="{ 'is-loading': isLoading }">
          <div v-if="instancesList.length === 0" class="ag-picker-empty">
            {{ isLoading ? "..." : t("TXT_CODE_7356e569") }}
          </div>

          <button
            v-for="record in instancesList"
            :key="record.instanceUuid"
            type="button"
            class="ag-picker-row"
            :class="{ 'is-selected': Boolean(findItem(record)) }"
            @click="toggleItem(record)"
          >
            <span class="ag-check-box" :class="{ checked: Boolean(findItem(record)) }">
              <svg
                v-if="findItem(record)"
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

            <span class="ag-row-name">{{ record.nickname }}</span>

            <span
              class="ag-safe-pill"
              :class="record.processType === 'docker' ? 'is-safe' : 'is-unsafe'"
            >
              {{ record.processType === "docker" ? t("TXT_CODE_a3f13157") : t("TXT_CODE_201bc643") }}
            </span>

            <span class="ag-pick-action" :class="{ 'is-picked': Boolean(findItem(record)) }">
              {{ findItem(record) ? t("TXT_CODE_65fcbd09") : t("TXT_CODE_7b2c5414") }}
            </span>
          </button>
        </div>
      </div>

      <template #footer>
        <div class="ag-picker-footer">
          <a-popconfirm
            v-if="selectedItems.length > 0"
            :title="t('TXT_CODE_647ea2ec')"
            @confirm="clearAll"
          >
            <a-button>{{ t("TXT_CODE_d258ec31") }}</a-button>
          </a-popconfirm>

          <div class="ag-picker-footer-right">
            <a-button @click="cancel">{{ t("TXT_CODE_a0451c97") }}</a-button>
            <a-button type="primary" @click="submit">{{ t("TXT_CODE_abfe9512") }}</a-button>
          </div>
        </div>
      </template>
    </a-modal>
  </AppConfigProvider>
</template>

<style lang="scss" scoped>
.ag-picker {
  display: flex;
  flex-direction: column;
  gap: 14px;
  text-align: left;
}

.ag-picker-sub {
  margin: 0;
  font-size: 13px;
  color: var(--text-3);
}

.ag-picker-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.ag-node-trigger {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 36px;
  padding: 0 14px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border);
  background: var(--surface-soft);
  color: var(--text);
  font-family: inherit;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  max-width: 240px;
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
  transition: background-color 0.14s ease, color 0.14s ease;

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
  gap: 8px;
  height: 36px;
  padding: 0 14px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border);
  background: var(--surface-soft);
  flex: 1 1 180px;
  min-width: 160px;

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

.ag-status-select {
  width: 108px;
}

.ag-picker-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 28px;
}

.ag-selected-badge {
  font-size: 12.5px;
  color: var(--text-2);

  b {
    font-family: var(--font-mono);
    color: var(--text);
  }
}

.ag-picker-list {
  border-radius: 18px;
  border: 1px solid var(--border);
  background: var(--surface);
  overflow: hidden;
  max-height: 360px;
  overflow-y: auto;
  transition: opacity 0.16s ease;

  &.is-loading {
    opacity: 0.6;
  }
}

.ag-picker-empty {
  padding: 36px 16px;
  text-align: center;
  color: var(--text-3);
  font-size: 13px;
}

.ag-picker-row {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 12px 16px;
  border: none;
  border-bottom: 1px solid var(--border);
  background: transparent;
  color: var(--text);
  font-family: inherit;
  text-align: left;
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

.ag-row-name {
  flex: 1;
  min-width: 0;
  font-size: 13.5px;
  font-weight: 550;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ag-safe-pill {
  padding: 2px 10px;
  border-radius: var(--radius-pill);
  font-size: 11.5px;
  font-weight: 550;
  flex-shrink: 0;

  &.is-safe {
    background: color-mix(in srgb, var(--ok) 12%, transparent);
    color: var(--ok);
  }

  &.is-unsafe {
    background: color-mix(in srgb, var(--danger) 12%, transparent);
    color: var(--danger);
  }
}

.ag-pick-action {
  padding: 4px 12px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border);
  color: var(--text-2);
  font-size: 12px;
  font-weight: 500;
  flex-shrink: 0;

  &.is-picked {
    border-color: color-mix(in srgb, var(--danger) 35%, transparent);
    color: var(--danger);
  }
}

.ag-picker-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.ag-picker-footer-right {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 8px;
}
</style>
