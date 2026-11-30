<script setup lang="ts">
import { ALL_DAEMON_MODE } from "@/config/const";
import { t } from "@/lang/i18n";
import type { LayoutCard } from "@/types/index";
import Sparkline from "@/components/Sparkline.vue";
import {
  AppstoreOutlined,
  BarsOutlined,
  CloseOutlined,
  DatabaseOutlined,
  DeleteOutlined,
  DownOutlined,
  FormOutlined,
  FrownOutlined,
  InfoCircleOutlined,
  PauseCircleOutlined,
  PlayCircleOutlined,
  RedoOutlined,
  SearchOutlined,
  WarningOutlined
} from "@ant-design/icons-vue";
import { computed, h, onMounted, ref } from "vue";

import { openMarketDialog } from "@/components/fc";
import { router } from "@/config/router";
import { useInstanceTagSearch, useInstanceTagTips } from "@/hooks/useInstanceTag";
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
import { Modal, notification } from "ant-design-vue";
import { throttle } from "lodash";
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
const runningPct = computed(() =>
  totalCount.value === 0 ? 0 : Math.round((runningCount.value / totalCount.value) * 100)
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
    if (bytes <= 0) return "0";
    const gb = bytes / 1024 / 1024 / 1024;
    return gb >= 1 ? gb.toFixed(1) + "G" : (bytes / 1024 / 1024).toFixed(0) + "M";
  };
  return limit > 0 ? `${fmt(used)}/${fmt(limit)}` : fmt(used);
});
const nodeLabel = computed(() =>
  isGlobalDaemonMode.value
    ? t("TXT_CODE_a60a421a")
    : computeNodeName(
        currentRemoteNode.value?.ip || "",
        currentRemoteNode.value?.available ?? true,
        currentRemoteNode.value?.remarks
      )
);

// How many trailing samples the telemetry sparklines show.
const TELEMETRY_SPARK_POINTS = 24;

const hasLatency = computed(() => Number(currentRemoteNode.value?.latency ?? 0) > 0);

const latencyText = computed(() =>
  hasLatency.value ? String(currentRemoteNode.value?.latency) : "—"
);

const latencySeries = computed(() =>
  (currentRemoteNode.value?.latencyChart ?? []).slice(-TELEMETRY_SPARK_POINTS)
);

// Each instance keeps its own capped CPU sample buffer on the daemon, so align
// the buffers from the right and average them per index.
const avgCpuSeries = computed<number[]>(() => {
  const charts = instancesMoreInfo.value
    .map((item) => item.info?.cpuMemChart)
    .filter(
      (chart): chart is { cpu: number; mem: number }[] => Array.isArray(chart) && chart.length > 0
    );
  if (charts.length === 0) return [];
  const length = Math.min(TELEMETRY_SPARK_POINTS, Math.min(...charts.map((c) => c.length)));
  const series: number[] = [];
  for (let index = 0; index < length; index++) {
    let sum = 0;
    for (const chart of charts) {
      sum += Number(chart[chart.length - length + index]?.cpu ?? 0);
    }
    series.push(sum / charts.length);
  }
  return series;
});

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
// used by the telemetry band, so refresh it together with the instance data.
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

// Nodes with a "load more" request in flight. The page number only advances after the
// request returns, so a second click in the meantime would fetch and append the same page.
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

const handleChangeNode = async (item: NodeStatus) => {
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
  openMarketDialog().catch(() => undefined);
};

const toNodesPage = () => {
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
    width: 100,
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
    icon: PlayCircleOutlined,
    click: () => batchOperation("start")
  },
  {
    title: t("TXT_CODE_b1dedda3"),
    icon: PauseCircleOutlined,
    click: () => batchOperation("stop")
  },
  {
    title: t("TXT_CODE_47dcfa5"),
    icon: RedoOutlined,
    click: () => batchOperation("restart")
  },
  {
    title: t("TXT_CODE_7b67813a"),
    icon: CloseOutlined,
    click: () => {
      batchOperation("kill");
    }
  },
  {
    title: t("TXT_CODE_ecbd7449"),
    icon: DeleteOutlined,
    click: () => batchDeleteInstance(false)
  },
  {
    title: t("TXT_CODE_9ef27367"),
    icon: WarningOutlined,
    click: () => batchDeleteInstance(true)
  }
];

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
          : h("p", { style: "margin-top: 8px; color: var(--text-secondary);" }, [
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

onMounted(async () => {
  await initInstancesData();
  setRefreshFn(initInstancesData);
});
</script>

<template>
  <div style="min-height: 100%" class="container">
    <a-row :gutter="[24, 24]" style="min-height: 100%">
      <a-col :span="24">
        <div class="ip-head">
          <div class="ip-title-wrap">
            <h1 class="ip-title">{{ card.title }}</h1>
            <div class="ip-meta">
              <span>{{ totalCount }} 个实例</span>
              <span class="ip-dot"></span>
              <span>{{ runningCount }} 个运行中</span>
              <span class="ip-dot"></span>
              <span>{{ nodeLabel }}</span>
            </div>
          </div>
          <div class="ip-actions">
            <template v-if="multipleMode && !isGlobalDaemonMode">
              <a-button @click="exitMultipleMode">
                {{ t("TXT_CODE_5366af54") }}
              </a-button>
              <a-button
                v-if="instancesMoreInfo.length === selectedInstance.length"
                @click="selectedInstance = []"
              >
                {{ t("TXT_CODE_df87c46d") }}
              </a-button>
              <a-button v-else @click="selectAllInstances">
                {{ t("TXT_CODE_f466d7a") }}
              </a-button>
              <a-dropdown>
                <template #overlay>
                  <a-menu>
                    <a-menu-item
                      v-for="item in instanceOperations"
                      :key="item.title"
                      @click="item.click"
                    >
                      <component :is="item.icon" />
                      {{ item.title }}
                    </a-menu-item>
                  </a-menu>
                </template>
                <a-button type="primary">
                  {{ t("TXT_CODE_8fd8bfd3") }}
                  <DownOutlined />
                </a-button>
              </a-dropdown>
              <a-button type="primary" :disabled="!currentRemoteNode?.available" @click="toMarketPage">
                {{ t("TXT_CODE_53408064") }}
              </a-button>
            </template>
            <template v-else>
              <a-button v-if="!isGlobalDaemonMode" @click="multipleMode = true">
                {{ t("TXT_CODE_5cb656b9") }}
              </a-button>
              <a-button @click="handleQueryInstance">{{ t("TXT_CODE_b76d94e0") }}</a-button>
              <a-button type="primary" :disabled="!currentRemoteNode?.available" @click="toMarketPage">
                {{ t("TXT_CODE_53408064") }}
              </a-button>
            </template>
          </div>
        </div>

        <div v-if="!isGlobalDaemonMode" class="ip-stats">
          <div class="ip-stat">
            <div class="ip-stat-k">{{ t("TXT_CODE_instance.running") }}</div>
            <div class="ip-stat-v">{{ runningCount }}<small>/ {{ totalCount }}</small></div>
            <div class="ip-stat-bar"><i :style="{ width: runningPct + '%' }"></i></div>
          </div>
          <div class="ip-stat">
            <div class="ip-stat-k">{{ t("TXT_CODE_instance.avgCpu") }}</div>
            <div class="ip-stat-v">{{ avgCpu }}<small>%</small></div>
            <Sparkline class="ip-stat-spark" :points="avgCpuSeries" />
          </div>
          <div class="ip-stat">
            <div class="ip-stat-k">{{ t("TXT_CODE_instance.memory") }}</div>
            <div class="ip-stat-v">{{ memoryText }}</div>
          </div>
          <div class="ip-stat">
            <div class="ip-stat-k">{{ t("TXT_CODE_instance.nodeLatency") }}</div>
            <div class="ip-stat-v">
              {{ latencyText }}<small v-if="hasLatency">ms</small>
            </div>
            <Sparkline
              class="ip-stat-spark"
              :points="latencySeries"
              color="var(--ok-color)"
            />
          </div>
        </div>

        <div class="ip-toolbar">
          <div class="ip-seg">
            <button
              class="ip-seg-btn"
              :class="{ on: operationForm.status === '' }"
              @click="setStatusFilter('')"
            >
              {{ t("TXT_CODE_instance.all") }}
            </button>
            <button
              class="ip-seg-btn"
              :class="{ on: operationForm.status === String(INSTANCE_STATUS_CODE.RUNNING) }"
              @click="setStatusFilter(INSTANCE_STATUS_CODE.RUNNING)"
            >
              {{ t(INSTANCE_STATUS[INSTANCE_STATUS_CODE.RUNNING]) }}
            </button>
            <button
              class="ip-seg-btn"
              :class="{ on: operationForm.status === String(INSTANCE_STATUS_CODE.STOPPED) }"
              @click="setStatusFilter(INSTANCE_STATUS_CODE.STOPPED)"
            >
              {{ t("TXT_CODE_instance.stopped") }}
            </button>
          </div>
          <a-input-group compact class="ip-search-group">
            <a-input
              v-model:value.trim="operationForm.instanceName"
              :placeholder="t('TXT_CODE_ce132192')"
              style="width: 230px"
              @press-enter="handleQueryInstance"
              @change="handleQueryInstance"
            >
              <template #suffix>
                <search-outlined />
              </template>
            </a-input>
          </a-input-group>

          <a-dropdown>
            <template #overlay>
              <a-menu>
                <a-menu-item :key="ALL_DAEMON_MODE" @click="handleChangeNode(globalNode)">
                  <AppstoreOutlined />
                  {{ t("TXT_CODE_a60a421a") }}
                </a-menu-item>
                <a-menu-divider />
                <a-menu-item
                  v-for="item in nodes"
                  :key="item.uuid"
                  :disabled="!item.available"
                  @click="handleChangeNode(item)"
                >
                  <DatabaseOutlined v-if="item.available" />
                  <FrownOutlined v-else />
                  {{ computeNodeName(item.ip, item.available, item.remarks) }}
                </a-menu-item>
                <a-menu-divider />
                <a-menu-item key="toNodesPage" @click="toNodesPage()">
                  <FormOutlined />
                  {{ t("TXT_CODE_28e53fed") }}
                </a-menu-item>
              </a-menu>
            </template>
            <a-button class="ip-node-btn">
              <DatabaseOutlined />
              <a-typography-text
                style="max-width: 150px"
                :ellipsis="{ ellipsis: true }"
                :content="nodeLabel"
              />
              <DownOutlined />
            </a-button>
          </a-dropdown>

          <div class="ip-view">
            <button
              class="ip-view-btn"
              :class="{ on: viewMode === 'grid' }"
              @click="viewMode = 'grid'"
            >
              <AppstoreOutlined />
            </button>
            <button
              class="ip-view-btn"
              :class="{ on: viewMode === 'list' }"
              @click="viewMode = 'list'"
            >
              <BarsOutlined />
            </button>
          </div>

          <div v-if="tagTips && tagTips?.length > 0" class="ip-chips">
            <a-tag
              v-if="selectedTags.length > 0"
              color="red"
              class="group-name-tag"
              @click="clearTags"
            >
              {{ t("TXT_CODE_7333c7f7") }}
            </a-tag>
            <a-tag
              v-for="item in tagTips"
              :key="item"
              class="group-name-tag"
              :class="{ 'group-name-tag-active': isTagSelected(item) }"
              @click="isTagSelected(item) ? removeTag(item) : selectTag(item)"
            >
              {{ item }}
            </a-tag>
          </div>

          <div class="ip-toolbar-right">
            <a-pagination
              v-if="instances && !isGlobalDaemonMode"
              v-model:current="operationForm.currentPage"
              v-model:pageSize="operationForm.pageSize"
              :total="(instances?.maxPage || 0) * operationForm.pageSize"
              show-size-changer
              @change="initInstancesData()"
            />
          </div>
        </div>

        <div v-if="multipleMode && !isGlobalDaemonMode" class="ip-multi-hint">
          {{ t("TXT_CODE_432cbc38") }}{{ selectedInstance?.length || 0 }}
          {{ t("TXT_CODE_5cd3b4bd") }}
        </div>
      </a-col>
      <a-col v-if="isLoading" :span="24">
        <Loading></Loading>
      </a-col>

      <a-col
        v-else-if="viewMode === 'list' && !isGlobalDaemonMode && instancesMoreInfo?.length > 0"
        :span="24"
      >
        <div class="ip-list">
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
              ></InstanceLine>
            </template>
          </a-table>
        </div>
      </a-col>

      <a-col
        v-else-if="!isGlobalDaemonMode && instancesMoreInfo?.length > 0"
        :span="24"
      >
        <a-row :gutter="[16, 16]">
          <fade-up-animation>
            <a-col
              v-for="(item, index) in instancesMoreInfo"
              :key="item.instanceUuid"
              :span="24"
              :xl="8"
              :lg="8"
              :sm="12"
            >
              <Shortcut
                class="instance-card"
                :class="{ selected: multipleMode && findInstance(item) }"
                style="height: 100%"
                :card="card"
                :target-instance-info="item"
                :target-daemon-id="currentRemoteNode?.uuid"
                :index="index"
                @click="handleSelectInstance(item)"
                @refresh-list="initInstancesData()"
              />
            </a-col>
          </fade-up-animation>
        </a-row>
      </a-col>

      <a-col v-else-if="isGlobalDaemonMode" :span="24">
        <fade-up-animation>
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
                  style="text-align: center; cursor: pointer; color: var(--accent-color)"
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
              ></InstanceLine>
            </template>
          </a-table>
        </fade-up-animation>
      </a-col>

      <a-col
        v-else-if="instancesMoreInfo?.length === 0"
        :span="24"
        class="instances-empty-col"
      >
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
            <a-button v-if="!hasRemoteNodes" type="primary" @click="toNodesPage">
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
      </a-col>
    </a-row>
  </div>
</template>

<style lang="scss" scoped>
.search-input {
  transition: all 0.6s;
  text-align: center;
  width: 80%;
}

@media (max-width: 992px) {
  .search-input {
    transition: all 0.4s;
    text-align: center;
    width: 100% !important;
  }
}

.search-input:hover {
  width: 100%;
}

.instances-tag-container {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  margin-right: -4px;
  margin-left: -4px;
  max-height: 114px;
  overflow-y: auto;

  .group-name-tag {
    background-color: var(--surface-muted);
    margin: 4px;
    padding: 4px 8px;
    cursor: pointer;
    transition: all 0.3s;
    &:hover {
      border-color: var(--border-strong);
    }
  }

  .group-name-tag-active {
    background-color: var(--color-green-1) !important;
    border-color: var(--color-green-3);
    color: var(--color-green-7);
  }
}

.instances-empty-col {
  display: flex;
  min-height: calc(100vh - 260px);
  align-items: center;
  justify-content: center;
}

.instances-empty-panel {
  width: min(100%, 980px);
  padding: 32px;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-surface);
  background: var(--surface-color);
}

.instances-empty-header {
  display: flex;
  align-items: flex-start;
  gap: 16px;
  margin-bottom: 26px;

  h2 {
    margin: 0 0 8px;
    color: var(--text-color);
    font-size: 22px;
  }

  p {
    max-width: 720px;
    margin: 0;
    color: var(--text-secondary);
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
  border-radius: var(--radius-surface);
  background: var(--accent-soft);
  color: var(--accent-color);
  font-size: 22px;
}

.instances-empty-steps {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
  margin-bottom: 26px;
}

.instances-empty-step {
  min-height: 132px;
  padding: 18px;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-surface);
  background: var(--surface-muted);

  > span {
    display: block;
    margin-bottom: 16px;
    color: var(--accent-color);
    font-family: ui-monospace, "Cascadia Code", "Source Code Pro", Menlo, monospace;
    font-size: 13px;
    font-weight: 700;
    letter-spacing: 1px;
  }

  h3 {
    margin: 0 0 8px;
    color: var(--text-color);
    font-size: 15px;
  }

  p {
    margin: 0;
    color: var(--text-secondary);
    font-size: 13px;
    line-height: 1.6;
  }
}

.instances-empty-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

@media (max-width: 768px) {
  .instances-empty-col {
    min-height: calc(100vh - 220px);
  }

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
/* v5 page skeleton: page head + telemetry strip + single toolbar */
.ip-head {
  display: flex;
  align-items: flex-start;
  gap: 16px;
  padding: 2px 0 16px;
}

.ip-title {
  display: flex;
  align-items: center;
  gap: 9px;
  margin: 0;
  font-size: 24px;
  font-weight: 690;
  letter-spacing: -0.4px;
  color: var(--text-color);
}

.ip-title-icon {
  font-size: 19px;
  color: var(--accent-color);
}

.ip-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 6px;
  font-size: 12.5px;
  color: var(--text-muted);
}

.ip-dot {
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: var(--border-strong);
}

.ip-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  margin-left: auto;
}

.ip-stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 16px;
}

.ip-stat {
  padding: 12px 14px;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-surface);
  background: var(--surface-color);
  box-shadow: var(--shadow-card);
}

.ip-stat-k {
  font-size: 11px;
  font-weight: 550;
  color: var(--text-muted);
}

.ip-stat-v {
  margin-top: 4px;
  font-size: 20px;
  font-weight: 680;
  letter-spacing: -0.5px;
  font-variant-numeric: tabular-nums;
  color: var(--text-color);
}

.ip-stat-v small {
  margin-left: 3px;
  font-size: 11.5px;
  font-weight: 500;
  color: var(--text-muted);
}

.ip-stat-spark {
  margin-top: 6px;
}

.ip-stat-bar {
  height: 4px;
  margin-top: 9px;
  overflow: hidden;
  border-radius: 2px;
  background: var(--surface-hover);
}

.ip-stat-bar i {
  display: block;
  height: 100%;
  border-radius: 2px;
  background: var(--ok-color);
}

.ip-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
  margin-bottom: 12px;
}

.ip-node-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.ip-toolbar-right {
  margin-left: auto;
}

.ip-chips {
  display: flex;
  flex: 1 1 auto;
  gap: 6px;
  align-items: center;
  min-width: 0;
  overflow-x: auto;
  white-space: nowrap;
  scrollbar-width: none;
}

.ip-chips::-webkit-scrollbar {
  display: none;
}

.ip-list :deep(.ant-table) {
  overflow: hidden;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-surface);
  background: var(--surface-color);
  box-shadow: var(--shadow-card);
}

.ip-list :deep(.ant-table-thead > tr > th) {
  height: 34px;
  border-bottom: 1px solid var(--border-color);
  background: var(--surface-hover);
  color: var(--text-muted);
  font-size: 10.5px;
  font-weight: 650;
  letter-spacing: 0.6px;
  text-transform: uppercase;
}

.ip-list :deep(.ant-table-tbody > tr > td) {
  height: 46px;
  border-bottom: 1px solid var(--border-color);
}

.ip-list :deep(.ant-table-tbody > tr:last-child > td) {
  border-bottom: 0;
}

.ip-list :deep(.ant-table-tbody > tr:hover > td) {
  background: var(--surface-hover);
}

.ip-multi-hint {
  margin-bottom: 10px;
  font-size: 12.5px;
  color: var(--text-secondary);
}

@media (max-width: 992px) {
  .ip-stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
.ip-seg {
  display: inline-flex;
  gap: 2px;
  padding: 3px;
  border-radius: var(--radius-control);
  background: var(--surface-hover);
}

.ip-seg-btn {
  height: 28px;
  padding: 0 12px;
  border: 0;
  border-radius: var(--radius-control);
  background: transparent;
  color: var(--text-secondary);
  font-size: 12.5px;
  font-weight: 550;
  cursor: pointer;
}

.ip-seg-btn:hover {
  color: var(--text-color);
}

.ip-seg-btn.on {
  background: var(--surface-color);
  color: var(--text-color);
  font-weight: 650;
  box-shadow: var(--shadow-card);
}

.ip-view {
  display: inline-flex;
  gap: 2px;
  padding: 3px;
  border-radius: var(--radius-control);
  background: var(--surface-hover);
}

.ip-view-btn {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border: 0;
  border-radius: var(--radius-control);
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
}

.ip-view-btn.on {
  background: var(--surface-color);
  color: var(--text-color);
  box-shadow: var(--shadow-card);
}
.ip-toolbar > :deep(.ant-input-group) {
  display: inline-flex;
  width: auto;
  flex: 0 0 auto;
}

.ip-toolbar > :deep(.ant-input-group-wrapper) {
  width: auto;
  flex: 0 0 auto;
}

.ip-search-group {
  display: inline-flex !important;
  width: auto !important;
}

</style>
