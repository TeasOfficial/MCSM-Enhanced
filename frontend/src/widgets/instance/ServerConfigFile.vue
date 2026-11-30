<script setup lang="ts">
import { ref, onMounted } from "vue";
import { t } from "@/lang/i18n";
import type { LayoutCard } from "@/types";
import { getConfigFile, updateConfigFile } from "@/services/apis/instance";
import { message } from "ant-design-vue";
import { useLayoutCardTools } from "@/hooks/useCardTools";
import { useAppRouters } from "@/hooks/useAppRouters";
import { toUnicode } from "@/tools/common";
import Loading from "@/components/Loading.vue";
import configComponent from "@/components/InstanceConfigEditor.vue";
import FileEditor from "./dialogs/FileEditor.vue";
import { useKeyboardEvents } from "@/hooks/useKeyboardEvents";
import { reportErrorMsg } from "@/tools/validator";

const props = defineProps<{
  card: LayoutCard;
}>();

const { getMetaOrRouteValue } = useLayoutCardTools(props.card);
const instanceId = getMetaOrRouteValue("instanceId");
const daemonId = getMetaOrRouteValue("daemonId");
const configName = getMetaOrRouteValue("configName");
const configPath = getMetaOrRouteValue("configPath");
const extName = getMetaOrRouteValue("extName");
const type = getMetaOrRouteValue("type");
const isFailure = ref(false);
const { toPage } = useAppRouters();
const toConfigOverview = () => {
  toPage({
    path: "/instances/terminal/serverConfig",
    query: {
      type
    }
  });
};

const {
  execute: reqConfigFile,
  state: configFile,
  isLoading: getConfigFileLoading,
  isReady
} = getConfigFile();
const render = async () => {
  try {
    await reqConfigFile({
      params: {
        uuid: instanceId ?? "",
        daemonId: daemonId ?? "",
        fileName: configPath ?? "",
        type: extName ?? ""
      }
    });
  } catch (err: any) {
    console.error(err);
    isFailure.value = true;
    return reportErrorMsg(err.message);
  }
};

const {
  execute: execUpdateConfigFile,
  state: isOK,
  isLoading: updateConfigFileLoading
} = updateConfigFile();
const save = async () => {
  const config_ = { ...configFile.value };
  if (configPath == "server.properties" && type && type.startsWith("minecraft/java")) {
    for (const key in configFile) {
      const value = config_[key];
      if (value && typeof value == "string") {
        config_[key] = toUnicode(value);
      }
    }
  }
  try {
    await execUpdateConfigFile({
      params: {
        uuid: instanceId ?? "",
        daemonId: daemonId ?? "",
        fileName: configPath ?? "",
        type: extName ?? ""
      },
      data: config_
    });
    if (isOK.value) {
      message.success(t("TXT_CODE_a7907771"));
    }
  } catch (err: any) {
    console.error(err);
    return reportErrorMsg(err.message);
  }
};

const { removeKeydownListener, startKeydownListener } = useKeyboardEvents(
  { ctrl: true, alt: false, caseSensitive: false, key: "s" },
  save
);

const FileEditorDialog = ref<InstanceType<typeof FileEditor>>();
const toEditRawFile = async () => {
  try {
    removeKeydownListener();
    await FileEditorDialog.value?.openDialog(configPath ?? "", configName ?? "");
  } finally {
    startKeydownListener();
    await render();
  }
};

const refresh = async () => {
  await render();
  message.success(t("TXT_CODE_7863f28d"));
};

onMounted(async () => {
  await render();
});
</script>

<template>
  <div class="ag-config-edit-page">
    <template v-if="!isFailure">
      <div class="ag-step-nav">
        <button type="button" class="ag-back-pill" @click="toConfigOverview">
          <span>←</span>
          <span>{{ t("TXT_CODE_c14b2ea3") }}</span>
        </button>
      </div>

      <section class="ag-page-hero">
        <div class="ag-page-hero-lead">
          <h1 class="ag-page-title">{{ configPath || card.title }}</h1>
        </div>
        <div class="ag-page-actions">
          <a-button @click="toEditRawFile">
            {{ t("TXT_CODE_1f61e5a3") }}
          </a-button>
          <a-button :loading="getConfigFileLoading" @click="refresh()">
            {{ t("TXT_CODE_b76d94e0") }}
          </a-button>
          <a-button type="primary" :loading="updateConfigFileLoading" @click="save">
            {{ t("TXT_CODE_abfe9512") }}
          </a-button>
        </div>
      </section>
    </template>

    <a-row :gutter="[20, 20]">
      <configComponent
        v-if="configName && isReady"
        :config="configFile"
        :config-name="configName"
      />

      <a-col v-else :span="24">
        <div v-if="!isFailure" class="ag-loading-box">
          <Loading />
        </div>
      </a-col>
      <a-col v-if="isFailure" :span="24">
        <div class="ag-error-surface">
          <a-result status="error" :title="t('TXT_CODE_f859eac')" :sub-title="t('TXT_CODE_b8814f15')">
            <template #extra>
              <a-button type="primary" @click="toConfigOverview">
                {{ t("TXT_CODE_537cd5ad") }}
              </a-button>
            </template>
          </a-result>
        </div>
      </a-col>
    </a-row>
  </div>

  <FileEditor
    v-if="daemonId && instanceId"
    ref="FileEditorDialog"
    :daemon-id="daemonId"
    :instance-id="instanceId"
  />
</template>

<style lang="scss" scoped>
.ag-config-edit-page {
  padding-top: 6px;
  padding-bottom: 40px;
  text-align: left;
}

.ag-step-nav {
  margin-bottom: 12px;
}

.ag-back-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 13px;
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
  gap: 16px;
  flex-wrap: wrap;
  margin-bottom: 20px;
}

.ag-page-title {
  margin: 0;
  color: var(--text);
  font-family: var(--font-mono);
  font-size: clamp(22px, 2.4vw, 28px);
  font-weight: 600;
  letter-spacing: -0.03em;
  line-height: 1.2;
}

.ag-page-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.ag-loading-box,
.ag-error-surface {
  padding: 40px 24px;
  border-radius: var(--radius-surface);
  border: 1px solid var(--border);
  background: var(--surface);
  backdrop-filter: blur(18px);
}
</style>
