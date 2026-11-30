<script setup lang="ts">
import { QUICKSTART_METHOD } from "@/hooks/widgets/quickStartFlow";
import { t } from "@/lang/i18n";
import {
  AppstoreAddOutlined,
  CodeOutlined,
  DropboxOutlined,
  FileZipOutlined
} from "@ant-design/icons-vue";
import { computed, ref, type Component } from "vue";
import InstallOptionButton from "./InstallOptionButton.vue";

type MarketCreateMethod =
  | "preset"
  | QUICKSTART_METHOD.IMPORT
  | QUICKSTART_METHOD.DOCKER
  | QUICKSTART_METHOD.EXIST;

const props = defineProps<{
  categoryTitle?: string;
  consoleMode?: boolean;
}>();

const emit = defineEmits<{
  back: [];
  select: [method: MarketCreateMethod];
}>();

interface MethodOption {
  key: MarketCreateMethod;
  label: string;
  description: string;
  icon: Component;
  action: () => void;
}

const selectedMethod = ref<MarketCreateMethod>();

const selectMethod = (method: MarketCreateMethod) => {
  selectedMethod.value = method;
};

const defaultOptions: MethodOption[] = [
  {
    key: QUICKSTART_METHOD.IMPORT,
    label: t("TXT_CODE_1bfd647d"),
    description: t("TXT_CODE_f09da050"),
    icon: FileZipOutlined,
    action: () => selectMethod(QUICKSTART_METHOD.IMPORT)
  },
  {
    key: "preset",
    label: t("TXT_CODE_9b45858c"),
    description: t("TXT_CODE_22814776"),
    icon: AppstoreAddOutlined,
    action: () => selectMethod("preset")
  },
  {
    key: QUICKSTART_METHOD.DOCKER,
    label: t("TXT_CODE_bae487e4"),
    description: t("TXT_CODE_b51bac6f"),
    icon: DropboxOutlined,
    action: () => selectMethod(QUICKSTART_METHOD.DOCKER)
  },
  {
    key: QUICKSTART_METHOD.EXIST,
    label: t("TXT_CODE_c14caab"),
    description: t("TXT_CODE_b3844cf8"),
    icon: CodeOutlined,
    action: () => selectMethod(QUICKSTART_METHOD.EXIST)
  }
];

const consoleOptions: MethodOption[] = [
  {
    key: QUICKSTART_METHOD.IMPORT,
    label: t("TXT_CODE_market.uploadProgramZip"),
    description: t("TXT_CODE_f09da050"),
    icon: FileZipOutlined,
    action: () => selectMethod(QUICKSTART_METHOD.IMPORT)
  },
  {
    key: QUICKSTART_METHOD.DOCKER,
    label: t("TXT_CODE_market.deployWithDockerImage"),
    description: t("TXT_CODE_b51bac6f"),
    icon: DropboxOutlined,
    action: () => selectMethod(QUICKSTART_METHOD.DOCKER)
  },
  {
    key: QUICKSTART_METHOD.EXIST,
    label: t("TXT_CODE_market.noFilesRequired"),
    description: t("TXT_CODE_b3844cf8"),
    icon: CodeOutlined,
    action: () => selectMethod(QUICKSTART_METHOD.EXIST)
  }
];

const options = computed(() => (props.consoleMode ? consoleOptions : defaultOptions));

const submit = () => {
  if (selectedMethod.value) emit("select", selectedMethod.value);
};
</script>

<template>
  <section class="method-step">
    <div class="method-step-head">
      <h2 class="method-step-title">{{ t("TXT_CODE_49981cb9") }}</h2>
      <p class="method-step-sub">{{ t("TXT_CODE_dcdbc73") }}</p>
    </div>

    <div class="method-step-grid">
      <InstallOptionButton
        v-for="option in options"
        :key="option.key"
        :data-testid="`market-method-${option.key}`"
        :option="option"
        :selected="selectedMethod === option.key"
      />
    </div>

    <div class="method-step-foot">
      <div v-if="categoryTitle" class="method-step-selected">
        <span class="method-step-selected-label">{{ t("TXT_CODE_432cbc38") }}</span>
        <span class="method-step-chip">{{ categoryTitle }}</span>
      </div>
      <div class="method-step-actions">
        <a-button data-testid="market-method-back" @click="emit('back')">
          {{ t("TXT_CODE_c14b2ea3") }}
        </a-button>
        <a-button
          data-testid="market-method-next"
          type="primary"
          :disabled="!selectedMethod"
          @click="submit"
        >
          {{ t("TXT_CODE_5e9022f8") }}
        </a-button>
      </div>
    </div>
  </section>
</template>

<style lang="scss" scoped>
.method-step {
  text-align: left;
}

.method-step-head {
  margin-bottom: 22px;
}

.method-step-title {
  margin: 0;
  font-size: 22px;
  font-weight: 600;
  letter-spacing: -0.03em;
  color: var(--text);
}

.method-step-sub {
  margin: 6px 0 0;
  font-size: 13.5px;
  color: var(--text-3);
}

.method-step-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.method-step-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-top: 24px;
  padding-top: 18px;
  border-top: 1px solid var(--border);
}

.method-step-selected {
  display: flex;
  align-items: center;
  gap: 8px;
}

.method-step-selected-label {
  font-size: 12.5px;
  color: var(--text-3);
}

.method-step-chip {
  padding: 3px 11px;
  border-radius: var(--radius-pill);
  background: var(--surface-soft);
  border: 1px solid var(--border);
  color: var(--text);
  font-size: 12px;
  font-weight: 550;
}

.method-step-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-left: auto;
}

@media (max-width: 720px) {
  .method-step-grid {
    grid-template-columns: 1fr;
  }
}
</style>
