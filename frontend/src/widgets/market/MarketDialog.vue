<script setup lang="ts">
import anyConsoleProgramImage from "@/assets/any-console-program.svg";
import { openNodeSelectDialog } from "@/components/fc";
import { router } from "@/config/router";
import { useDialog } from "@/hooks/useDialog";
import type { ComputedNodeInfo } from "@/hooks/useOverviewInfo";
import { QUICKSTART_ACTION_TYPE, QUICKSTART_METHOD } from "@/hooks/widgets/quickStartFlow";
import { t } from "@/lang/i18n";
import { overviewInfo } from "@/services/apis";
import { reportErrorMsg } from "@/tools/validator";
import type { LayoutCard, MountComponent, QuickStartPackages } from "@/types";
import { defaultQuickStartPackages } from "@/types/const";
import MarketCreateMethodStep from "@/widgets/market/MarketCreateMethodStep.vue";
import AppPackages from "@/widgets/setupApp/AppPackages.vue";
import CreateInstanceForm from "@/widgets/setupApp/CreateInstanceForm.vue";
import McPreset from "@/widgets/setupApp/McPreset.vue";
import { computed, ref } from "vue";

const props = defineProps<{
  destroyComponent: MountComponent["destroyComponent"];
}>();

const { isVisible, openDialog, cancel } = useDialog<void>(props);
const daemonId = ref<string | undefined>(
  router.currentRoute.value.query.daemonId as string | undefined
);
const { execute: getOverviewInfo } = overviewInfo();

enum MarketStep {
  CATEGORY = 0,
  METHOD,
  PRESET,
  MANUAL
}
const marketStepWidths: Record<MarketStep, string> = {
  [MarketStep.CATEGORY]: "1600px",
  [MarketStep.METHOD]: "800px",
  [MarketStep.PRESET]: "1600px",
  [MarketStep.MANUAL]: "950px"
};
type MarketCreateMethod =
  | "preset"
  | QUICKSTART_METHOD.IMPORT
  | QUICKSTART_METHOD.DOCKER
  | QUICKSTART_METHOD.EXIST;

const currentStep = ref(MarketStep.CATEGORY);
const selectedCategory = ref<QuickStartPackages>();
const selectedMethod = ref<QUICKSTART_METHOD>();
const selectedNode = ref<ComputedNodeInfo>();
const selectedDaemonId = computed(() => selectedNode.value?.uuid ?? daemonId.value ?? "");

/** Pinned "any console program" entry, always shown first in the category list */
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
  id: "application-market-dialog",
  type: "Market",
  title: "",
  width: 12,
  height: "auto",
  meta: { daemonId: selectedDaemonId.value }
}));

const openEditor = () => {
  router.push("/market/editor");
  cancel();
};

const handleSelectMethod = async (method: MarketCreateMethod) => {
  try {
    let node: ComputedNodeInfo | undefined;
    if (!selectedDaemonId.value) {
      const overview = await getOverviewInfo({ forceRequest: true });
      const onlineNodes = overview?.value?.remote?.filter((item) => item.available) ?? [];
      if (onlineNodes.length === 0) {
        reportErrorMsg(t("TXT_CODE_e3d96a26"));
        return;
      }

      node = onlineNodes.length === 1 ? onlineNodes[0] : await openNodeSelectDialog();
      if (!node) {
        reportErrorMsg(t("TXT_CODE_2de92a5d"));
        return;
      }
      selectedNode.value = node;
    }

    if (method === "preset") {
      currentStep.value = MarketStep.PRESET;
      return;
    }

    selectedMethod.value = method;
    currentStep.value = MarketStep.MANUAL;
  } catch (err: any) {
    console.error(err);
    return;
  }
};

const handleSelectCategory = (category: QuickStartPackages) => {
  selectedCategory.value = category;
  currentStep.value = MarketStep.METHOD;
};

const backToCategory = () => {
  selectedCategory.value = undefined;
  selectedNode.value = undefined;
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
  }
  cancel();
};

defineExpose({
  openDialog
});
</script>

<template>
  <a-modal
    v-model:open="isVisible"
    centered
    :width="marketStepWidths[currentStep]"
    :footer="null"
    :destroy-on-close="true"
    @cancel="cancel"
  >
    <div class="ag-market-modal">
      <div
        v-if="currentStep === MarketStep.CATEGORY || currentStep === MarketStep.PRESET"
        class="ag-market-header"
      >
        <div class="ag-market-header-lead">
          <h2 class="ag-market-title">{{ t("TXT_CODE_88249aee") }}</h2>
          <p class="ag-market-sub">{{ t("TXT_CODE_c9ce7427") }}</p>
        </div>
        <div class="ag-market-header-links">
          <button
            type="button"
            class="ag-market-link-pill"
            data-testid="market-editor-link"
            @click="openEditor"
          >
            {{ t("TXT_CODE_85c10fde") }}
          </button>
          <a
            class="ag-market-link-pill"
            href="https://github.com/MCSManager/Script/issues/77"
            target="_blank"
            rel="noopener noreferrer"
          >
            {{ t("TXT_CODE_709c2db4") }}
          </a>
        </div>
      </div>

      <AppPackages
        v-if="currentStep === MarketStep.CATEGORY"
        :fixed-categories="[anyConsoleCategory]"
        @handle-select-category="handleSelectCategory"
        @handle-select-template="() => {}"
        @handle-back-to-category="() => {}"
      />
      <MarketCreateMethodStep
        v-else-if="currentStep === MarketStep.METHOD"
        :category-title="selectedCategory?.title"
        :console-mode="isAnyConsoleCategory(selectedCategory)"
        @back="backToCategory"
        @select="handleSelectMethod"
      />
      <McPreset
        v-else-if="currentStep === MarketStep.PRESET && selectedCategory"
        :card="marketCard"
        :initial-category="selectedCategory"
        :initial-node="selectedNode"
        @back="backToMethod"
        @install-started="cancel"
      />
      <div v-else-if="currentStep === MarketStep.MANUAL && selectedMethod">
        <div class="ag-market-header">
          <div class="ag-market-header-lead">
            <h2 class="ag-market-title">{{ t("TXT_CODE_9b99b72e") }}</h2>
          </div>
        </div>

        <CreateInstanceForm
          :create-method="selectedMethod"
          :daemon-id="selectedDaemonId"
          :app-type="selectedCategory?.gameType"
          @back="backToMethod"
          @next-step="handleManualCreated"
        />
      </div>
    </div>
  </a-modal>
</template>

<style lang="scss" scoped>
.ag-market-modal {
  padding: 2px 2px 4px;
}

.ag-market-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
  margin-bottom: 18px;
  padding-right: 36px;
}

.ag-market-header-lead {
  min-width: 0;
}

.ag-market-title {
  margin: 0;
  font-size: 22px;
  font-weight: 600;
  letter-spacing: -0.03em;
  color: var(--text);
  line-height: 1.2;
}

.ag-market-sub {
  margin: 6px 0 0;
  font-size: 13px;
  color: var(--text-3);
}

.ag-market-header-links {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.ag-market-link-pill {
  display: inline-flex;
  align-items: center;
  height: 30px;
  padding: 0 13px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border);
  background: var(--surface-soft);
  color: var(--text-2);
  font-family: inherit;
  font-size: 12px;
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
</style>
