<script lang="ts" setup>
import NodeRemoteMappingEdit from "@/components/NodeRemoteMappingEdit.vue";
import type { ComputedNodeInfo } from "@/hooks/useOverviewInfo";
import { useRemoteNode } from "@/hooks/useRemoteNode";
import { t } from "@/lang/i18n";
import { getValidatorErrorMsg, isLocalNetworkIP, reportErrorMsg } from "@/tools/validator";
import { message, type FormInstance } from "ant-design-vue";
import _ from "lodash";
import { computed, onBeforeUnmount, onMounted, reactive, ref } from "vue";

const { addNode, deleteNode, updateNode } = useRemoteNode();

const editMode = ref(false);
const formRef = ref<FormInstance>();
const activeTabKey = ref<"basic" | "advanced">("basic");
const daemonInfo = ref<ComputedNodeInfo | null>(null);

const DEFAULT_CONFIG = {
  ip: "",
  port: 24444,
  prefix: "",
  remarks: "Unnamed Node",
  apiKey: "",
  language: "",
  uploadSpeedRate: 0,
  downloadSpeedRate: 0,
  maxDownloadFromUrlFileCount: 1,
  portRangeStart: 0,
  portRangeEnd: 0,
  portAssignInterval: 0,
  daemonPort: 24444,
  remoteMappings: [] as IPanelOverviewRemoteMappingResponse[],
  outputBufferSize: 256,
  enableSoftShutdown: true,
  softShutdownSkipDocker: true,
  softShutdownWaitSeconds: 10
};

const SPEED_RATE_OPTIONS = [
  { label: t("TXT_CODE_e3a77a77"), value: 0 },
  { label: "320KB/s", value: 5 },
  { label: "640KB/s", value: 10 },
  { label: "1MB/s", value: 16 },
  { label: "2MB/s", value: 32 },
  { label: "4MB/s", value: 64 },
  { label: "6MB/s", value: 96 },
  { label: "8MB/s", value: 128 },
  { label: "10MB/s", value: 160 },
  { label: "15MB/s", value: 240 },
  { label: "20MB/s", value: 320 },
  { label: "30MB/s", value: 480 }
];

function ipNeedsMapping(ip: string) {
  return ip && ip.trim() !== "localhost" && isLocalNetworkIP(ip);
}

const openDialog = (data?: ComputedNodeInfo, uuid?: string) => {
  activeTabKey.value = "basic";
  if (data && uuid) {
    daemonInfo.value = data;
    editMode.value = true;
    dialog.uuid = uuid;
    dialog.data = {
      ...data,
      ...data.config,
      port: data.port,
      daemonPort: data.config?.port ?? 24444,
      apiKey: "",
      remoteMappings: data.remoteMappings ?? []
    };
  } else {
    daemonInfo.value = null;
    editMode.value = false;
    dialog.data = _.cloneDeep(DEFAULT_CONFIG);
  }
  dialog.status = true;
};

const dialog = reactive({
  status: false,
  loading: false,
  title: computed(() => (editMode.value ? t("TXT_CODE_39c5229e") : t("TXT_CODE_15a381d5"))),
  uuid: "",
  data: _.cloneDeep(DEFAULT_CONFIG),

  check: async () => {
    await formRef.value?.validate();
  },
  close: () => {
    dialog.clear();
    dialog.uuid = "";
    dialog.loading = false;
    dialog.status = false;
  },
  clear: () => {
    dialog.data = _.cloneDeep(DEFAULT_CONFIG);
  },
  delete: async () => {
    try {
      await deleteNode(dialog.uuid);
      dialog.close();
      message.success(t("TXT_CODE_a00e84d7"));
    } catch (error: any) {
      message.error(error.message ?? error);
    }
  },
  submit: async () => {
    try {
      await dialog.check();
      dialog.loading = true;
      if (editMode.value) {
        await updateNode(dialog.uuid, {
          ...dialog.data,
          setting: {
            ...dialog.data
          }
        });
      } else {
        await addNode(dialog.data);
      }
      message.success(t("TXT_CODE_e74d658c"));
      dialog.close();
      if (editMode.value) {
        setTimeout(() => {
          window.location.reload();
        }, 150);
      }
    } catch (error: any) {
      dialog.loading = false;
      if (error?.errorFields instanceof Array) {
        message.warning(getValidatorErrorMsg(error, t("TXT_CODE_5245bd11")));
        return;
      }
      reportErrorMsg(error.message ?? t("TXT_CODE_5245bd11"));
    }
  },
  hidden: () => {
    dialog.status = false;
    dialog.clear();
  }
});

const onKeydown = (e: KeyboardEvent) => {
  if (e.key === "Escape" && dialog.status) {
    dialog.hidden();
  }
};

onMounted(() => {
  window.addEventListener("keydown", onKeydown);
});

onBeforeUnmount(() => {
  window.removeEventListener("keydown", onKeydown);
});

defineExpose({ openDialog });
</script>

<template>
  <Teleport to="body">
    <Transition name="ag-drawer-fade">
      <div v-if="dialog.status" class="ag-drawer-mask" @click.self="dialog.hidden()">
        <aside class="ag-drawer-panel" role="dialog" aria-modal="true">
          <header class="ag-drawer-head">
            <div class="ag-drawer-head-text">
              <h2 class="ag-drawer-title">{{ dialog.title }}</h2>
              <div v-if="editMode && daemonInfo?.available" class="ag-seg-tabs" role="tablist">
                <button
                  type="button"
                  class="ag-seg-tab"
                  :class="{ active: activeTabKey === 'basic' }"
                  @click="activeTabKey = 'basic'"
                >
                  {{ t("TXT_CODE_cc7b54b9") }}
                </button>
                <button
                  type="button"
                  class="ag-seg-tab"
                  :class="{ active: activeTabKey === 'advanced' }"
                  @click="activeTabKey = 'advanced'"
                >
                  {{ t("TXT_CODE_31a1d824") }}
                </button>
              </div>
            </div>

            <button type="button" class="ag-drawer-close" aria-label="Close" @click="dialog.hidden()">
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </header>

          <div class="ag-drawer-body">
            <!-- Basic Config -->
            <a-form
              v-show="activeTabKey === 'basic'"
              ref="formRef"
              :model="dialog.data"
              layout="vertical"
              class="ag-node-form"
            >
              <a-form-item :label="t('TXT_CODE_a884de59')" name="remarks" required>
                <a-input
                  v-model:value="dialog.data.remarks"
                  :placeholder="t('TXT_CODE_4b1d5199')"
                />
              </a-form-item>

              <div class="ag-form-grid-2">
                <a-form-item :label="t('TXT_CODE_93f9b02a')" name="ip" required>
                  <p class="ag-field-hint">
                    {{ t("TXT_CODE_be7a689a") }}
                    <br />
                    {{ t("TXT_CODE_c82a51b0") }}
                  </p>
                  <a-input v-model:value="dialog.data.ip" class="ag-mono-input" />
                  <p v-if="ipNeedsMapping(dialog.data.ip)" class="ag-field-warn">
                    {{ t("TXT_CODE_93c3cb78") }}
                  </p>
                </a-form-item>

                <a-form-item :label="t('TXT_CODE_4a6bf8c6')" name="port" required>
                  <p class="ag-field-hint">{{ t("TXT_CODE_df455795") }}</p>
                  <a-input v-model:value="dialog.data.port" class="ag-mono-input" />
                </a-form-item>
              </div>

              <a-form-item :label="t('TXT_CODE_300c2ff4')" name="apiKey" :required="!editMode">
                <p class="ag-field-hint">
                  {{ t("TXT_CODE_5ef2cf20") }}
                  <a
                    href="https://docs.mcsmanager.com/advanced/distributed.html"
                    target="_blank"
                    class="ag-inline-link"
                  >
                    {{ t("TXT_CODE_be1351ce") }}
                  </a>
                </p>
                <a-input
                  v-model:value="dialog.data.apiKey"
                  class="ag-mono-input"
                  :placeholder="editMode ? t('TXT_CODE_dc570cf2') : t('TXT_CODE_fe25087f')"
                />
              </a-form-item>

              <a-form-item :label="t('TXT_CODE_693f31d6')" name="prefix">
                <p class="ag-field-hint">{{ t("TXT_CODE_3e93e31e") }}</p>
                <a-input v-model:value="dialog.data.prefix" class="ag-mono-input" />
              </a-form-item>
            </a-form>

            <!-- Advanced Config -->
            <a-form
              v-if="editMode && daemonInfo?.available && activeTabKey === 'advanced'"
              :model="dialog.data"
              layout="vertical"
              class="ag-node-form"
            >
              <div class="ag-form-grid-2">
                <a-form-item :label="t('TXT_CODE_fde31068')" name="uploadSpeedRate">
                  <p class="ag-field-hint">{{ t("TXT_CODE_d8d19932") }}</p>
                  <a-select v-model:value="dialog.data.uploadSpeedRate" style="width: 100%">
                    <a-select-option
                      v-for="item in SPEED_RATE_OPTIONS"
                      :key="item.value"
                      :value="item.value"
                    >
                      {{ item.label }}
                    </a-select-option>
                  </a-select>
                </a-form-item>

                <a-form-item :label="t('TXT_CODE_785a0fcf')" name="downloadSpeedRate">
                  <p class="ag-field-hint">{{ t("TXT_CODE_b9fc604c") }}</p>
                  <a-select v-model:value="dialog.data.downloadSpeedRate" style="width: 100%">
                    <a-select-option
                      v-for="item in SPEED_RATE_OPTIONS"
                      :key="item.value"
                      :value="item.value"
                    >
                      {{ item.label }}
                    </a-select-option>
                  </a-select>
                </a-form-item>

                <a-form-item :label="t('TXT_CODE_a15fca22')" name="maxDownloadFromUrlFileCount">
                  <p class="ag-field-hint">{{ t("TXT_CODE_ecaf78a2") }}</p>
                  <a-input
                    v-model:value="dialog.data.maxDownloadFromUrlFileCount"
                    class="ag-mono-input"
                  />
                </a-form-item>

                <a-form-item :label="t('TXT_CODE_daemon_outputBufferSize')" name="outputBufferSize">
                  <a-tooltip :title="t('TXT_CODE_daemon_outputBufferSizeInfo')" trigger="click">
                    <p class="ag-field-hint ag-ellipsis">
                      {{ t("TXT_CODE_daemon_outputBufferSizeInfo") }}
                    </p>
                  </a-tooltip>
                  <a-input v-model:value="dialog.data.outputBufferSize" class="ag-mono-input" />
                </a-form-item>

                <a-form-item :label="t('TXT_CODE_daemon_enableSoftShutdown')" name="enableSoftShutdown">
                  <p class="ag-field-hint">{{ t("TXT_CODE_daemon_enableSoftShutdownInfo") }}</p>
                  <a-switch v-model:checked="dialog.data.enableSoftShutdown" />
                </a-form-item>

                <a-form-item
                  :label="t('TXT_CODE_daemon_softShutdownSkipDocker')"
                  name="softShutdownSkipDocker"
                >
                  <p class="ag-field-hint">{{ t("TXT_CODE_daemon_softShutdownSkipDockerInfo") }}</p>
                  <a-switch v-model:checked="dialog.data.softShutdownSkipDocker" />
                </a-form-item>

                <a-form-item
                  :label="t('TXT_CODE_daemon_softShutdownWaitSeconds')"
                  name="softShutdownWaitSeconds"
                >
                  <p class="ag-field-hint">{{ t("TXT_CODE_daemon_softShutdownWaitSecondsInfo") }}</p>
                  <a-input
                    v-model:value="dialog.data.softShutdownWaitSeconds"
                    class="ag-mono-input"
                  />
                </a-form-item>

                <a-form-item :label="t('TXT_CODE_cd1f9ef7')" name="daemonPort">
                  <p class="ag-field-hint">{{ t("TXT_CODE_75ef0619") }}</p>
                  <a-input v-model:value="dialog.data.daemonPort" class="ag-mono-input" />
                </a-form-item>
              </div>

              <a-form-item :label="t('TXT_CODE_bbe23ee7')" name="remoteMappings">
                <p class="ag-field-hint">{{ t("TXT_CODE_497568db") }}</p>
                <div class="ag-mapping-box">
                  <NodeRemoteMappingEdit
                    v-if="dialog.data.remoteMappings"
                    v-model:value="dialog.data.remoteMappings"
                  />
                  <span v-else class="ag-field-hint">{{ t("TXT_CODE_48c291c1") }}</span>
                </div>
              </a-form-item>
            </a-form>
          </div>

          <footer class="ag-drawer-foot">
            <div>
              <a-popconfirm
                v-if="editMode"
                :title="t('TXT_CODE_fb267b0b')"
                ok-text="Yes"
                cancel-text="No"
                @confirm="dialog.delete()"
              >
                <a-button danger>{{ t("TXT_CODE_8b937b23") }}</a-button>
              </a-popconfirm>
            </div>
            <div class="ag-drawer-foot-actions">
              <a-button @click="dialog.hidden()">{{ t("TXT_CODE_a0451c97") }}</a-button>
              <a-button type="primary" :loading="dialog.loading" @click="dialog.submit()">
                {{ t("TXT_CODE_d507abff") }}
              </a-button>
            </div>
          </footer>
        </aside>
      </div>
    </Transition>
  </Teleport>
</template>

<style lang="scss" scoped>
.ag-drawer-mask {
  position: fixed;
  inset: 0;
  z-index: 1050;
  background: rgba(9, 11, 16, 0.28);
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
  display: flex;
  justify-content: flex-end;
  padding: 16px;
}

.ag-drawer-panel {
  width: min(580px, 100%);
  height: 100%;
  display: flex;
  flex-direction: column;
  border-radius: var(--radius-panel);
  border: 1px solid var(--border);
  background: var(--surface-solid);
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.22);
  overflow: hidden;
  text-align: left;
}

.ag-drawer-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 22px 24px 16px;
  border-bottom: 1px solid var(--border);
  flex-shrink: 0;
}

.ag-drawer-head-text {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

.ag-drawer-title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  letter-spacing: -0.025em;
  color: var(--text);
  line-height: 1.25;
}

.ag-seg-tabs {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px;
  border-radius: var(--radius-pill);
  background: var(--surface-soft);
  border: 1px solid var(--border);
  width: fit-content;
}

.ag-seg-tab {
  border: none;
  background: transparent;
  color: var(--text-2);
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 500;
  padding: 5px 14px;
  border-radius: var(--radius-pill);
  cursor: pointer;
  transition: all 0.16s ease;

  &:hover {
    color: var(--text);
  }

  &.active {
    background: var(--pill-bg);
    color: var(--pill-txt);
    font-weight: 600;
  }
}

.ag-drawer-close {
  width: 34px;
  height: 34px;
  border-radius: var(--radius-pill);
  border: 1px solid transparent;
  background: var(--surface-soft);
  color: var(--text-2);
  display: inline-grid;
  place-items: center;
  cursor: pointer;
  flex-shrink: 0;
  transition: all 0.15s ease;

  &:hover {
    background: var(--surface-solid);
    border-color: var(--border-hover);
    color: var(--text);
  }
}

.ag-drawer-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 22px 24px;
}

.ag-node-form {
  :deep(.ant-form-item) {
    margin-bottom: 18px;
  }
}

.ag-form-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 16px;
}

.ag-field-hint {
  margin: 0 0 8px;
  font-size: 12.5px;
  color: var(--text-3);
  line-height: 1.55;
}

.ag-field-warn {
  margin: 6px 0 0;
  font-size: 12px;
  color: var(--warn);
}

.ag-ellipsis {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  cursor: pointer;
}

.ag-inline-link {
  color: var(--blue);
  text-decoration: none;

  &:hover {
    text-decoration: underline;
  }
}

.ag-mono-input {
  font-family: var(--font-mono);
}

.ag-mapping-box {
  padding: 14px;
  border-radius: 16px;
  background: var(--surface-soft);
  border: 1px solid var(--border);
}

.ag-drawer-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 24px;
  border-top: 1px solid var(--border);
  flex-shrink: 0;
}

.ag-drawer-foot-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.ag-drawer-fade-enter-active,
.ag-drawer-fade-leave-active {
  transition: opacity 0.2s ease;

  .ag-drawer-panel {
    transition: transform 0.24s var(--motion-ease);
  }
}

.ag-drawer-fade-enter-from,
.ag-drawer-fade-leave-to {
  opacity: 0;

  .ag-drawer-panel {
    transform: translateX(28px);
  }
}

@media (max-width: 640px) {
  .ag-drawer-mask {
    padding: 0;
  }

  .ag-drawer-panel {
    border-radius: 0;
  }

  .ag-form-grid-2 {
    grid-template-columns: 1fr;
  }
}
</style>
