<script setup lang="ts">
import anyConsoleProgramImage from "@/assets/any-console-program.svg";
import { router } from "@/config/router";
import type { ComputedNodeInfo } from "@/hooks/useOverviewInfo";
import { QUICKSTART_ACTION_TYPE, QUICKSTART_METHOD } from "@/hooks/widgets/quickStartFlow";
import { t } from "@/lang/i18n";
import { overviewInfo } from "@/services/apis";
import { SELECTED_REMOTE_STORAGE_KEY } from "@/tools/nodes";
import { reportErrorMsg } from "@/tools/validator";
import type { LayoutCard, QuickStartPackages } from "@/types";
import { defaultQuickStartPackages } from "@/types/const";
import MarketCreateMethodStep from "@/widgets/market/MarketCreateMethodStep.vue";
import AppPackages from "@/widgets/setupApp/AppPackages.vue";
import CreateInstanceForm from "@/widgets/setupApp/CreateInstanceForm.vue";
import McPreset from "@/widgets/setupApp/McPreset.vue";
import { computed, onMounted, ref } from "vue";
import { RouterView, useRoute } from "vue-router";

const route = useRoute();
const isChildRoute = computed(() => route.path !== "/market");

enum MarketStep {
  CATEGORY = 0,
  METHOD,
  PRESET,
  MANUAL
}

type MarketCreateMethod =
  | "preset"
  | QUICKSTART_METHOD.IMPORT
  | QUICKSTART_METHOD.DOCKER
  | QUICKSTART_METHOD.EXIST;

const currentStep = ref(MarketStep.CATEGORY);
const selectedCategory = ref<QuickStartPackages>();
const selectedMethod = ref<QUICKSTART_METHOD>();
const onlineNodes = ref<ComputedNodeInfo[]>([]);
const selectedNode = ref<ComputedNodeInfo>();
const nodesLoaded = ref(false);

const { execute: getOverviewInfo } = overviewInfo();

const routeDaemonId = computed(() => route.query.daemonId as string | undefined);
const selectedDaemonId = computed(() => selectedNode.value?.uuid ?? routeDaemonId.value ?? "");

const ANY_CONSOLE_CATEGORY_KEY = "market:any-console-program";
const anyConsoleCategory: QuickStartPackages = {
  ...defaultQuickStartPackages,
  key: ANY_CONSOLE_CATEGORY_KEY,
  title: t("TXT_CODE_market.anyConsoleProgram"),
  gameType: QUICKSTART_ACTION_TYPE.AnyApp,
  image: anyConsoleProgramImage,
  isSummary: true
};

const isAnyConsoleCategory = (category?: QuickStartPackages) =>
  category?.key === ANY_CONSOLE_CATEGORY_KEY;

const marketCard = computed<LayoutCard>(() => ({
  id: "application-market-page",
  type: "Market",
  title: "",
  width: 12,
  height: "auto",
  meta: { daemonId: selectedDaemonId.value }
}));

const loadOnlineNodes = async (force = false) => {
  if (nodesLoaded.value && !force && onlineNodes.value.length > 0) return;
  try {
    const overview = await getOverviewInfo({ forceRequest: force });
    const list = (overview?.value?.remote?.filter((item) => item.available) ??
      []) as ComputedNodeInfo[];
    onlineNodes.value = list;
    nodesLoaded.value = true;

    if (list.length === 0) {
      selectedNode.value = undefined;
      return;
    }

    if (routeDaemonId.value) {
      const fromRoute = list.find((n) => n.uuid === routeDaemonId.value);
      if (fromRoute) {
        selectedNode.value = fromRoute;
        return;
      }
    }

    if (selectedNode.value && list.some((n) => n.uuid === selectedNode.value?.uuid)) {
      return;
    }

    try {
      const storedRaw = localStorage.getItem(SELECTED_REMOTE_STORAGE_KEY);
      if (storedRaw) {
        const stored = JSON.parse(storedRaw);
        const match = list.find((n) => n.uuid === stored?.uuid);
        if (match) {
          selectedNode.value = match;
          return;
        }
      }
    } catch {
      // ignore invalid storage
    }

    selectedNode.value = list[0];
  } catch {
    // ignore background fetch failure until user acts
  }
};

const openEditor = () => {
  router.push("/market/editor");
};

const handleSelectCategory = async (category: QuickStartPackages) => {
  selectedCategory.value = category;
  currentStep.value = MarketStep.METHOD;
  await loadOnlineNodes();
};

const handleSelectMethod = async (method: MarketCreateMethod) => {
  try {
    if (!nodesLoaded.value || onlineNodes.value.length === 0) {
      await loadOnlineNodes(true);
    }
    if (!selectedDaemonId.value) {
      reportErrorMsg(t("TXT_CODE_e3d96a26"));
      return;
    }

    if (method === "preset") {
      currentStep.value = MarketStep.PRESET;
      return;
    }

    selectedMethod.value = method;
    currentStep.value = MarketStep.MANUAL;
  } catch (err: any) {
    console.error(err);
  }
};

const backToCategory = () => {
  selectedCategory.value = undefined;
  selectedMethod.value = undefined;
  currentStep.value = MarketStep.CATEGORY;
};

const backToMethod = () => {
  selectedMethod.value = undefined;
  currentStep.value = MarketStep.METHOD;
};

const handleManualCreated = (instanceId?: string) => {
  if (instanceId) {
    router.push({
      path: "/instances/terminal",
      query: {
        daemonId: selectedDaemonId.value,
        instanceId
      }
    });
    return;
  }
  router.push("/instances");
};

const handlePresetInstallStarted = () => {
  router.push("/instances");
};

onMounted(() => {
  if (!isChildRoute.value) {
    loadOnlineNodes();
  }
});
</script>

<template>
  <RouterView v-if="isChildRoute" />
  <main v-else class="main-layout-container ag-market-page">
    <!-- Step 0: Template Market Category Grid -->
    <template v-if="currentStep === MarketStep.CATEGORY">
      <section class="ag-page-hero">
        <div class="ag-page-hero-lead">
          <h1 class="ag-page-title">{{ t("TXT_CODE_88249aee") }}</h1>
          <p class="ag-page-sub">{{ t("TXT_CODE_c9ce7427") }}</p>
        </div>
        <div class="ag-page-actions">
          <button
            type="button"
            class="ag-pill-link"
            data-testid="market-editor-link"
            @click="openEditor"
          >
            {{ t("TXT_CODE_85c10fde") }}
          </button>
          <a
            class="ag-pill-link"
            href="https://github.com/MCSManager/Script/issues/77"
            target="_blank"
            rel="noopener noreferrer"
          >
            {{ t("TXT_CODE_709c2db4") }}
          </a>
        </div>
      </section>

      <AppPackages
        :fixed-categories="[anyConsoleCategory]"
        @handle-select-category="handleSelectCategory"
        @handle-select-template="() => {}"
        @handle-back-to-category="() => {}"
      />
    </template>

    <!-- Step 1: Deployment Method Selection -->
    <template v-else-if="currentStep === MarketStep.METHOD">
      <div class="ag-step-nav">
        <button type="button" class="ag-back-pill" @click="backToCategory">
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
          <span>{{ t("TXT_CODE_88249aee") }}</span>
        </button>
      </div>

      <section v-if="onlineNodes.length > 0" class="ag-node-strip">
        <span class="ag-node-strip-label">{{ t("TXT_CODE_b26a0528") }}</span>
        <div class="ag-node-pills">
          <button
            v-for="node in onlineNodes"
            :key="node.uuid"
            type="button"
            class="ag-node-pill"
            :class="{ active: selectedDaemonId === node.uuid }"
            @click="selectedNode = node"
          >
            <i class="ag-node-dot" />
            <span>{{ node.remarks || node.ip }}</span>
            <small>{{ node.ip }}:{{ node.port }}</small>
          </button>
        </div>
      </section>

      <section class="ag-surface-panel">
        <MarketCreateMethodStep
          :category-title="selectedCategory?.title"
          :console-mode="isAnyConsoleCategory(selectedCategory)"
          @back="backToCategory"
          @select="handleSelectMethod"
        />
      </section>
    </template>

    <!-- Step 2A: Preset Templates -->
    <template v-else-if="currentStep === MarketStep.PRESET && selectedCategory">
      <div class="ag-step-nav">
        <button type="button" class="ag-back-pill" @click="backToMethod">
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
          <span>{{ t("TXT_CODE_49981cb9") }}</span>
        </button>
      </div>

      <section class="ag-page-hero">
        <div class="ag-page-hero-lead">
          <h1 class="ag-page-title">{{ selectedCategory.title }}</h1>
          <p class="ag-page-sub">{{ t("TXT_CODE_c9ce7427") }}</p>
        </div>
      </section>

      <section class="ag-surface-panel">
        <McPreset
          :card="marketCard"
          :initial-category="selectedCategory"
          :initial-node="selectedNode"
          @back="backToMethod"
          @install-started="handlePresetInstallStarted"
        />
      </section>
    </template>

    <!-- Step 2B: Manual Deployment Form -->
    <template v-else-if="currentStep === MarketStep.MANUAL && selectedMethod">
      <div class="ag-step-nav">
        <button type="button" class="ag-back-pill" @click="backToMethod">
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
          <span>{{ t("TXT_CODE_49981cb9") }}</span>
        </button>
      </div>

      <section class="ag-page-hero">
        <div class="ag-page-hero-lead">
          <h1 class="ag-page-title">{{ t("TXT_CODE_9b99b72e") }}</h1>
          <div class="ag-deploy-tags">
            <span v-if="selectedCategory?.title" class="ag-meta-pill">
              {{ selectedCategory.title }}
            </span>
            <span v-if="selectedNode" class="ag-meta-pill ag-mono">
              <i class="ag-node-dot" />
              {{ selectedNode.remarks || selectedNode.ip }} · {{ selectedNode.ip }}:{{
                selectedNode.port
              }}
            </span>
          </div>
        </div>
      </section>

      <CreateInstanceForm
        :create-method="selectedMethod"
        :daemon-id="selectedDaemonId"
        :app-type="selectedCategory?.gameType"
        :category-title="selectedCategory?.title"
        :selected-node="selectedNode"
        :online-nodes="onlineNodes"
        @select-node="(node) => (selectedNode = node)"
        @back="backToMethod"
        @next-step="handleManualCreated"
      />
    </template>
  </main>
</template>

<style lang="scss" scoped>
.ag-market-page {
  padding: 14px 1px 44px;
  text-align: left;
  animation: fadeIn 0.2s ease-out;
}

.ag-page-hero {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px 24px;
  flex-wrap: wrap;
  margin-bottom: 24px;
}

.ag-page-hero-lead {
  flex: 1 1 320px;
  min-width: 0;
}

.ag-page-title {
  margin: 0;
  color: var(--text);
  font-size: clamp(28px, 3vw, 35px);
  font-weight: 550;
  letter-spacing: -0.04em;
  line-height: 1.1;
}

.ag-page-sub {
  margin: 8px 0 0;
  color: var(--text-3);
  font-size: 13.5px;
  line-height: 1.55;
}

.ag-page-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  flex-shrink: 0;
}

.ag-pill-link {
  display: inline-flex;
  align-items: center;
  height: 34px;
  padding: 0 15px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border);
  background: var(--surface);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  color: var(--text-2);
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 500;
  text-decoration: none;
  cursor: pointer;
  transition: all 0.15s ease;

  &:hover {
    border-color: var(--border-hover);
    color: var(--text);
    background: var(--surface-solid);
  }
}

.ag-step-nav {
  margin-bottom: 16px;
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

.ag-node-strip {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 18px;
}

.ag-node-strip-label {
  font-size: 12.5px;
  font-weight: 550;
  color: var(--text-3);
}

.ag-node-pills {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.ag-node-pill {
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

  small {
    font-family: var(--font-mono);
    font-size: 11px;
    opacity: 0.72;
  }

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

.ag-node-dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: var(--ok);
  flex-shrink: 0;
}

.ag-deploy-tags {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 10px;
}

.ag-meta-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 12px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text-2);
  font-size: 12px;
  font-weight: 500;

  &.ag-mono {
    font-family: var(--font-mono);
    font-size: 11.5px;
  }
}

.ag-surface-panel {
  border-radius: var(--radius-surface);
  border: 1px solid var(--border);
  background: var(--surface);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  box-shadow: var(--shadow-card);
  padding: 28px 32px;
}

@media (max-width: 768px) {
  .ag-surface-panel {
    padding: 20px 18px;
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
