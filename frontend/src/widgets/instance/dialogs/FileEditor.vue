<script setup lang="ts">
import Editor from "@/components/Editor.vue";
import { useKeyboardEvents } from "@/hooks/useKeyboardEvents";
import { useScreen } from "@/hooks/useScreen";
import { t } from "@/lang/i18n";
import { fileContent } from "@/services/apis/fileManager";
import { getFileExtName } from "@/tools/fileManager";
import { reportErrorMsg } from "@/tools/validator";
import {
  CloseOutlined,
  FullscreenExitOutlined,
  FullscreenOutlined,
  LoadingOutlined
} from "@ant-design/icons-vue";
import { message } from "ant-design-vue";
import { computed, onBeforeUnmount, ref } from "vue";

const emit = defineEmits(["save"]);

const open = ref(false);
const openEditor = ref(false);
const editorText = ref("");
const originalText = ref("");
const fileName = ref("");
const path = ref("");
const fullScreen = ref(false);

const { isPhone } = useScreen();

// eslint-disable-next-line no-unused-vars
let resolve: (t: string) => void;
// eslint-disable-next-line no-unused-vars
let reject: (e: Error) => void;

const props = defineProps<{
  daemonId: string;
  instanceId: string;
}>();

let useKeyboardEventsHooks: ReturnType<typeof useKeyboardEvents> | null = null;

const initKeydownListener = () => {
  useKeyboardEventsHooks?.removeKeydownListener();
  useKeyboardEventsHooks = useKeyboardEvents(
    { ctrl: true, alt: false, caseSensitive: false, key: "s" },
    async () => {
      try {
        await submitRequest();
        originalText.value = editorText.value;
        message.success(t("TXT_CODE_8f47d95"));
        emit("save");
      } catch (err: any) {
        return reportErrorMsg(err.message);
      }
    }
  );
  useKeyboardEventsHooks.startKeydownListener();
};

const openDialog = (_path: string, _fileName: string) => {
  fullScreen.value = isPhone.value;
  path.value = _path;
  fileName.value = _fileName;
  editorText.value = "";
  originalText.value = "";
  openEditor.value = false;
  open.value = true;
  initKeydownListener();
  return new Promise(async (_resolve, _reject) => {
    await render();
    resolve = _resolve;
    reject = _reject;
  });
};

const { state: text, execute, isLoading } = fileContent();
const render = async () => {
  try {
    await execute({
      params: {
        daemonId: props.daemonId,
        uuid: props.instanceId
      },
      data: {
        target: path.value
      }
    });

    if (text.value) {
      typeof text.value === "boolean" ? (editorText.value = "") : (editorText.value = text.value);
    }
    originalText.value = editorText.value;
    openEditor.value = true;
  } catch (err: any) {
    console.error(err.message);
    return reportErrorMsg(err.message);
  }
};

const submitRequest = async () => {
  await execute({
    params: {
      daemonId: props.daemonId,
      uuid: props.instanceId
    },
    data: {
      target: path.value,
      text: editorText.value
    }
  });
};

const submit = async () => {
  try {
    await submitRequest();
    originalText.value = editorText.value;
    message.success(t("TXT_CODE_a7907771"));
    cancel();
    resolve?.(editorText.value);
    emit("save");
  } catch (err: any) {
    console.error(err.message);
    reject?.(err);
    return reportErrorMsg(err.message);
  }
};

const cancel = async () => {
  useKeyboardEventsHooks?.removeKeydownListener();
  useKeyboardEventsHooks = null;
  open.value = openEditor.value = false;
  resolve?.(editorText.value);
};

const isDirty = computed(() => openEditor.value && editorText.value !== originalText.value);
const lineCount = computed(() => (editorText.value ? editorText.value.split(/\r?\n/).length : 0));
const charCount = computed(() => editorText.value.length);
const fileExt = computed(() => getFileExtName(fileName.value).toUpperCase() || "TEXT");

onBeforeUnmount(() => {
  useKeyboardEventsHooks?.removeKeydownListener();
  useKeyboardEventsHooks = null;
});

defineExpose({
  openDialog
});
</script>

<template>
  <Teleport to="body">
    <Transition name="ag-studio-fade">
      <div
        v-if="open"
        class="ag-studio-backdrop"
        :class="{ 'is-fullscreen': fullScreen || isPhone }"
      >
        <section
          class="ag-studio-shell"
          :class="{ 'is-fullscreen': fullScreen || isPhone }"
          role="dialog"
          aria-modal="true"
          :aria-label="fileName"
        >
          <!-- Top Chrome Bar -->
          <header class="ag-studio-chrome">
            <div class="ag-studio-chrome-left">
              <span class="ag-studio-ext">{{ fileExt }}</span>
              <h2 class="ag-studio-filename" :title="fileName">{{ fileName }}</h2>
              <span v-if="isDirty" class="ag-studio-dirty" aria-label="Unsaved changes" />
              <span v-if="path && !isPhone" class="ag-studio-path" :title="path">{{ path }}</span>
            </div>

            <div class="ag-studio-chrome-right">
              <kbd v-if="!isPhone" class="ag-studio-kbd">Ctrl+S</kbd>

              <button
                v-if="!isPhone"
                type="button"
                class="ag-studio-icon-btn"
                :aria-label="fullScreen ? 'Exit fullscreen' : 'Fullscreen'"
                @click="fullScreen = !fullScreen"
              >
                <FullscreenExitOutlined v-if="fullScreen" />
                <FullscreenOutlined v-else />
              </button>

              <button type="button" class="ag-studio-discard" @click="cancel">
                {{ t("TXT_CODE_3b1cc020") }}
              </button>

              <button
                type="button"
                class="ag-studio-save"
                :disabled="isLoading || !openEditor"
                @click="submit"
              >
                <LoadingOutlined v-if="isLoading" />
                <span>{{ t("TXT_CODE_abfe9512") }}</span>
              </button>

              <button
                type="button"
                class="ag-studio-icon-btn"
                aria-label="Close"
                @click="cancel"
              >
                <CloseOutlined />
              </button>
            </div>
          </header>

          <!-- Editor Body -->
          <div class="ag-studio-body">
            <Editor
              v-if="openEditor"
              v-model:text="editorText"
              :filename="fileName"
              height="100%"
            />
            <div v-else class="ag-studio-skeleton" aria-busy="true">
              <div
                v-for="row in 12"
                :key="row"
                class="ag-studio-skel-line"
                :style="{ width: `${45 + ((row * 17) % 45)}%` }"
              />
            </div>
          </div>

          <!-- Slim Bottom Status Bar -->
          <footer class="ag-studio-status">
            <div class="ag-studio-status-group">
              <span>UTF-8</span>
              <span aria-hidden="true">·</span>
              <span>{{ fileExt }}</span>
            </div>
            <div class="ag-studio-status-group">
              <span>{{ lineCount }} lines</span>
              <span aria-hidden="true">·</span>
              <span>{{ charCount }} chars</span>
            </div>
          </footer>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<style lang="scss" scoped>
.ag-studio-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1050;
  padding: 24px;
  background: rgba(11, 12, 16, 0.58);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  display: flex;
  align-items: center;
  justify-content: center;

  &.is-fullscreen {
    padding: 0;
  }
}

.ag-studio-shell {
  width: min(1320px, calc(100vw - 48px));
  height: min(86svh, 880px);
  background: #0f1117;
  border-radius: var(--radius-surface);
  border: 1px solid rgba(255, 255, 255, 0.09);
  box-shadow: 0 28px 80px rgba(0, 0, 0, 0.45);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  text-align: left;

  &.is-fullscreen {
    width: 100vw;
    height: 100svh;
    border-radius: 0;
    border: none;
  }
}

.ag-studio-chrome {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 11px 16px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.07);
  background: rgba(255, 255, 255, 0.025);
  flex-shrink: 0;
}

.ag-studio-chrome-left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  flex: 1;
}

.ag-studio-ext {
  flex-shrink: 0;
  padding: 2px 9px;
  border-radius: var(--radius-pill);
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(255, 255, 255, 0.06);
  color: rgba(243, 245, 248, 0.78);
  font-family: var(--font-mono);
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 0.05em;
}

.ag-studio-filename {
  margin: 0;
  color: #f3f5f8;
  font-family: var(--font-mono);
  font-size: 13.5px;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 320px;
}

.ag-studio-dirty {
  width: 7px;
  height: 7px;
  border-radius: 999px;
  background: #fbbf24;
  box-shadow: 0 0 8px rgba(251, 191, 36, 0.55);
  flex-shrink: 0;
}

.ag-studio-path {
  color: rgba(243, 245, 248, 0.42);
  font-family: var(--font-mono);
  font-size: 11.5px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  min-width: 0;
}

.ag-studio-chrome-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.ag-studio-kbd {
  padding: 2px 8px;
  border-radius: 7px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.04);
  color: rgba(243, 245, 248, 0.5);
  font-family: var(--font-mono);
  font-size: 11px;
  line-height: 1.4;
}

.ag-studio-icon-btn {
  width: 30px;
  height: 30px;
  border-radius: var(--radius-pill);
  border: 1px solid rgba(255, 255, 255, 0.09);
  background: rgba(255, 255, 255, 0.04);
  color: rgba(243, 245, 248, 0.68);
  display: inline-grid;
  place-items: center;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.15s ease;

  &:hover {
    background: rgba(255, 255, 255, 0.1);
    border-color: rgba(255, 255, 255, 0.18);
    color: #f3f5f8;
  }
}

.ag-studio-discard {
  height: 30px;
  padding: 0 13px;
  border-radius: var(--radius-pill);
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.04);
  color: rgba(243, 245, 248, 0.78);
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s ease;

  &:hover {
    background: rgba(255, 255, 255, 0.1);
    border-color: rgba(255, 255, 255, 0.2);
    color: #f3f5f8;
  }
}

.ag-studio-save {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 15px;
  border-radius: var(--radius-pill);
  border: none;
  background: #f3f5f8;
  color: #0b0c10;
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  transition: opacity 0.15s ease, transform 0.15s ease;

  &:hover:not(:disabled) {
    opacity: 0.9;
    transform: translateY(-1px);
  }

  &:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }
}

.ag-studio-body {
  flex: 1;
  min-height: 0;
  overflow: hidden;
  background: #0f1117;
}

.ag-studio-skeleton {
  height: 100%;
  padding: 20px 24px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.ag-studio-skel-line {
  height: 14px;
  border-radius: 6px;
  background: linear-gradient(
    90deg,
    rgba(255, 255, 255, 0.04) 25%,
    rgba(255, 255, 255, 0.08) 50%,
    rgba(255, 255, 255, 0.04) 75%
  );
  background-size: 200% 100%;
  animation: ag-shimmer 1.4s infinite linear;
}

.ag-studio-status {
  height: 28px;
  padding: 0 16px;
  border-top: 1px solid rgba(255, 255, 255, 0.07);
  background: rgba(255, 255, 255, 0.02);
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-family: var(--font-mono);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  color: rgba(243, 245, 248, 0.46);
  flex-shrink: 0;
  user-select: none;
}

.ag-studio-status-group {
  display: inline-flex;
  align-items: center;
  gap: 7px;
}

.ag-studio-fade-enter-active,
.ag-studio-fade-leave-active {
  transition: opacity 0.18s ease;

  .ag-studio-shell {
    transition: transform 0.2s var(--motion-ease), opacity 0.18s ease;
  }
}

.ag-studio-fade-enter-from,
.ag-studio-fade-leave-to {
  opacity: 0;

  .ag-studio-shell {
    transform: translateY(8px) scale(0.988);
    opacity: 0;
  }
}

@keyframes ag-shimmer {
  0% {
    background-position: 200% 0;
  }
  100% {
    background-position: -200% 0;
  }
}
</style>
