<script setup lang="ts">
import AgPopover from "@/components/AgPopover.vue";
import Sparkline from "@/components/Sparkline.vue";
import { ALL_DAEMON_MODE } from "@/config/const";
import { router } from "@/config/router";
import { useInstanceTagSearch, useInstanceTagTips } from "@/hooks/useInstanceTag";
import { t } from "@/lang/i18n";
import { remoteInstances, remoteInstancesGlobal, remoteNodeList } from "@/services/apis";
import {
  batchDelete,
  batchKill,
  batchRestart,
  batchStart,
  batchStop,
  getInstanceInfo
} from "@/services/apis/instance";
import { reportErrorMsg } from "@/tools/validator";
import type { AntColumnsType } from "@/types/ant";
import { INSTANCE_STATUS, INSTANCE_STATUS_CODE } from "@/types/const";
import type { LayoutCard } from "@/types/index";
import { AppstoreOutlined, InfoCircleOutlined } from "@ant-design/icons-vue";
import { Modal, notification } from "ant-design-vue";
import { throttle } from "lodash";
import { computed, h, onMounted, ref } from "vue";
import type { InstanceMoreDetail } from "../hooks/useInstance";
import { useInstanceMoreDetail } from "../hooks/useInstance";
import {
  computeNodeName,
  resolveStoredRemoteNode,
  SELECTED_REMOTE_STORAGE_KEY
} from "../tools/nodes";
import type { NodeStatus } from "../types/index";
import InstanceLine from "./instance/InstanceLine.vue";
import Shortcut from "./instance/Shortcut.vue";

defineProps<{
  card: LayoutCard;
}>();

const operationForm = ref({
  instanceName: "",
  currentPage: 1,
  pageSize: 20,
  status: ""
});

const currentRemoteNode = ref<NodeStatus>();
const isGlobalDaemonMode = computed(() => currentRemoteNode.value?.uuid === ALL_DAEMON_MODE);

const globalNode: NodeStatus = {
  uuid: ALL_DAEMON_MODE,
  ip: "",
  port: 0,
  available: true,
  remarks: ""
};

const { execute: getNodes, state: nodes, isLoading: loadingNodes } = remoteNodeList();
const { execute: getInstances, state: instances, isLoading: loadingInstance } = remoteInstances();
const isGlobalLoading = ref(true);
const { updateTagTips, tagTips } = useInstanceTagTips();
const {
  tags: selectedTags,
  setRefreshFn,
  selectTag,
  removeTag,
  isTagSelected,
  clearTags
} = useInstanceTagSearch();

const isLoading = computed(
  () => loadingNodes.value || loadingInstance.value || isGlobalLoading.value
);
const hasRemoteNodes = computed(() => Boolean(nodes.value?.length));

const instancesMoreInfo = computed(() => {
  const newInstances: InstanceMoreDetail[] = [];
  for (const instance of instances.value?.data || []) {
    const instanceMoreInfo = useInstanceMoreDetail(instance);
    newInstances.push(instanceMoreInfo);
  }
  return newInstances || [];
});

const viewMode = ref<"grid" | "list">("grid");

// The list API expects a string status code.
const setStatusFilter = (value: number | string) => {
  operationForm.value.status = String(value);
  handleQueryInstance();
};

const listRows = computed(() =>
  instancesMoreInfo.value.map((item) => ({
    daemonId: currentRemoteNode.value?.uuid,
    key: item.instanceUuid,
    name: item.config?.nickname || item.instanceUuid,
    inst: item
  }))
);

const totalCount = computed(() => instancesMoreInfo.value.length);
const runningCount = computed(
  () => instancesMoreInfo.value.filter((item) => item.moreInfo?.isRunning).length
);

const avgCpu = computed(() => {
  const values = instancesMoreInfo.value
    .map((item) => Number(item.info?.cpuUsage ?? NaN))
    .filter((value) => Number.isFinite(value));
  if (values.length === 0) return "0.0";
  return (values.reduce((a, b) => a + b, 0) / values.length).toFixed(1);
});

const memoryText = computed(() => {
  const used = instancesMoreInfo.value.reduce(
    (total, item) => total + Number(item.info?.memoryUsage ?? 0),
    0
  );
  const limit = instancesMoreInfo.value.reduce(
    (total, item) => total + Number(item.info?.memoryLimit ?? 0),
    0
  );
  const fmt = (bytes: number) => {
    if (bytes <= 0) return "0M";
    const gb = bytes / 1024 / 1024 / 1024;
    return gb >= 1 ? `${gb.toFixed(1)}G` : `${(bytes / 1024 / 1024).toFixed(0)}M`;
  };
  return limit > 0 ? `${fmt(used)} / ${fmt(limit)}` : fmt(used);
});

const nodeEyebrowText = computed(() => {
  if (isGlobalDaemonMode.value) return t("TXT_CODE_a60a421a");
  const node = currentRemoteNode.value;
  if (!node) return t("TXT_CODE_instance.node");
  const host = node.port ? `${node.ip}:${node.port}` : node.ip;
  const label = node.remarks?.trim();
  return label ? `${label} · ${host}` : host || t("TXT_CODE_instance.node");
});

const formatNodeHost = (node: NodeStatus) =>
  node.port ? `${node.ip}:${node.port}` : node.ip;

// How many trailing samples the telemetry sparklines show.
const TELEMETRY_SPARK_POINTS = 24;

const hasLatency = computed(() => Number(currentRemoteNode.value?.latency ?? 0) > 0);

const latencyText = computed(() =>
  hasLatency.value ? String(currentRemoteNode.value?.latency) : "—"
);

const latencySeries = computed(() =>
  (currentRemoteNode.value?.latencyChart ?? []).slice(-TELEMETRY_SPARK_POINTS)
);

const initNodes = async () => {
  await getNodes();
  nodes?.value?.sort((a, b) => (a.available === b.available ? 0 : a.available ? -1 : 1));
  if (nodes.value?.length === 0) {
    return reportErrorMsg(t("TXT_CODE_e3d96a26"));
  }
  currentRemoteNode.value = resolveStoredRemoteNode(
    localStorage.getItem(SELECTED_REMOTE_STORAGE_KEY),
    nodes.value ?? [],
    globalNode
  );
  if (currentRemoteNode.value) {
    localStorage.setItem(SELECTED_REMOTE_STORAGE_KEY, JSON.stringify(currentRemoteNode.value));
  }
};

const tableTreeData = ref<any[]>([]);

// The node list is panel-local and carries the panel->daemon latency samples
// used by the telemetry pills, so refresh it together with the instance data.
const syncNodeStatus = async () => {
  if (!currentRemoteNode.value || isGlobalDaemonMode.value) return;
  await getNodes();
  const fresh = nodes.value?.find((node) => node.uuid === currentRemoteNode.value?.uuid);
  if (!fresh) return;
  currentRemoteNode.value.latency = fresh.latency;
  currentRemoteNode.value.latencyChart = fresh.latencyChart;
};

const initInstancesData = async (resetPage?: boolean, daemonId?: string, instanceId?: string) => {
  try {
    selectedInstance.value = [];
    if (resetPage) operationForm.value.currentPage = 1;
    if (!currentRemoteNode.value) await initNodes();

    if (!isGlobalDaemonMode.value) {
      await syncNodeStatus();
      await getInstances({
        params: {
          page: operationForm.value.currentPage,
          page_size: operationForm.value.pageSize,
          status: operationForm.value.status,
          instance_name: operationForm.value.instanceName.trim(),
          tag: JSON.stringify(selectedTags.value),
          daemonId: currentRemoteNode.value?.uuid ?? ""
        }
      });
      updateTagTips(instances.value?.allTags || []);
      return;
    }

    updateTagTips([]);
    isGlobalLoading.value = true;
    if (daemonId && instanceId) {
      const { execute: getInfo, state: info } = getInstanceInfo();
      await getInfo({ params: { uuid: instanceId, daemonId } });
      if (!info.value) return;

      const targetNodeIndex = tableTreeData.value.findIndex((n) => n.key === daemonId);
      if (targetNodeIndex === -1) return;

      const targetChildIndex = tableTreeData.value[targetNodeIndex].children.findIndex(
        (c: any) => c.key === instanceId
      );
      if (targetChildIndex === -1) return;

      const d = useInstanceMoreDetail(info.value);
      tableTreeData.value[targetNodeIndex].children[targetChildIndex].inst = d;
      tableTreeData.value[targetNodeIndex].children[targetChildIndex].name =
        d.config?.nickname || d.instanceUuid;
      return;
    }

    const { execute: getGlobalInstances, state: globalInstances } = remoteInstancesGlobal();
    await getGlobalInstances({
      params: {
        page: 1,
        page_size: 10,
        status: operationForm.value.status,
        instance_name: operationForm.value.instanceName.trim()
      }
    });

    if (globalInstances.value) {
      const newTreeData = [];

      if (!nodes.value) return;
      for (const node of nodes.value) {
        const nodesDataMap = globalInstances.value;
        const item = nodesDataMap[node.uuid];

        let children: any[] = [];
        let nodeMaxPage = 1;
        let nodeCurrentPage = 1;
        if (item) {
          nodeMaxPage = item.maxPage || 1;
          nodeCurrentPage = item.page || 1;
          if (!item.instances) continue;

          children = item.instances.map((inst) => {
            const d = useInstanceMoreDetail(inst);
            return {
              daemonId: node.uuid,
              key: d.instanceUuid,
              name: d.config?.nickname || d.instanceUuid,
              inst: d
            };
          });

          if (nodeCurrentPage < nodeMaxPage) {
            children.push({
              isLoadMore: true,
              daemonId: node.uuid,
              key: `${node.uuid}-load-more`
            });
          }
        }

        newTreeData.push({
          key: node.uuid,
          name: computeNodeName(node.ip, node.available, node.remarks),
          node: node,
          maxPage: nodeMaxPage,
          nodeCurrentPage: nodeCurrentPage,
          children
        });
      }

      tableTreeData.value = newTreeData;
    }
  } catch (err) {
    return reportErrorMsg(t("TXT_CODE_e109c091"));
  } finally {
    isGlobalLoading.value = false;
  }
};

// Nodes with a "load more" request in flight.
const loadingMoreNodes = new Set<string>();

const loadMoreInstances = async (daemonId: string) => {
  if (loadingMoreNodes.has(daemonId)) return;
  const targetNodeIndex = tableTreeData.value.findIndex((n) => n.key === daemonId);
  if (targetNodeIndex === -1) return;
  const nodeData = tableTreeData.value[targetNodeIndex];

  const nextPage = (nodeData.nodeCurrentPage || 1) + 1;
  const { execute: getInstances, state: instances } = remoteInstances();
  loadingMoreNodes.add(daemonId);
  try {
    await getInstances({
      params: {
        page: nextPage,
        page_size: 10,
        status: operationForm.value.status,
        instance_name: operationForm.value.instanceName.trim(),
        tag: JSON.stringify(selectedTags.value),
        daemonId: daemonId
      }
    });
  } finally {
    loadingMoreNodes.delete(daemonId);
  }

  if (!instances.value) return;
  const existingKeys = new Set(nodeData.children.map((c: any) => c.key));
  const newChildren = instances.value.data
    .map((inst) => {
      const d = useInstanceMoreDetail(inst);
      return {
        daemonId: daemonId,
        key: d.instanceUuid,
        name: d.config?.nickname || d.instanceUuid,
        inst: d
      };
    })
    .filter((child) => !existingKeys.has(child.key));

  nodeData.children = nodeData.children.filter((c: any) => !c.isLoadMore);
  nodeData.children.push(...newChildren);

  nodeData.nodeCurrentPage = nextPage;
  nodeData.maxPage = instances.value.maxPage;

  if (nodeData.nodeCurrentPage < nodeData.maxPage) {
    nodeData.children.push({
      isLoadMore: true,
      daemonId: daemonId,
      key: `${daemonId}-load-more`
    });
  }
};

const handleQueryInstance = throttle(async () => {
  selectedInstance.value = [];
  await initInstancesData();
}, 600);

const clearSearch = () => {
  operationForm.value.instanceName = "";
  handleQueryInstance();
};

const resetInstanceFilters = async () => {
  operationForm.value.instanceName = "";
  operationForm.value.status = "";
  clearTags();
  await initInstancesData(true);
};

const toAppDetailPage = (daemonId: string, instanceId: string) => {
  router.push({
    path: `/instances/terminal`,
    query: {
      daemonId,
      instanceId
    }
  });
};

const handleChangeNode = async (item: NodeStatus, close?: () => void) => {
  close?.();
  try {
    currentRemoteNode.value = item;
    clearTags();
    selectedInstance.value = [];
    await initInstancesData(true);
    localStorage.setItem(SELECTED_REMOTE_STORAGE_KEY, JSON.stringify(item));
  } catch (err: any) {
    console.error(err.message);
  }
};

const toMarketPage = () => {
  const daemonId = currentRemoteNode.value?.uuid;
  router.push({
    path: "/market",
    query: daemonId ? { daemonId } : undefined
  });
};

const toNodesPage = (close?: () => void) => {
  close?.();
  router.push({
    path: "/node"
  });
};

const multipleMode = ref(false);
const selectedInstance = ref<InstanceMoreDetail[]>([]);

const instanceTableColumns: AntColumnsType[] = [
  { title: t("TXT_CODE_f70badb9"), dataIndex: "name", key: "name", width: 250, align: "left" },
  {
    title: t("TXT_CODE_759fb403"),
    dataIndex: "status",
    key: "status",
    width: 110,
    align: "center"
  },
  {
    title: t("TXT_CODE_67d68dd1"),
    dataIndex: "type",
    key: "type",
    width: 160,
    align: "center"
  },
  {
    title: t("TXT_CODE_e06fdab0"),
    dataIndex: "lastDatetime",
    key: "lastDatetime",
    width: 160,
    align: "center"
  },
  { title: t("TXT_CODE_b283e720"), dataIndex: "resources", key: "resources", align: "left" },
  {
    title: t("TXT_CODE_7e9727bd"),
    dataIndex: "players",
    key: "players",
    width: 100,
    align: "left"
  },
  {
    title: t("TXT_CODE_fe731dfc"),
    dataIndex: "actions",
    key: "actions",
    width: 200,
    align: "right"
  }
];

const findInstance = (item: InstanceMoreDetail) => {
  return selectedInstance.value.find((i) => i.instanceUuid === item.instanceUuid);
};

const selectInstance = (item: InstanceMoreDetail) => {
  if (findInstance(item)) {
    selectedInstance.value.splice(selectedInstance.value.indexOf(item), 1);
  } else {
    selectedInstance.value.push(item);
  }
};

const handleSelectInstance = (item: InstanceMoreDetail) => {
  if (multipleMode.value) {
    selectInstance(item);
  } else {
    toAppDetailPage(currentRemoteNode.value?.uuid || "", item.instanceUuid);
  }
};

const selectAllInstances = () => {
  selectedInstance.value = [];

  if (isGlobalDaemonMode.value) {
    for (const node of tableTreeData.value) {
      if (!node.children) continue;
      for (const child of node.children) {
        if (findInstance(child.inst)) continue;
        selectedInstance.value.push(child.inst);
      }
    }
  } else {
    for (const item of instancesMoreInfo.value) {
      if (findInstance(item)) continue;
      selectedInstance.value.push(item);
    }
  }
};

const exitMultipleMode = () => {
  multipleMode.value = false;
  selectedInstance.value = [];
};

const instanceOperations = [
  {
    title: t("TXT_CODE_57245e94"),
    danger: false,
    click: () => batchOperation("start")
  },
  {
    title: t("TXT_CODE_b1dedda3"),
    danger: false,
    click: () => batchOperation("stop")
  },
  {
    title: t("TXT_CODE_47dcfa5"),
    danger: false,
    click: () => batchOperation("restart")
  },
  {
    title: t("TXT_CODE_7b67813a"),
    danger: true,
    click: () => {
      batchOperation("kill");
    }
  },
  {
    title: t("TXT_CODE_ecbd7449"),
    danger: true,
    click: () => batchDeleteInstance(false)
  },
  {
    title: t("TXT_CODE_9ef27367"),
    danger: true,
    click: () => batchDeleteInstance(true)
  }
];

const runBatchOp = (item: (typeof instanceOperations)[number], close: () => void) => {
  close();
  item.click();
};

const batchOperation = async (actName: "start" | "stop" | "kill" | "restart") => {
  if (selectedInstance.value.length === 0) return reportErrorMsg(t("TXT_CODE_a0a77be5"));
  const operationMap = {
    start: async () => exec(batchStart().execute, t("TXT_CODE_2b5fd76e")),
    stop: async () => exec(batchStop().execute, t("TXT_CODE_4822a21")),
    kill: async () => exec(batchKill().execute, t("TXT_CODE_effefaab")),
    restart: async () => exec(batchRestart().execute, t("TXT_CODE_effefaab"))
  };

  const exec = async (fn: Function, msg: string) => {
    try {
      const state = await fn({
        data: selectedInstance.value.map((item) => ({
          instanceUuid: item.instanceUuid,
          daemonId: currentRemoteNode.value?.uuid ?? ""
        }))
      });
      if (state.value) {
        notification.success({
          message: msg,
          description: t("TXT_CODE_1514d08f")
        });
        exitMultipleMode();
        await initInstancesData();
      }
    } catch (err: any) {
      console.error(err);
      reportErrorMsg(err.message);
    }
  };

  operationMap[actName]();
};

const batchDeleteInstance = async (deleteFile: boolean) => {
  if (selectedInstance.value.length === 0) return reportErrorMsg(t("TXT_CODE_a0a77be5"));
  const { execute, state } = batchDelete();
  const uuids: string[] = [];
  const paths: string[] = [];
  for (const i of selectedInstance.value) {
    uuids.push(i.instanceUuid);
    if (i.config?.cwd) {
      paths.push(i.config.cwd);
    }
  }
  const confirmDeleteInstanceModal = Modal.confirm({
    title: t("TXT_CODE_2a3b0c17"),
    icon: h(InfoCircleOutlined),
    content: () =>
      h("div", {}, [
        h("p", {}, deleteFile ? t("TXT_CODE_18d2f8ae") : t("TXT_CODE_ac01315a")),
        paths.length > 1
          ? null
          : h("p", { style: "margin-top: 8px; color: var(--text-2);" }, [
              t("TXT_CODE_91d70059"),
              h("br"),
              paths.join()
            ])
      ]),
    okText: t("TXT_CODE_d507abff"),
    async onOk() {
      try {
        await execute({
          params: {
            daemonId: currentRemoteNode.value?.uuid ?? ""
          },
          data: {
            uuids: uuids,
            deleteFile: deleteFile
          }
        });
        if (state.value) {
          confirmDeleteInstanceModal.destroy();
          exitMultipleMode();
          notification.success({
            message: t("TXT_CODE_c3c06801"),
            description: t("TXT_CODE_50075e02")
          });
          await initInstancesData(true);
        }
      } catch (err: any) {
        console.error(err);
        reportErrorMsg(err.message);
      }
    },
    onCancel() {}
  });
};

const showPagination = computed(
  () =>
    Boolean(instances.value) &&
    !isGlobalDaemonMode.value &&
    ((instances.value?.maxPage ?? 0) > 1 || operationForm.value.pageSize !== 20)
);

onMounted(async () => {
  await initInstancesData();
  setRefreshFn(initInstancesData);
});
</script>

<template>
  <div class="ag-instances-page">
    <!-- Hero Editorial Header + Inline Telemetry Capsules -->
    <section class="ag-hero">
      <div class="ag-hero-left">
        <AgPopover align="left" min-width="290px">
          <template #trigger="{ open }">
            <button
              type="button"
              class="ag-eyebrow"
              :class="{ 'is-open': open }"
              :title="t('TXT_CODE_ag.switchNode')"
            >
              <span
                class="ag-dot"
                :class="currentRemoteNode?.available !== false ? 'run' : 'stop'"
              />
              <span class="ag-eyebrow-text">{{ nodeEyebrowText }}</span>
              <svg
                class="ag-chevron"
                :class="{ rotated: open }"
                width="12"
                height="12"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M4.5 6.2L8 9.7L11.5 6.2"
                  stroke="currentColor"
                  stroke-width="1.6"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
              </svg>
            </button>
          </template>

          <template #default="{ close }">
            <div class="ag-pop-section-label">{{ t("TXT_CODE_ag.switchNode") }}</div>

            <button
              type="button"
              class="ag-node-option"
              :class="{ selected: isGlobalDaemonMode }"
              @click="handleChangeNode(globalNode, close)"
            >
              <span class="ag-dot all" />
              <div class="ag-node-option-info">
                <div class="ag-node-option-name">{{ t("TXT_CODE_a60a421a") }}</div>
              </div>
              <span v-if="isGlobalDaemonMode" class="ag-node-check">✓</span>
            </button>

            <div class="ag-pop-sep" />

            <div class="ag-node-option-list">
              <button
                v-for="item in nodes"
                :key="item.uuid"
                type="button"
                class="ag-node-option"
                :class="{
                  selected: !isGlobalDaemonMode && currentRemoteNode?.uuid === item.uuid
                }"
                :disabled="!item.available"
                @click="handleChangeNode(item, close)"
              >
                <span class="ag-dot" :class="item.available ? 'run' : 'stop'" />
                <div class="ag-node-option-info">
                  <div class="ag-node-option-name">{{ item.remarks || item.ip }}</div>
                  <div class="ag-node-option-host">{{ formatNodeHost(item) }}</div>
                </div>
                <span v-if="item.available && Number(item.latency ?? 0) > 0" class="ag-node-lat">
                  {{ item.latency }}ms
                </span>
                <span
                  v-if="!isGlobalDaemonMode && currentRemoteNode?.uuid === item.uuid"
                  class="ag-node-check"
                >
                  ✓
                </span>
              </button>
            </div>

            <div class="ag-pop-sep" />

            <button type="button" class="ag-node-footer-btn" @click="toNodesPage(close)">
              <span>{{ t("TXT_CODE_28e53fed") }}</span>
              <span>→</span>
            </button>
          </template>
        </AgPopover>

        <h1 class="ag-hero-title">{{ card.title }}</h1>
      </div>

      <div v-if="!isGlobalDaemonMode" class="ag-telemetry">
        <div class="ag-t-pill">
          <span class="ag-dot run" />
          <span>{{ t("TXT_CODE_ag.online") }}</span>
          <strong>{{ runningCount }} / {{ totalCount }}</strong>
        </div>

        <div class="ag-t-pill">
          <span>CPU</span>
          <strong>{{ avgCpu }}%</strong>
        </div>

        <div class="ag-t-pill">
          <span>{{ t("TXT_CODE_ag.memoryShort") }}</span>
          <strong>{{ memoryText }}</strong>
        </div>

        <div class="ag-t-pill">
          <span>{{ t("TXT_CODE_ag.latency") }}</span>
          <strong :class="{ 'is-ok': hasLatency }">
            {{ latencyText }}<template v-if="hasLatency">ms</template>
          </strong>
          <Sparkline
            v-if="latencySeries.length >= 2"
            class="ag-t-spark"
            :points="latencySeries"
            :height="14"
            color="var(--ok)"
          />
        </div>
      </div>
    </section>

    <!-- Single-Row Weightless Search & Filter Capsule Bar -->
    <section class="ag-control-bar">
      <div class="ag-search">
        <svg
          class="ag-search-icon"
          width="15"
          height="15"
          viewBox="0 0 16 16"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="7.2" cy="7.2" r="4.8" stroke="currentColor" stroke-width="1.5" />
          <path
            d="M10.9 10.9L13.8 13.8"
            stroke="currentColor"
            stroke-width="1.5"
            stroke-linecap="round"
          />
        </svg>
        <input
          v-model.trim="operationForm.instanceName"
          type="text"
          :placeholder="t('TXT_CODE_ag.searchInstancesPlaceholder')"
          @input="handleQueryInstance"
          @keydown.enter="handleQueryInstance"
        />
        <button
          v-if="operationForm.instanceName"
          type="button"
          class="ag-search-clear"
          aria-label="Clear search"
          @click="clearSearch"
        >
          ✕
        </button>
      </div>

      <div class="ag-filters">
        <button
          type="button"
          class="ag-filter-pill"
          :class="{ active: operationForm.status === '' }"
          @click="setStatusFilter('')"
        >
          {{ t("TXT_CODE_instance.all") }}
        </button>
        <button
          type="button"
          class="ag-filter-pill"
          :class="{ active: operationForm.status === String(INSTANCE_STATUS_CODE.RUNNING) }"
          @click="setStatusFilter(INSTANCE_STATUS_CODE.RUNNING)"
        >
          {{ t(INSTANCE_STATUS[INSTANCE_STATUS_CODE.RUNNING]) }}
        </button>
        <button
          type="button"
          class="ag-filter-pill"
          :class="{ active: operationForm.status === String(INSTANCE_STATUS_CODE.STOPPED) }"
          @click="setStatusFilter(INSTANCE_STATUS_CODE.STOPPED)"
        >
          {{ t("TXT_CODE_instance.stopped") }}
        </button>

        <AgPopover
          v-if="!isGlobalDaemonMode && tagTips && tagTips.length > 0"
          align="right"
          min-width="250px"
        >
          <template #trigger="{ open }">
            <button
              type="button"
              class="ag-filter-pill"
              :class="{ active: selectedTags.length > 0, 'is-open': open }"
            >
              <span>{{ t("TXT_CODE_ag.tagsFilter") }}</span>
              <span v-if="selectedTags.length > 0" class="ag-tag-count">
                {{ selectedTags.length }}
              </span>
              <svg
                class="ag-chevron"
                :class="{ rotated: open }"
                width="11"
                height="11"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M4.5 6.2L8 9.7L11.5 6.2"
                  stroke="currentColor"
                  stroke-width="1.6"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
              </svg>
            </button>
          </template>
          <template #default>
            <div class="ag-tag-dropdown">
              <div class="ag-tag-dropdown-head">
                <span>{{ t("TXT_CODE_ag.tagsFilter") }}</span>
                <button
                  v-if="selectedTags.length > 0"
                  type="button"
                  class="ag-tag-clear-btn"
                  @click="clearTags"
                >
                  {{ t("TXT_CODE_7333c7f7") }}
                </button>
              </div>
              <div class="ag-tag-dropdown-list">
                <button
                  v-for="item in tagTips"
                  :key="item"
                  type="button"
                  class="ag-tag-option"
                  :class="{ selected: isTagSelected(item) }"
                  @click="isTagSelected(item) ? removeTag(item) : selectTag(item)"
                >
                  <span v-if="isTagSelected(item)" class="ag-tag-check">✓</span>
                  <span>{{ item }}</span>
                </button>
              </div>
            </div>
          </template>
        </AgPopover>

        <div v-if="!isGlobalDaemonMode" class="ag-view-pill" role="group">
          <button
            type="button"
            class="ag-view-btn"
            :class="{ active: viewMode === 'grid' }"
            :title="t('TXT_CODE_ag.viewGrid')"
            :aria-label="t('TXT_CODE_ag.viewGrid')"
            @click="viewMode = 'grid'"
          >
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <rect x="2.2" y="2.2" width="4.6" height="4.6" rx="1.2" stroke="currentColor" stroke-width="1.4" />
              <rect x="9.2" y="2.2" width="4.6" height="4.6" rx="1.2" stroke="currentColor" stroke-width="1.4" />
              <rect x="2.2" y="9.2" width="4.6" height="4.6" rx="1.2" stroke="currentColor" stroke-width="1.4" />
              <rect x="9.2" y="9.2" width="4.6" height="4.6" rx="1.2" stroke="currentColor" stroke-width="1.4" />
            </svg>
          </button>
          <button
            type="button"
            class="ag-view-btn"
            :class="{ active: viewMode === 'list' }"
            :title="t('TXT_CODE_ag.viewList')"
            :aria-label="t('TXT_CODE_ag.viewList')"
            @click="viewMode = 'list'"
          >
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M2.5 4.2H13.5M2.5 8H13.5M2.5 11.8H13.5"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
              />
            </svg>
          </button>
        </div>

        <button
          v-if="!isGlobalDaemonMode"
          type="button"
          class="ag-icon-pill"
          :class="{ active: multipleMode }"
          :title="t('TXT_CODE_5cb656b9')"
          :aria-label="t('TXT_CODE_5cb656b9')"
          @click="multipleMode ? exitMultipleMode() : (multipleMode = true)"
        >
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <rect x="2.5" y="2.5" width="11" height="11" rx="3" stroke="currentColor" stroke-width="1.4" />
            <path
              d="M5.5 8.1L7.3 9.9L10.7 6.3"
              stroke="currentColor"
              stroke-width="1.5"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
        </button>

        <button
          type="button"
          class="ag-icon-pill"
          :title="t('TXT_CODE_b76d94e0')"
          :aria-label="t('TXT_CODE_b76d94e0')"
          @click="handleQueryInstance"
        >
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path
              d="M13 8A5 5 0 1 1 11.4 4.3M13 2.8V5.6H10.2"
              stroke="currentColor"
              stroke-width="1.5"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
        </button>
      </div>
    </section>

    <!-- Batch Selection Floating Bar -->
    <section v-if="multipleMode && !isGlobalDaemonMode" class="ag-batch-bar">
      <span class="ag-batch-hint">
        {{ t("TXT_CODE_432cbc38") }} <strong>{{ selectedInstance.length }}</strong>
        {{ t("TXT_CODE_5cd3b4bd") }}
      </span>
      <div class="ag-batch-actions">
        <button
          v-if="instancesMoreInfo.length === selectedInstance.length && selectedInstance.length > 0"
          type="button"
          class="ag-filter-pill"
          @click="selectedInstance = []"
        >
          {{ t("TXT_CODE_df87c46d") }}
        </button>
        <button v-else type="button" class="ag-filter-pill" @click="selectAllInstances">
          {{ t("TXT_CODE_f466d7a") }}
        </button>

        <AgPopover align="right" min-width="180px">
          <template #trigger="{ open }">
            <button type="button" class="ag-filter-pill active">
              <span>{{ t("TXT_CODE_8fd8bfd3") }}</span>
              <svg
                class="ag-chevron"
                :class="{ rotated: open }"
                width="11"
                height="11"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M4.5 6.2L8 9.7L11.5 6.2"
                  stroke="currentColor"
                  stroke-width="1.6"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
              </svg>
            </button>
          </template>
          <template #default="{ close }">
            <button
              v-for="item in instanceOperations"
              :key="item.title"
              type="button"
              class="ag-pop-action-item"
              :class="{ danger: item.danger }"
              @click="runBatchOp(item, close)"
            >
              {{ item.title }}
            </button>
          </template>
        </AgPopover>

        <button type="button" class="ag-filter-pill" @click="exitMultipleMode">
          {{ t("TXT_CODE_5366af54") }}
        </button>
      </div>
    </section>

    <!-- Loading -->
    <div v-if="isLoading" class="ag-loading-wrap">
      <Loading />
    </div>

    <!-- Compact List View -->
    <section
      v-else-if="viewMode === 'list' && !isGlobalDaemonMode && instancesMoreInfo.length > 0"
      class="ag-list-surface"
    >
      <a-table
        :data-source="listRows"
        :columns="instanceTableColumns"
        :pagination="false"
        size="small"
        row-key="key"
        :scroll="{ x: 'max-content' }"
      >
        <template #bodyCell="{ column, record }">
          <InstanceLine
            v-if="!record.isLoadMore"
            :column="column"
            :record="record"
            :target-instance-info="record.inst"
            :target-daemon-id="record.daemonId"
            @refresh-list="
              (daemonId: string, instanceId: string) =>
                initInstancesData(false, daemonId, instanceId)
            "
          />
        </template>
      </a-table>
    </section>

    <!-- 3-Column Weightless Card Grid -->
    <section v-else-if="!isGlobalDaemonMode && instancesMoreInfo.length > 0" class="ag-grid">
      <Shortcut
        v-for="(item, index) in instancesMoreInfo"
        :key="item.instanceUuid"
        :class="{ selected: multipleMode && findInstance(item) }"
        :card="card"
        :target-instance-info="item"
        :target-daemon-id="currentRemoteNode?.uuid"
        :index="index"
        @click="handleSelectInstance(item)"
        @refresh-list="initInstancesData()"
      />
    </section>

    <!-- Global All-Nodes Tree Table -->
    <section v-else-if="isGlobalDaemonMode" class="ag-list-surface">
      <a-table
        :data-source="tableTreeData"
        :columns="instanceTableColumns"
        :pagination="false"
        size="small"
        row-key="key"
        :default-expand-all-rows="true"
        :scroll="{ x: 'max-content' }"
      >
        <template #headerCell="{ column }">
          <div v-if="column.key === 'name'" style="margin-left: 25px">
            {{ column.title }}
          </div>
          <div v-else-if="column.key === 'actions'" style="padding-right: 10px">
            {{ column.title }}
          </div>
          <div v-else>
            {{ column.title }}
          </div>
        </template>

        <template #bodyCell="{ column, record }">
          <template v-if="record.isLoadMore">
            <div
              v-if="column.key === 'name'"
              style="text-align: center; cursor: pointer; color: var(--blue)"
              @click="loadMoreInstances(record.daemonId)"
            >
              {{ t("TXT_CODE_101ef36f") }}
            </div>
          </template>
          <InstanceLine
            v-else
            :column="column"
            :record="record"
            :target-instance-info="record.inst"
            :target-daemon-id="record.daemonId"
            @refresh-list="
              (daemonId: string, instanceId: string) =>
                initInstancesData(false, daemonId, instanceId)
            "
          />
        </template>
      </a-table>
    </section>

    <!-- Empty State -->
    <section v-else-if="instancesMoreInfo.length === 0" class="instances-empty-col">
      <div class="instances-empty-panel">
        <div class="instances-empty-header">
          <div class="instances-empty-icon">
            <AppstoreOutlined />
          </div>
          <div>
            <h2>{{ t("TXT_CODE_INSTANCES_EMPTY_TITLE") }}</h2>
            <p>
              {{
                hasRemoteNodes
                  ? t("TXT_CODE_INSTANCES_EMPTY_NO_RESULT_DESC")
                  : t("TXT_CODE_INSTANCES_EMPTY_NO_NODE_DESC")
              }}
            </p>
          </div>
        </div>

        <div class="instances-empty-steps">
          <article class="instances-empty-step">
            <span>01</span>
            <h3>{{ t("TXT_CODE_INSTANCES_EMPTY_STEP_NODE") }}</h3>
            <p>{{ t("TXT_CODE_INSTANCES_EMPTY_STEP_NODE_DESC") }}</p>
          </article>
          <article class="instances-empty-step">
            <span>02</span>
            <h3>{{ t("TXT_CODE_INSTANCES_EMPTY_STEP_CREATE") }}</h3>
            <p>{{ t("TXT_CODE_INSTANCES_EMPTY_STEP_CREATE_DESC") }}</p>
          </article>
          <article class="instances-empty-step">
            <span>03</span>
            <h3>{{ t("TXT_CODE_INSTANCES_EMPTY_STEP_MANAGE") }}</h3>
            <p>{{ t("TXT_CODE_INSTANCES_EMPTY_STEP_MANAGE_DESC") }}</p>
          </article>
        </div>

        <div class="instances-empty-actions">
          <a-button v-if="!hasRemoteNodes" type="primary" @click="toNodesPage()">
            {{ t("TXT_CODE_INSTANCES_EMPTY_GO_NODES") }}
          </a-button>
          <a-button v-else type="primary" @click="toMarketPage">
            {{ t("TXT_CODE_INSTANCES_EMPTY_CREATE_APP") }}
          </a-button>
          <a-button @click="initInstancesData(true)">
            {{ t("TXT_CODE_INSTANCES_EMPTY_RECHECK") }}
          </a-button>
          <a-button v-if="hasRemoteNodes" @click="resetInstanceFilters">
            {{ t("TXT_CODE_INSTANCES_EMPTY_CLEAR_FILTERS") }}
          </a-button>
        </div>
      </div>
    </section>

    <!-- Bottom Pagination -->
    <div v-if="showPagination" class="ag-pagination">
      <a-pagination
        v-model:current="operationForm.currentPage"
        v-model:pageSize="operationForm.pageSize"
        :total="(instances?.maxPage || 0) * operationForm.pageSize"
        show-size-changer
        @change="initInstancesData()"
      />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.ag-instances-page {
  padding-top: 14px;
  padding-bottom: 40px;
  text-align: left;
}

/* ===== HERO EDITORIAL HEADER ===== */
.ag-hero {
  position: relative;
  z-index: 25;
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
  flex-wrap: wrap;
  margin-bottom: 24px;
}

.ag-hero-left {
  min-width: 0;
}

.ag-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  margin: 0 0 8px;
  padding: 5px 12px 5px 10px;
  border-radius: var(--radius-pill);
  border: 1px solid transparent;
  background: transparent;
  font-family: var(--font-mono);
  font-size: 11.5px;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.02em;
  color: var(--text-2);
  cursor: pointer;
  margin-left: -10px;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease,
    color 0.15s ease;

  &:hover,
  &.is-open {
    background: var(--surface);
    border-color: var(--border);
    color: var(--text);
  }
}

.ag-eyebrow-text {
  max-width: 360px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ag-chevron {
  opacity: 0.65;
  transition: transform 0.16s var(--motion-ease);

  &.rotated {
    transform: rotate(180deg);
  }
}

.ag-hero-title {
  margin: 0;
  color: var(--text);
  font-size: 35px;
  font-weight: 550;
  letter-spacing: -0.04em;
  line-height: 1.1;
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

  &.all {
    background: var(--blue);
  }

  &.stop {
    background: var(--text-3);
  }
}

/* ===== NODE SWITCHER POPOVER ===== */
.ag-pop-section-label {
  padding: 6px 12px 4px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--text-3);
}

.ag-pop-sep {
  height: 1px;
  margin: 5px 8px;
  background: var(--border);
}

.ag-node-option-list {
  max-height: 260px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.ag-node-option {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  border: none;
  border-radius: 13px;
  background: transparent;
  color: var(--text);
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  transition: background-color 0.14s ease;

  &:hover:not(:disabled) {
    background: var(--surface-soft);
  }

  &.selected {
    background: var(--surface-soft);
  }

  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
}

.ag-node-option-info {
  flex: 1;
  min-width: 0;
}

.ag-node-option-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ag-node-option-host {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--text-3);
  margin-top: 1px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ag-node-lat {
  padding: 2px 7px;
  border-radius: var(--radius-pill);
  background: color-mix(in srgb, var(--ok) 12%, transparent);
  color: var(--ok);
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  flex-shrink: 0;
}

.ag-node-check {
  font-family: var(--font-mono);
  font-size: 12px;
  font-weight: 700;
  color: var(--text);
  flex-shrink: 0;
}

.ag-node-footer-btn {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  border: none;
  border-radius: 13px;
  background: transparent;
  color: var(--text-2);
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  transition:
    background-color 0.14s ease,
    color 0.14s ease;

  &:hover {
    background: var(--surface-soft);
    color: var(--text);
  }
}

/* ===== FLOATING TELEMETRY CAPSULES ===== */
.ag-telemetry {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.ag-t-pill {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  padding: 9px 16px;
  border-radius: var(--radius-pill);
  background: var(--surface);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid var(--border);
  box-shadow: var(--shadow-card);
  font-size: 12.5px;
  color: var(--text-2);
  white-space: nowrap;

  strong {
    font-family: var(--font-mono);
    font-size: 13.5px;
    font-weight: 650;
    font-variant-numeric: tabular-nums;
    color: var(--text);

    &.is-ok {
      color: var(--ok);
    }
  }
}

.ag-t-spark {
  width: 44px !important;
  flex-shrink: 0;
}

/* ===== SINGLE-ROW LIGHT CONTROL BAR ===== */
.ag-control-bar {
  position: relative;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 22px;
}

.ag-search {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 16px;
  border-radius: var(--radius-pill);
  background: var(--surface);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid var(--border);
  box-shadow: var(--shadow-card);
  min-width: 280px;
  flex: 0 1 340px;
  transition:
    border-color 0.16s ease,
    box-shadow 0.16s ease;

  &:focus-within {
    border-color: var(--border-hover);
    box-shadow: var(--shadow-lift);
  }

  input {
    flex: 1;
    min-width: 0;
    background: transparent;
    border: none;
    outline: none;
    color: var(--text);
    font-family: inherit;
    font-size: 13.5px;

    &::placeholder {
      color: var(--text-3);
    }
  }
}

.ag-search-icon {
  color: var(--text-3);
  flex-shrink: 0;
}

.ag-search-clear {
  display: grid;
  place-items: center;
  width: 20px;
  height: 20px;
  border: none;
  border-radius: var(--radius-pill);
  background: var(--surface-soft);
  color: var(--text-3);
  font-size: 10px;
  cursor: pointer;

  &:hover {
    color: var(--text);
  }
}

.ag-filters {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.ag-filter-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 15px;
  border-radius: var(--radius-pill);
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 500;
  background: var(--surface);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border: 1px solid var(--border);
  color: var(--text-2);
  cursor: pointer;
  white-space: nowrap;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease,
    color 0.15s ease;

  &:hover,
  &.is-open {
    border-color: var(--border-hover);
    color: var(--text);
  }

  &.active {
    background: var(--pill-bg);
    color: var(--pill-txt);
    border-color: var(--pill-bg);
    font-weight: 600;
  }
}

.ag-tag-count {
  display: inline-grid;
  place-items: center;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: var(--radius-pill);
  background: color-mix(in srgb, var(--pill-txt) 20%, transparent);
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 650;
}

.ag-tag-dropdown {
  padding: 6px;
  max-width: 300px;
}

.ag-tag-dropdown-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
  padding: 0 4px;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--text-3);
}

.ag-tag-clear-btn {
  border: none;
  background: transparent;
  color: var(--danger);
  font-size: 11.5px;
  font-weight: 500;
  cursor: pointer;
}

.ag-tag-dropdown-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  max-height: 220px;
  overflow-y: auto;
}

.ag-tag-option {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 11px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border);
  background: var(--surface-soft);
  color: var(--text-2);
  font-family: inherit;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.14s ease;

  &:hover {
    border-color: var(--border-hover);
    color: var(--text);
  }

  &.selected {
    background: var(--pill-bg);
    border-color: var(--pill-bg);
    color: var(--pill-txt);
    font-weight: 600;
  }
}

.ag-tag-check {
  font-family: var(--font-mono);
  font-size: 11px;
}

.ag-view-pill {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 3px;
  border-radius: var(--radius-pill);
  background: var(--surface);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border: 1px solid var(--border);
}

.ag-view-btn {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border: none;
  border-radius: var(--radius-pill);
  background: transparent;
  color: var(--text-3);
  cursor: pointer;
  transition: all 0.14s ease;

  &:hover {
    color: var(--text);
  }

  &.active {
    background: var(--pill-bg);
    color: var(--pill-txt);
  }
}

.ag-icon-pill {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border);
  background: var(--surface);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  color: var(--text-2);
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
  }
}

/* ===== BATCH ACTION BAR ===== */
.ag-batch-bar {
  position: relative;
  z-index: 18;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 10px 16px;
  margin-bottom: 18px;
  border-radius: var(--radius-pill);
  background: var(--surface);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid var(--border);
  box-shadow: var(--shadow-card);
}

.ag-batch-hint {
  font-size: 12.5px;
  color: var(--text-2);

  strong {
    font-family: var(--font-mono);
    color: var(--text);
  }
}

.ag-batch-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.ag-pop-action-item {
  width: 100%;
  display: flex;
  align-items: center;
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

  &:hover {
    background: var(--surface-soft);
    color: var(--text);
  }

  &.danger {
    color: var(--danger);

    &:hover {
      background: color-mix(in srgb, var(--danger) 10%, transparent);
    }
  }
}

/* ===== 3-COLUMN WEIGHTLESS GRID ===== */
.ag-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

.ag-loading-wrap {
  padding: 48px 0;
}

/* ===== COMPACT LIST / TREE TABLE SURFACE ===== */
.ag-list-surface {
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: var(--radius-surface);
  background: var(--surface);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  box-shadow: var(--shadow-card);

  :deep(.ant-table) {
    background: transparent;
  }

  :deep(.ant-table-thead > tr > th) {
    height: 40px;
    border-bottom: 1px solid var(--border);
    background: var(--surface-soft);
    color: var(--text-3);
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }

  :deep(.ant-table-tbody > tr > td) {
    height: 52px;
    border-bottom: 1px solid var(--border);
  }

  :deep(.ant-table-tbody > tr:last-child > td) {
    border-bottom: 0;
  }

  :deep(.ant-table-tbody > tr:hover > td) {
    background: var(--surface-soft);
  }
}

.ag-pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 22px;
}

/* ===== EMPTY STATE ===== */
.instances-empty-col {
  display: flex;
  min-height: calc(100vh - 300px);
  align-items: center;
  justify-content: center;
}

.instances-empty-panel {
  width: min(100%, 960px);
  padding: 32px;
  border: 1px solid var(--border);
  border-radius: var(--radius-surface);
  background: var(--surface);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  box-shadow: var(--shadow-card);
}

.instances-empty-header {
  display: flex;
  align-items: flex-start;
  gap: 16px;
  margin-bottom: 26px;

  h2 {
    margin: 0 0 8px;
    color: var(--text);
    font-size: 22px;
    font-weight: 600;
    letter-spacing: -0.02em;
  }

  p {
    max-width: 720px;
    margin: 0;
    color: var(--text-2);
    font-size: 14px;
    line-height: 1.7;
  }
}

.instances-empty-icon {
  display: grid;
  width: 46px;
  height: 46px;
  flex: 0 0 auto;
  place-items: center;
  border-radius: 16px;
  background: var(--surface-soft);
  color: var(--text);
  font-size: 20px;
}

.instances-empty-steps {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
  margin-bottom: 26px;
}

.instances-empty-step {
  min-height: 128px;
  padding: 18px;
  border-radius: 18px;
  background: var(--surface-soft);

  > span {
    display: block;
    margin-bottom: 14px;
    color: var(--blue);
    font-family: var(--font-mono);
    font-size: 12.5px;
    font-weight: 650;
    letter-spacing: 0.06em;
  }

  h3 {
    margin: 0 0 8px;
    color: var(--text);
    font-size: 15px;
    font-weight: 600;
  }

  p {
    margin: 0;
    color: var(--text-2);
    font-size: 13px;
    line-height: 1.6;
  }
}

.instances-empty-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

@media (max-width: 1040px) {
  .ag-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 768px) {
  .instances-empty-panel {
    padding: 22px;
  }

  .instances-empty-steps {
    grid-template-columns: 1fr;
  }

  .instances-empty-step {
    min-height: 0;
  }
}

@media (max-width: 700px) {
  .ag-grid {
    grid-template-columns: 1fr;
  }

  .ag-hero-title {
    font-size: 28px;
  }

  .ag-search {
    min-width: 0;
    flex: 1 1 100%;
  }

  .ag-batch-bar {
    border-radius: 18px;
  }
}
</style>
