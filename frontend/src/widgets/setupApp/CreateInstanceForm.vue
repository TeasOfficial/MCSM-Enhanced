<script setup lang="ts">
import { getFileConfigAddr } from "@/hooks/useFileManager";
import {
  INSTANCE_TYPE_TRANSLATION,
  TYPE_HYTALE,
  TYPE_MINECRAFT_BEDROCK,
  TYPE_MINECRAFT_BUNGEECORD,
  TYPE_MINECRAFT_JAVA,
  TYPE_STEAM_SERVER_UNIVERSAL,
  TYPE_TERRARIA,
  TYPE_UNIVERSAL
} from "@/hooks/useInstance";
import type { ComputedNodeInfo } from "@/hooks/useOverviewInfo";
import { QUICKSTART_ACTION_TYPE, QUICKSTART_METHOD } from "@/hooks/widgets/quickStartFlow";
import { t } from "@/lang/i18n";
import { createInstance as createInstanceApi, uploadAddress } from "@/services/apis/instance";
import uploadService, { UploadFiles } from "@/services/uploadService";
import { parseForwardAddress } from "@/tools/protocol";
import { reportErrorMsg } from "@/tools/validator";
import { defaultInstanceInfo } from "@/types/const";
import {
  ArrowLeftOutlined,
  CheckOutlined,
  CloseOutlined,
  InfoCircleOutlined,
  UploadOutlined
} from "@ant-design/icons-vue";
import { message, Modal, type FormInstance, type UploadProps } from "ant-design-vue";
import type { Rule } from "ant-design-vue/es/form";
import { computed, createVNode, onUnmounted, reactive, ref } from "vue";
import DockerImageSelect from "../instance/dialogs/components/DockerImageSelect.vue";
import SelectUnzipCode from "../instance/dialogs/SelectUnzipCode.vue";

const selectUnzipCodeDialog = ref<InstanceType<typeof SelectUnzipCode>>();

const props = defineProps<{
  createMethod: QUICKSTART_METHOD;
  daemonId: string;
  appType?: string;
  categoryTitle?: string;
  selectedNode?: ComputedNodeInfo;
  onlineNodes?: ComputedNodeInfo[];
}>();

const emit = defineEmits<{
  nextStep: [instanceUuid: string];
  back: [];
  selectNode: [node: ComputedNodeInfo];
}>();

const zipCode = ref("utf-8");
const formRef = ref<FormInstance>();
const formData = reactive<IGlobalInstanceConfig>({
  ...defaultInstanceInfo,
  docker: { ...defaultInstanceInfo.docker }
});

const needUpload = computed(() => props.createMethod === QUICKSTART_METHOD.IMPORT);

function changeInstanceType(appType: string) {
  formData.type = appType;
  if (appType.includes(QUICKSTART_ACTION_TYPE.Minecraft)) {
    if (appType === TYPE_MINECRAFT_BUNGEECORD) {
      formData.stopCommand = "end";
    } else {
      formData.stopCommand = "stop";
    }
    return;
  }

  if (appType.includes(QUICKSTART_ACTION_TYPE.Bedrock)) {
    formData.stopCommand = "stop";
    return;
  }

  if (appType.includes(QUICKSTART_ACTION_TYPE.Terraria)) {
    formData.stopCommand = "stop";
    return;
  }

  if (
    appType.includes(QUICKSTART_ACTION_TYPE.SteamGameServer) ||
    appType.includes(QUICKSTART_ACTION_TYPE.AnyApp) ||
    appType === TYPE_UNIVERSAL
  ) {
    formData.stopCommand = "^c";
  }
}

const appTypeInstanceTypes: Record<string, string> = {
  [QUICKSTART_ACTION_TYPE.Minecraft]: TYPE_MINECRAFT_JAVA,
  [QUICKSTART_ACTION_TYPE.Bedrock]: TYPE_MINECRAFT_BEDROCK,
  [QUICKSTART_ACTION_TYPE.Hytale]: TYPE_HYTALE,
  [QUICKSTART_ACTION_TYPE.Terraria]: TYPE_TERRARIA,
  [QUICKSTART_ACTION_TYPE.SteamGameServer]: TYPE_STEAM_SERVER_UNIVERSAL,
  [QUICKSTART_ACTION_TYPE.AnyApp]: TYPE_UNIVERSAL
};

changeInstanceType(appTypeInstanceTypes[(props.appType ?? "").toLowerCase()] ?? TYPE_UNIVERSAL);

const instanceTypeEntries = computed(() => Object.entries(INSTANCE_TYPE_TRANSLATION));
const currentTypeLabel = computed(
  () =>
    (INSTANCE_TYPE_TRANSLATION as Record<string, string>)[formData.type] || formData.type || "--"
);

const deployMethodLabel = computed(() => {
  if (props.createMethod === QUICKSTART_METHOD.DOCKER) return t("TXT_CODE_bae487e4");
  if (props.createMethod === QUICKSTART_METHOD.IMPORT) return t("TXT_CODE_1bfd647d");
  return t("TXT_CODE_c14caab");
});

const stopPresets = ["^c", "stop", "end"];

const rules: Record<string, Rule[]> = {
  nickname: [{ required: true, message: t("TXT_CODE_68a504b3") }],
  stopCommand: [{ required: true, message: t("TXT_CODE_83053cd5") }]
};

const uFile = ref<File>();

const beforeUpload: UploadProps["beforeUpload"] = async (file) => {
  uFile.value = file;

  if (needUpload.value) {
    const extName = file.name.split(".").pop()?.toLowerCase() || "";
    if (!["zip", "jar"].includes(extName)) return reportErrorMsg(t("TXT_CODE_808e5ad9"));
    selectUnzipCodeDialog.value?.openDialog();
  } else {
    finalConfirm();
  }

  return false;
};

const setUnzipCode = async (code: string) => {
  zipCode.value = code;
  finalConfirm();
};

const finalConfirm = async () => {
  try {
    await formRef.value?.validate();
  } catch {
    return reportErrorMsg(t("TXT_CODE_47e21c80"));
  }
  const thisModal = Modal.confirm({
    title: t("TXT_CODE_2a3b0c17"),
    icon: createVNode(InfoCircleOutlined),
    content: needUpload.value ? t("TXT_CODE_e06841b5") : t("TXT_CODE_5deeefb5"),
    okText: t("TXT_CODE_d507abff"),
    async onOk() {
      thisModal.destroy();
      try {
        needUpload.value ? await selectedFile() : await createInstance();
      } catch (err: any) {
        return reportErrorMsg(err);
      }
    },
    onCancel() {}
  });
};

const uploadStarted = ref(false);
const uploadFileInstance = ref<UploadFiles>();
let uploadStartCallback: (() => void) | undefined = undefined;
let uploadEndCallback: (() => void) | undefined = undefined;
onUnmounted(() => {
  if (uploadFileInstance.value) {
    if (uploadStartCallback) uploadFileInstance.value.removeCallback("start", uploadStartCallback);
    if (uploadEndCallback) uploadFileInstance.value.removeCallback("end", uploadEndCallback);
  }
});

const { state: cfg, execute: getCfg } = uploadAddress();
const percentComplete = computed(() => {
  if (!uploadStarted.value) return 0;
  const uploadData = uploadService.uiData.value;
  if (!uploadData.current) return 0;
  return (uploadData.current[0] / uploadData.current[1]) * 100;
});

const percentText = () => {
  if (!uploadFileInstance.value) {
    return t("TXT_CODE_c17f6488");
  }

  if (uploadStarted.value) {
    return t("TXT_CODE_b625dbf0") + percentComplete.value.toFixed(0) + "%";
  } else {
    return t("TXT_CODE_f63c4be2", {
      n: uploadService.getFileNth(uploadFileInstance.value.id || "")
    });
  }
};

const selectedFile = async () => {
  try {
    if (!formData.cwd) formData.cwd = ".";
    if (formData.docker.image) formData.processType = "docker";
    await getCfg({
      params: {
        upload_dir: ".",
        daemonId: props.daemonId
      },
      data: formData
    });
    if (!cfg.value) throw new Error(t("TXT_CODE_e8ce38c2"));

    uploadStartCallback = () => {
      uploadStarted.value = true;
    };
    const addr = parseForwardAddress(getFileConfigAddr(cfg.value), "http");
    const task = uploadService.append(
      uFile.value!,
      addr,
      cfg.value.password,
      {
        overwrite: false,
        unzip: needUpload.value,
        code: zipCode.value
      },
      (task) => {
        task.addCallback("start", uploadStartCallback!);
      }
    );
    uploadFileInstance.value = task;
    const instanceUuid = cfg.value.instanceUuid;
    uploadEndCallback = () => {
      emit("nextStep", instanceUuid);
      return message.success(t("TXT_CODE_d28c05df"));
    };
    task.addCallback("end", uploadEndCallback);
  } catch (err: any) {
    console.error(err);
    return reportErrorMsg(err.message);
  }
};

const {
  state: newInstanceInfo,
  execute: executeCreateInstance,
  isLoading: createInstanceLoading
} = createInstanceApi();

const createInstance = async () => {
  try {
    if (!formData.cwd) formData.cwd = ".";
    if (formData.docker.image) formData.processType = "docker";
    await executeCreateInstance({
      params: {
        daemonId: props.daemonId
      },
      data: formData
    });
    if (newInstanceInfo.value) emit("nextStep", newInstanceInfo.value.instanceUuid);
    return message.success(t("TXT_CODE_d28c05df"));
  } catch (err: any) {
    return reportErrorMsg(err.message);
  }
};
</script>

<template>
  <a-form
    ref="formRef"
    :rules="rules"
    :model="formData"
    layout="vertical"
    autocomplete="off"
    class="ag-deploy-studio"
  >
    <!-- Left Column: Modular Sectioned Glass Cards -->
    <div class="ag-studio-main">
      <div v-if="createMethod === QUICKSTART_METHOD.DOCKER" class="ag-docker-banner">
        <InfoCircleOutlined />
        <span>{{ t("TXT_CODE_b51bac6f") }}</span>
      </div>

      <!-- Card 01: Identity & Runtime -->
      <section class="ag-studio-card">
        <header class="ag-card-eyebrow">
          <span class="ag-step-num">01</span>
          <span class="ag-step-name">{{ t("TXT_CODE_f70badb9") }} &amp; {{ t("TXT_CODE_2f291d8b") }}</span>
        </header>

        <a-form-item name="nickname" class="ag-form-block">
          <div class="ag-field-label require-field">{{ t("TXT_CODE_f70badb9") }}</div>
          <p class="ag-field-hint">{{ t("TXT_CODE_818928ba") }}</p>
          <a-input
            v-model:value="formData.nickname"
            class="ag-hero-input"
            :placeholder="t('TXT_CODE_475c5890')"
          />
        </a-form-item>

        <div class="ag-form-block">
          <div class="ag-field-label require-field">{{ t("TXT_CODE_2f291d8b") }}</div>
          <p class="ag-field-hint">{{ t("TXT_CODE_be608c82") }}</p>
          <div class="ag-type-pills" role="radiogroup">
            <button
              v-for="[key, label] in instanceTypeEntries"
              :key="key"
              type="button"
              class="ag-type-pill"
              :class="{ active: formData.type === key }"
              @click="changeInstanceType(key)"
            >
              {{ label }}
            </button>
          </div>
        </div>

        <template v-if="createMethod === QUICKSTART_METHOD.DOCKER">
          <div class="ag-section-divider" />
          <div class="ag-grid-2">
            <a-form-item class="ag-form-block">
              <div class="ag-field-label require-field">{{ t("TXT_CODE_d12f5b1c") }}</div>
              <p class="ag-field-hint">{{ t("TXT_CODE_c7a43089") }}</p>
              <DockerImageSelect
                :model-value="formData.docker.image ?? ''"
                :daemon-id="daemonId ?? ''"
                @update:model-value="(v: string) => (formData.docker.image = v)"
              />
            </a-form-item>

            <div class="ag-toggle-tile">
              <div>
                <div class="ag-field-label require-field">{{ t("TXT_CODE_5484094a") }}</div>
                <p class="ag-field-hint mb-0">{{ t("TXT_CODE_60dd05d5") }}</p>
              </div>
              <a-switch
                v-model:checked="formData.docker.changeWorkdir"
                :checked-value="true"
                :un-checked-value="false"
              >
                <template #checkedChildren><check-outlined /></template>
                <template #unCheckedChildren><close-outlined /></template>
              </a-switch>
            </div>
          </div>

          <div class="ag-grid-2 mt-16">
            <a-form-item name="cwd" class="ag-form-block">
              <div class="ag-field-label">{{ t("TXT_CODE_20d110b3") }}</div>
              <p class="ag-field-hint">{{ t("TXT_CODE_877eea45") }}</p>
              <a-input
                v-model:value="formData.cwd"
                class="ag-mono-input"
                :placeholder="t('TXT_CODE_a85091a4')"
              />
            </a-form-item>

            <a-form-item class="ag-form-block">
              <div class="ag-field-label">{{ t("TXT_CODE_81979d0f") }}</div>
              <p class="ag-field-hint">{{ t("TXT_CODE_3407250a") }}</p>
              <a-input
                v-model:value="formData.docker.workingDir"
                class="ag-mono-input"
                :placeholder="t('TXT_CODE_2082f659')"
              />
            </a-form-item>
          </div>
        </template>
      </section>

      <!-- Card 02: Execution & Commands -->
      <section class="ag-studio-card">
        <header class="ag-card-eyebrow">
          <span class="ag-step-num">02</span>
          <span class="ag-step-name">{{ t("TXT_CODE_d12fa808") }}</span>
        </header>

        <a-form-item name="startCommand" class="ag-form-block">
          <div class="ag-field-label">{{ t("TXT_CODE_d12fa808") }}</div>
          <p class="ag-field-hint">
            <span v-if="createMethod === QUICKSTART_METHOD.IMPORT">
              {{ t("TXT_CODE_17544b7b") }}
            </span>
            <span v-else-if="createMethod === QUICKSTART_METHOD.DOCKER">
              {{ t("TXT_CODE_26495d02") }}
            </span>
            <span v-else>
              {{ t("TXT_CODE_8c0db3f4") }}
            </span>
          </p>
          <div class="ag-cmd-box">
            <span class="ag-cmd-prompt">$</span>
            <textarea
              v-model="formData.startCommand"
              rows="2"
              class="ag-cmd-textarea"
              :placeholder="t('TXT_CODE_d4ad1dd')"
            />
          </div>
        </a-form-item>

        <a-form-item class="ag-form-block">
          <div class="ag-field-label">{{ t("TXT_CODE_2e2c6b7b") }}</div>
          <p class="ag-field-hint">{{ t("TXT_CODE_4f387c5a") }}</p>
          <div class="ag-cmd-box">
            <span class="ag-cmd-prompt">$</span>
            <textarea
              v-model="formData.updateCommand"
              rows="2"
              class="ag-cmd-textarea"
              :placeholder="t('TXT_CODE_36bd6348')"
            />
          </div>
        </a-form-item>

        <div class="ag-grid-2">
          <a-form-item
            v-if="createMethod === QUICKSTART_METHOD.EXIST"
            name="cwd"
            class="ag-form-block"
          >
            <div class="ag-field-label">{{ t("TXT_CODE_ee67e1a3") }}</div>
            <p class="ag-field-hint">{{ t("TXT_CODE_877eea45") }}</p>
            <a-input
              v-model:value="formData.cwd"
              class="ag-mono-input"
              :placeholder="t('TXT_CODE_a85091a4')"
            />
            <p class="ag-field-subhint">{{ t("TXT_CODE_instance.uploadFilesLater") }}</p>
          </a-form-item>

          <a-form-item name="stopCommand" class="ag-form-block">
            <div class="ag-label-with-chips">
              <span class="ag-field-label require-field">{{ t("TXT_CODE_11cfe3a1") }}</span>
              <div class="ag-stop-chips">
                <button
                  v-for="preset in stopPresets"
                  :key="preset"
                  type="button"
                  class="ag-mini-chip"
                  :class="{ active: formData.stopCommand === preset }"
                  @click="formData.stopCommand = preset"
                >
                  {{ preset }}
                </button>
              </div>
            </div>
            <p class="ag-field-hint">{{ t("TXT_CODE_7ec7ccb8") }}</p>
            <a-input
              v-model:value="formData.stopCommand"
              class="ag-mono-input"
              :placeholder="t('TXT_CODE_83053cd5')"
            />
          </a-form-item>
        </div>
      </section>

      <!-- Card 03 (Import Mode): Package Upload -->
      <section v-if="createMethod === QUICKSTART_METHOD.IMPORT" class="ag-studio-card">
        <header class="ag-card-eyebrow">
          <span class="ag-step-num">03</span>
          <span class="ag-step-name">{{ t("TXT_CODE_f9b6e61b") }}</span>
        </header>
        <p class="ag-field-hint">
          {{ t("TXT_CODE_510bd294") }} · {{ t("TXT_CODE_1561198c") }}
        </p>
        <div class="ag-upload-zone">
          <a-upload
            accept=".zip"
            :before-upload="beforeUpload"
            :max-count="1"
            :change="selectedFile"
            :disabled="percentComplete > 0 || uploadFileInstance != undefined"
          >
            <a-button
              :disabled="!formData.nickname"
              type="primary"
              :loading="percentComplete > 0 || uploadFileInstance != undefined"
            >
              <upload-outlined v-if="percentComplete == 0 && uploadFileInstance == undefined" />
              {{ percentText() }}
            </a-button>
          </a-upload>
          <span v-if="!formData.nickname" class="ag-upload-tip">
            {{ t("TXT_CODE_68a504b3") }}
          </span>
        </div>
      </section>
    </div>

    <!-- Right Column: Sticky Live Deployment Preview & Action Rail -->
    <aside class="ag-studio-rail">
      <div class="ag-summary-card">
        <div class="ag-summary-head">
          <span class="ag-summary-eyebrow">DEPLOY PREVIEW</span>
          <h3 class="ag-summary-title">
            {{ formData.nickname?.trim() || t("TXT_CODE_475c5890") }}
          </h3>
        </div>

        <div v-if="onlineNodes && onlineNodes.length > 1" class="ag-rail-node-switch">
          <span class="ag-summary-key">{{ t("TXT_CODE_b26a0528") }}</span>
          <div class="ag-rail-node-pills">
            <button
              v-for="node in onlineNodes"
              :key="node.uuid"
              type="button"
              class="ag-rail-node-pill"
              :class="{ active: node.uuid === daemonId }"
              @click="emit('selectNode', node)"
            >
              <i class="ag-online-dot" />
              <span>{{ node.remarks || node.ip }}</span>
            </button>
          </div>
        </div>

        <dl class="ag-summary-list">
          <div v-if="selectedNode" class="ag-summary-row">
            <dt>{{ t("TXT_CODE_b26a0528") }}</dt>
            <dd class="ag-mono">
              <i class="ag-online-dot" />
              {{ selectedNode.remarks || selectedNode.ip }}
            </dd>
          </div>
          <div class="ag-summary-row">
            <dt>{{ t("TXT_CODE_49981cb9") }}</dt>
            <dd>{{ deployMethodLabel }}</dd>
          </div>
          <div class="ag-summary-row">
            <dt>{{ t("TXT_CODE_2f291d8b") }}</dt>
            <dd>{{ currentTypeLabel }}</dd>
          </div>
          <div v-if="createMethod === QUICKSTART_METHOD.DOCKER" class="ag-summary-row">
            <dt>{{ t("TXT_CODE_d12f5b1c") }}</dt>
            <dd class="ag-mono">{{ formData.docker.image || "--" }}</dd>
          </div>
          <div class="ag-summary-row">
            <dt>{{ t("TXT_CODE_ee67e1a3") }}</dt>
            <dd class="ag-mono">{{ formData.cwd?.trim() || t("TXT_CODE_a85091a4") }}</dd>
          </div>
          <div class="ag-summary-row">
            <dt>{{ t("TXT_CODE_11cfe3a1") }}</dt>
            <dd class="ag-mono">{{ formData.stopCommand || "^c" }}</dd>
          </div>
        </dl>

        <div v-if="formData.startCommand?.trim()" class="ag-cmd-preview">
          <span class="ag-cmd-preview-label">$ {{ t("TXT_CODE_d12fa808") }}</span>
          <code>{{ formData.startCommand.trim() }}</code>
        </div>

        <div class="ag-summary-actions">
          <a-button
            v-if="createMethod !== QUICKSTART_METHOD.IMPORT"
            type="primary"
            block
            size="large"
            :loading="createInstanceLoading"
            @click="finalConfirm"
          >
            {{ t("TXT_CODE_5a74975b") }} →
          </a-button>

          <a-button
            block
            :disabled="percentComplete > 0 || uploadFileInstance != undefined"
            @click="emit('back')"
          >
            <template #icon>
              <ArrowLeftOutlined />
            </template>
            {{ t("TXT_CODE_c14b2ea3") }}
          </a-button>

          <p v-if="createMethod !== QUICKSTART_METHOD.IMPORT" class="ag-summary-note">
            {{ t("TXT_CODE_7da6e84") }}
          </p>
        </div>
      </div>
    </aside>
  </a-form>

  <SelectUnzipCode ref="selectUnzipCodeDialog" @select-code="setUnzipCode" />
</template>

<style lang="scss" scoped>
.ag-deploy-studio {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 360px;
  gap: 24px;
  align-items: start;
  width: 100%;
  text-align: left;
}

.ag-studio-main {
  display: flex;
  flex-direction: column;
  gap: 20px;
  min-width: 0;
}

.ag-studio-card {
  padding: 26px 28px;
  border-radius: var(--radius-surface);
  border: 1px solid var(--border);
  background: var(--surface);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  box-shadow: var(--shadow-card);
}

.ag-card-eyebrow {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 20px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--border);
}

.ag-step-num {
  display: inline-grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border-radius: var(--radius-pill);
  background: var(--pill-bg);
  color: var(--pill-txt);
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 650;
}

.ag-step-name {
  font-size: 15px;
  font-weight: 600;
  letter-spacing: -0.015em;
  color: var(--text);
}

.ag-docker-banner {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 12px 16px;
  border-radius: 16px;
  background: var(--surface);
  border: 1px solid var(--border);
  color: var(--text-2);
  font-size: 13px;
}

.ag-form-block {
  margin-bottom: 18px;

  &:last-child {
    margin-bottom: 0;
  }
}

.ag-field-label {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--text);
  margin-bottom: 4px;
}

.ag-field-hint {
  margin: 0 0 10px;
  font-size: 12.5px;
  color: var(--text-3);
  line-height: 1.5;
}

.ag-field-subhint {
  margin: 6px 0 0;
  font-size: 12px;
  color: var(--text-3);
}

.ag-hero-input {
  height: 44px;
  font-size: 15px;
}

.ag-mono-input {
  font-family: var(--font-mono);
}

.ag-type-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.ag-type-pill {
  padding: 7px 14px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border);
  background: var(--surface-soft);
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

  &.active {
    background: var(--pill-bg);
    border-color: var(--pill-bg);
    color: var(--pill-txt);
    font-weight: 600;
  }
}

.ag-section-divider {
  height: 1px;
  background: var(--border);
  margin: 22px 0;
}

.ag-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px;
  align-items: start;
}

.ag-toggle-tile {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 16px 18px;
  border-radius: 16px;
  border: 1px solid var(--border);
  background: var(--surface-soft);
}

.ag-cmd-box {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 12px 14px;
  border-radius: 16px;
  border: 1px solid var(--border);
  background: var(--surface-soft);
  transition:
    border-color 0.16s ease,
    background-color 0.16s ease,
    box-shadow 0.16s ease;

  &:focus-within {
    border-color: var(--border-hover);
    background: var(--surface-solid);
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--text) 7%, transparent);
  }
}

.ag-cmd-prompt {
  font-family: var(--font-mono);
  font-size: 13px;
  font-weight: 600;
  color: var(--text-3);
  line-height: 1.6;
  user-select: none;
}

.ag-cmd-textarea {
  flex: 1;
  min-width: 0;
  border: none;
  outline: none;
  resize: none;
  background: transparent;
  color: var(--text);
  font-family: var(--font-mono);
  font-size: 13px;
  line-height: 1.6;

  &::placeholder {
    color: var(--text-3);
    font-family: var(--font-sans);
  }
}

.ag-label-with-chips {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 4px;
}

.ag-stop-chips {
  display: flex;
  align-items: center;
  gap: 4px;
}

.ag-mini-chip {
  padding: 1px 8px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border);
  background: transparent;
  color: var(--text-3);
  font-family: var(--font-mono);
  font-size: 11px;
  cursor: pointer;
  transition: all 0.14s ease;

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

.ag-upload-zone {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
  padding: 20px;
  border-radius: 16px;
  border: 1px dashed var(--border-hover);
  background: var(--surface-soft);
}

.ag-upload-tip {
  font-size: 12.5px;
  color: var(--text-3);
}

// Right Sticky Rail
.ag-studio-rail {
  position: sticky;
  top: 84px;
}

.ag-summary-card {
  padding: 24px;
  border-radius: var(--radius-surface);
  border: 1px solid var(--border);
  background: var(--surface);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  box-shadow: var(--shadow-card);
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.ag-summary-head {
  padding-bottom: 14px;
  border-bottom: 1px solid var(--border);
}

.ag-summary-eyebrow {
  display: block;
  font-family: var(--font-mono);
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 0.08em;
  color: var(--text-3);
  margin-bottom: 6px;
}

.ag-summary-title {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  letter-spacing: -0.02em;
  color: var(--text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ag-rail-node-switch {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.ag-summary-key {
  font-size: 11.5px;
  color: var(--text-3);
}

.ag-rail-node-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.ag-rail-node-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 11px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border);
  background: var(--surface-soft);
  color: var(--text-2);
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.14s ease;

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

.ag-online-dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: var(--ok);
  display: inline-block;
  flex-shrink: 0;
}

.ag-summary-list {
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 11px;
}

.ag-summary-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 12.5px;

  dt {
    color: var(--text-3);
    flex-shrink: 0;
  }

  dd {
    margin: 0;
    color: var(--text);
    font-weight: 500;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    max-width: 65%;

    &.ag-mono {
      font-family: var(--font-mono);
      font-size: 12px;
    }
  }
}

.ag-cmd-preview {
  padding: 12px 14px;
  border-radius: 14px;
  background: var(--surface-soft);
  border: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  gap: 4px;

  .ag-cmd-preview-label {
    font-family: var(--font-mono);
    font-size: 10.5px;
    color: var(--text-3);
  }

  code {
    font-family: var(--font-mono);
    font-size: 12px;
    color: var(--text);
    word-break: break-all;
    white-space: pre-wrap;
  }
}

.ag-summary-actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-top: 14px;
  border-top: 1px solid var(--border);
}

.ag-summary-note {
  margin: 2px 0 0;
  font-size: 11.5px;
  color: var(--text-3);
  text-align: center;
  line-height: 1.5;
}

@media (max-width: 1040px) {
  .ag-deploy-studio {
    grid-template-columns: 1fr;
  }

  .ag-studio-rail {
    position: static;
  }
}

@media (max-width: 680px) {
  .ag-studio-card {
    padding: 20px 18px;
  }

  .ag-grid-2 {
    grid-template-columns: 1fr;
  }
}
</style>
