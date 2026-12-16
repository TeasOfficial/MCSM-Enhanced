<script setup lang="ts">
import { useCommandHistory } from "@/hooks/useCommandHistory";
import { useXhrPollError } from "@/hooks/useXhrPollError";
import { t } from "@/lang/i18n";
import { getInstanceOutputLog } from "@/services/apis/instance";
import { useLayoutContainerStore } from "@/stores/useLayoutContainerStore";
import {
  DeleteOutlined,
  FullscreenExitOutlined,
  FullscreenOutlined,
  LoadingOutlined
} from "@ant-design/icons-vue";
import { Terminal } from "@xterm/xterm";
import { message } from "ant-design-vue";
import { onMounted, onUnmounted, ref, watch } from "vue";
import { encodeConsoleColor, type UseTerminalHook } from "../hooks/useTerminal";
import { getRandomId } from "../tools/randId";

const props = withDefaults(
  defineProps<{
    instanceId: string;
    daemonId: string;
    height: string;
    useTerminalHook: UseTerminalHook;
    fillHeight?: boolean;
  }>(),
  {
    fillHeight: false
  }
);

const { containerState } = useLayoutContainerStore();

const {
  focusHistoryList,
  selectLocation,
  history,
  commandInputValue,
  handleHistorySelect,
  clickHistoryItem
} = useCommandHistory();

const {
  state,
  events,
  isConnect,
  socketAddress,
  execute: setUpTerminal,
  initTerminalWindow,
  sendCommand,
  clearTerminal,
  writeHistoryLog
} = props.useTerminalHook;

const instanceId = props.instanceId;
const daemonId = props.daemonId;

const terminalDomId = `terminal-window-${getRandomId()}`;

const isFullscreen = ref(false);
const socketError = ref<Error>();

watch(isFullscreen, (val) => {
  document.documentElement.classList.toggle("ag-terminal-fullscreen", val);
});

onUnmounted(() => {
  window.removeEventListener("keydown", handleFullscreenKeydown);
  document.documentElement.classList.remove("ag-terminal-fullscreen");
});
const { isXhrPollError, xhrPollErrorReason } = useXhrPollError(socketError);

let term: Terminal | undefined;

let inputRef = ref<HTMLElement | null>(null);

const handleSendCommand = () => {
  if (focusHistoryList.value) return;
  sendCommand(commandInputValue.value || "");
  commandInputValue.value = "";
};

const handleClickHistoryItem = (item: string) => {
  clickHistoryItem(item);
  inputRef.value?.focus();
};

const initTerminal = async () => {
  if (containerState.isDesignMode) return;
  const dom = document.getElementById(terminalDomId);
  if (dom) {
    const term = initTerminalWindow(dom);
    return term;
  }
  throw new Error(t("TXT_CODE_42bcfe0c"));
};

events.on("opened", () => {
  message.success(t("TXT_CODE_e13abbb1"));
});

events.on("stopped", () => {
  message.success(t("TXT_CODE_efb6d377"));
});

events.on("error", (error: Error) => {
  socketError.value = error;
});

events.on("connect", () => {
  socketError.value = undefined;
});

events.once("detail", async () => {
  try {
    const { value } = await getInstanceOutputLog().execute({
      params: { uuid: instanceId || "", daemonId: daemonId || "" }
    });

    if (value) {
      if (state.value?.config?.terminalOption?.haveColor) {
        await writeHistoryLog(encodeConsoleColor(value));
      } else {
        await writeHistoryLog(value);
      }
    }
  } catch (error: any) {}
});

const refreshPage = () => {
  window.location.reload();
};

const handleFullscreenKeydown = (event: KeyboardEvent) => {
  if (event.key === "Escape" && isFullscreen.value) {
    isFullscreen.value = false;
  }
};

// Initialize the terminal when the component is mounted.
// Do not reinitialize it in the parent component.
onMounted(async () => {
  window.addEventListener("keydown", handleFullscreenKeydown);
  try {
    if (instanceId && daemonId) {
      await setUpTerminal({
        instanceId,
        daemonId
      });
    }
    term = await initTerminal();
  } catch (error: any) {
    console.error(error);
    throw error;
  }
});
</script>

<template>
  <!-- Weightless Obsidian Console Shell -->
  <div
    class="console-wrapper"
    :class="{ 'is-fill-height': props.fillHeight, 'is-fullscreen': isFullscreen }"
  >
    <div v-if="!isConnect && !socketError" class="terminal-loading">
      <LoadingOutlined style="font-size: 48px; color: rgba(255, 255, 255, 0.72)" />
    </div>

    <div class="ag-console-shell">
      <div class="ag-console-chrome">
        <div class="ag-console-chrome-left">
          <span class="ag-conn-dot" :class="{ connected: isConnect }" />
          <span class="ag-chrome-label">CONSOLE</span>
          <span
            class="ag-connection-state"
            :class="{
              'is-connected': isConnect,
              'is-disconnected': socketError
            }"
            aria-live="polite"
          >
            {{
              socketError
                ? t("TXT_CODE_ag.disconnected")
                : isConnect
                  ? t("TXT_CODE_ag.connected")
                  : t("TXT_CODE_ag.connecting")
            }}
          </span>
        </div>

        <div class="ag-console-chrome-center">
          <slot name="chrome-center" />
        </div>

        <div class="ag-console-chrome-right">
          <slot name="chrome-actions" />
          <a-tooltip placement="top">
            <template #title>
              <span>{{ t("TXT_CODE_b1e2e1b4") }}</span>
            </template>
            <button
              type="button"
              class="ag-chrome-btn ag-clear-btn"
              :aria-label="t('TXT_CODE_b1e2e1b4')"
              @click="clearTerminal()"
            >
              <delete-outlined />
              <span>{{ t("TXT_CODE_b1e2e1b4") }}</span>
            </button>
          </a-tooltip>
          <a-tooltip placement="top">
            <template #title>
              <span>
                {{ isFullscreen ? t("TXT_CODE_ag.exitFullscreen") : t("TXT_CODE_ag.fullscreen") }}
              </span>
            </template>
            <button
              type="button"
              class="ag-chrome-btn is-icon"
              :aria-label="
                isFullscreen ? t('TXT_CODE_ag.exitFullscreen') : t('TXT_CODE_ag.fullscreen')
              "
              @click="isFullscreen = !isFullscreen"
            >
              <FullscreenExitOutlined v-if="isFullscreen" />
              <FullscreenOutlined v-else />
            </button>
          </a-tooltip>
        </div>
      </div>

      <div class="terminal-wrapper">
        <div class="terminal-container">
          <div
            v-if="!containerState.isDesignMode"
            :id="terminalDomId"
            :style="{ height: props.fillHeight || isFullscreen ? '100%' : props.height }"
          ></div>
          <div v-else :style="{ height: props.fillHeight || isFullscreen ? '100%' : props.height }">
            <p class="terminal-design-tip">{{ $t("TXT_CODE_7ac6f85c") }}</p>
          </div>
        </div>
      </div>

      <div class="command-input">
        <div v-show="focusHistoryList" class="history">
          <li v-for="(item, key) in history" :key="item">
            <button
              type="button"
              class="ag-history-chip"
              :class="{ 'history-tag-selected': key === selectLocation }"
              @click="handleClickHistoryItem(item)"
            >
              {{ item.length > 22 ? item.slice(0, 22) + "…" : item }}
            </button>
          </li>
        </div>

        <div class="ag-cmd-dock">
          <span class="ag-cmd-prompt" aria-hidden="true">›</span>
          <input
            ref="inputRef"
            v-model="commandInputValue"
            type="text"
            class="ag-cmd-field"
            :placeholder="t('TXT_CODE_555e2c1b')"
            autofocus
            :disabled="containerState.isDesignMode || !isConnect"
            @keyup.enter="handleSendCommand"
            @keydown="handleHistorySelect"
          />
          <button
            type="button"
            class="ag-cmd-send"
            :disabled="containerState.isDesignMode || !isConnect"
            @click="handleSendCommand"
          >
            <span>{{ t("TXT_CODE_c60e4ac2") }}</span>
            <span aria-hidden="true">→</span>
          </button>
        </div>
      </div>
    </div>

    <!-- Weightless Connection Error Panel -->
    <div v-if="socketError" class="error-card">
      <div class="error-card-container">
        <div class="ag-err-head">
          <span class="ag-err-badge">
            <i class="ag-err-dot" />
            DISCONNECTED
          </span>
          <h3 class="ag-err-title">{{ $t("TXT_CODE_6929b0b2") }}</h3>
          <p class="ag-err-addr">
            <span>{{ $t("TXT_CODE_812a629e") }}</span>
            <code>{{ socketAddress }}</code>
          </p>
        </div>

        <!-- Inline Vector Connection Topology (offline-safe & theme-aware) -->
        <div class="ag-err-diagram" aria-hidden="true">
          <div class="ag-err-node">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <rect x="2" y="3" width="20" height="14" rx="2" />
              <line x1="8" y1="21" x2="16" y2="21" />
              <line x1="12" y1="17" x2="12" y2="21" />
            </svg>
            <span>Browser</span>
          </div>
          <div class="ag-err-link">
            <span class="ag-err-line" />
            <span class="ag-err-x">✕</span>
            <span class="ag-err-line" />
          </div>
          <div class="ag-err-node is-failed">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <rect x="2" y="4" width="20" height="7" rx="2" />
              <rect x="2" y="13" width="20" height="7" rx="2" />
              <circle cx="6" cy="7.5" r="1" fill="currentColor" />
              <circle cx="6" cy="16.5" r="1" fill="currentColor" />
            </svg>
            <span>Daemon</span>
          </div>
        </div>

        <div class="ag-err-section">
          <div class="ag-err-label">{{ $t("TXT_CODE_9c95b60f") }}</div>
          <pre class="ag-err-code"><code>{{ socketError?.message || "" }}</code></pre>
          <p v-if="isXhrPollError && xhrPollErrorReason" class="ag-err-hint">
            {{ xhrPollErrorReason }}
          </p>
          <div v-if="isXhrPollError" class="ag-err-docs">
            <span class="ag-err-docs-label">{{ $t("TXT_CODE_d4c8fb3b") }}</span>
            <a
              class="ag-err-doc-pill"
              href="https://docs.mcsmanager.com/ops/proxy_https.html"
              target="_blank"
              rel="noopener noreferrer"
            >
              {{ $t("TXT_CODE_9b3ce825") }} ↗
            </a>
            <a
              class="ag-err-doc-pill"
              href="https://docs.mcsmanager.com/ops/mcsm_network.html"
              target="_blank"
              rel="noopener noreferrer"
            >
              {{ $t("TXT_CODE_10cc2794") }} ↗
            </a>
          </div>
        </div>

        <div class="ag-err-section">
          <div class="ag-err-label">{{ $t("TXT_CODE_f1c96d8a") }}</div>
          <ol class="ag-err-tips">
            <li>{{ $t("TXT_CODE_ceba9262") }}</li>
            <li>{{ $t("TXT_CODE_84099e5") }}</li>
            <li>{{ $t("TXT_CODE_86ff658a") }}</li>
          </ol>
        </div>

        <div class="ag-err-foot">
          <button type="button" class="ag-err-retry" @click="refreshPage">
            {{ $t("TXT_CODE_f8b28901") }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.error-card {
  position: absolute;
  inset: 0;
  z-index: 15;
  padding: 20px;
  border-radius: var(--radius-surface);
  background: rgba(11, 12, 16, 0.56);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  display: flex;
  align-items: center;
  justify-content: center;
  overflow-y: auto;

  .error-card-container {
    width: min(460px, 100%);
    max-height: 100%;
    overflow-y: auto;
    border: 1px solid var(--border);
    background: var(--surface-solid);
    border-radius: var(--radius-panel);
    padding: 24px 26px;
    box-shadow: 0 24px 64px rgba(0, 0, 0, 0.36);
    text-align: left;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .ag-err-head {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .ag-err-badge {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    width: fit-content;
    padding: 3px 10px;
    border-radius: var(--radius-pill);
    background: color-mix(in srgb, var(--danger) 13%, transparent);
    color: var(--danger);
    font-family: var(--font-mono);
    font-size: 10.5px;
    font-weight: 650;
    letter-spacing: 0.06em;
  }

  .ag-err-dot {
    width: 6px;
    height: 6px;
    border-radius: 999px;
    background: currentColor;
  }

  .ag-err-title {
    margin: 2px 0 0;
    font-size: 19px;
    font-weight: 600;
    letter-spacing: -0.025em;
    color: var(--text);
    line-height: 1.25;
  }

  .ag-err-addr {
    margin: 0;
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
    font-size: 12.5px;
    color: var(--text-3);

    code {
      padding: 2px 8px;
      border-radius: var(--radius-pill);
      background: var(--surface-soft);
      border: 1px solid var(--border);
      color: var(--text-2);
      font-family: var(--font-mono);
      font-size: 11.5px;
      word-break: break-all;
    }
  }

  .ag-err-diagram {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 14px 18px;
    border-radius: 16px;
    background: var(--surface-soft);
    border: 1px solid var(--border);
  }

  .ag-err-node {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 6px 12px;
    border-radius: var(--radius-pill);
    background: var(--surface-solid);
    border: 1px solid var(--border);
    color: var(--text);
    font-family: var(--font-mono);
    font-size: 12px;
    font-weight: 550;

    &.is-failed {
      border-color: color-mix(in srgb, var(--danger) 40%, transparent);
      color: var(--danger);
    }
  }

  .ag-err-link {
    flex: 1;
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .ag-err-line {
    flex: 1;
    height: 1px;
    border-top: 1.5px dashed var(--border-hover);
  }

  .ag-err-x {
    display: inline-grid;
    place-items: center;
    width: 22px;
    height: 22px;
    border-radius: 999px;
    background: color-mix(in srgb, var(--danger) 15%, transparent);
    color: var(--danger);
    font-size: 11px;
    font-weight: 700;
  }

  .ag-err-section {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .ag-err-label {
    font-size: 12px;
    font-weight: 600;
    color: var(--text-2);
  }

  .ag-err-code {
    margin: 0;
    padding: 10px 14px;
    border-radius: 14px;
    background: var(--surface-soft);
    border: 1px solid var(--border);
    font-family: var(--font-mono);
    font-size: 12px;
    color: var(--danger);
    white-space: pre-wrap;
    word-break: break-word;
  }

  .ag-err-hint {
    margin: 0;
    font-size: 12.5px;
    color: var(--text-3);
    line-height: 1.55;
  }

  .ag-err-docs {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 2px;
  }

  .ag-err-docs-label {
    font-size: 12px;
    color: var(--text-3);
  }

  .ag-err-doc-pill {
    display: inline-flex;
    align-items: center;
    padding: 3px 10px;
    border-radius: var(--radius-pill);
    border: 1px solid var(--border);
    background: var(--surface-soft);
    color: var(--text-2);
    font-size: 11.5px;
    text-decoration: none;
    transition: all 0.14s ease;

    &:hover {
      border-color: var(--border-hover);
      color: var(--text);
      background: var(--surface-solid);
    }
  }

  .ag-err-tips {
    margin: 0;
    padding-left: 18px;
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 12.5px;
    color: var(--text-2);
    line-height: 1.55;
  }

  .ag-err-foot {
    padding-top: 4px;
    display: flex;
    justify-content: flex-end;
  }

  .ag-err-retry {
    width: 100%;
    height: 40px;
    border-radius: var(--radius-pill);
    border: none;
    background: var(--pill-bg);
    color: var(--pill-txt);
    font-family: inherit;
    font-size: 13.5px;
    font-weight: 600;
    cursor: pointer;
    transition: opacity 0.15s ease, transform 0.15s ease;

    &:hover {
      opacity: 0.88;
      transform: translateY(-1px);
    }
  }
}

.console-wrapper {
  position: relative;

  &.is-fill-height,
  &.is-fullscreen {
    height: 100%;
    min-height: 0;
    display: flex;
    flex-direction: column;

    .ag-console-shell {
      flex: 1;
      min-height: 0;
      display: flex;
      flex-direction: column;
    }

    .terminal-wrapper {
      flex: 1;
      min-height: 0;
      padding: 8px 12px;
      display: flex;
      flex-direction: column;
    }

    .terminal-container {
      flex: 1;
      min-height: 0;
      position: relative;
    }

    .ag-cmd-dock {
      padding: 8px 12px;
    }
  }

  &.is-fullscreen {
    position: fixed;
    inset: 0;
    z-index: 1040;
    width: 100vw;
    height: 100svh;

    .ag-console-shell {
      border-radius: 0;
      border: none;
    }
  }

  .terminal-loading {
    z-index: 12;
    position: absolute;
    top: 46%;
    left: 50%;
    transform: translate(-50%, -50%);
  }

  .ag-console-shell {
    border-radius: var(--radius-surface);
    border: 1px solid rgba(255, 255, 255, 0.09);
    background: #0f1117;
    box-shadow: 0 18px 46px rgba(0, 0, 0, 0.24);
    overflow: hidden;
  }

  .ag-console-chrome {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 9px 14px;
    border-bottom: 1px solid rgba(255, 255, 255, 0.07);
    background: rgba(255, 255, 255, 0.025);
    flex-shrink: 0;
  }

  .ag-console-chrome-left {
    display: inline-flex;
    align-items: center;
    gap: 9px;
    flex-shrink: 0;
  }

  .ag-connection-state {
    padding: 3px 8px;
    border: 1px solid rgba(255, 255, 255, 0.09);
    border-radius: var(--radius-pill);
    color: rgba(243, 245, 248, 0.54);
    background: rgba(255, 255, 255, 0.035);
    font-size: 10.5px;
    line-height: 1.2;
    white-space: nowrap;

    &.is-connected {
      color: #86efac;
      border-color: rgba(52, 211, 153, 0.2);
      background: rgba(52, 211, 153, 0.08);
    }

    &.is-disconnected {
      color: #fca5a5;
      border-color: rgba(248, 113, 113, 0.2);
      background: rgba(248, 113, 113, 0.08);
    }
  }

  .ag-console-chrome-center {
    flex: 1;
    min-width: 0;
    display: flex;
    justify-content: center;
    overflow: hidden;
  }

  .ag-console-chrome-right {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
  }

  .ag-conn-dot {
    width: 7px;
    height: 7px;
    border-radius: 999px;
    background: #fbbf24;

    &.connected {
      background: #34d399;
      box-shadow: 0 0 8px rgba(52, 211, 153, 0.55);
    }
  }

  .ag-chrome-label {
    font-family: var(--font-mono);
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.08em;
    color: rgba(243, 245, 248, 0.56);
  }

  .ag-chrome-btn {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 4px 11px;
    border-radius: var(--radius-pill);
    border: 1px solid rgba(255, 255, 255, 0.09);
    background: rgba(255, 255, 255, 0.04);
    color: rgba(243, 245, 248, 0.68);
    font-family: inherit;
    font-size: 11.5px;
    font-weight: 500;
    cursor: pointer;
    transition: all 0.15s ease;

    &:hover {
      background: rgba(255, 255, 255, 0.1);
      color: #f3f5f8;
      border-color: rgba(255, 255, 255, 0.18);
    }

    &.is-icon {
      padding: 4px 8px;
    }
  }

  .terminal-wrapper {
    position: relative;
    overflow: hidden;
    background-color: #0f1117;
    padding: 12px 16px;
    display: flex;
    flex-direction: column;

    .terminal-container {
      height: 100%;
    }
  }

  .command-input {
    position: relative;
    border-top: 1px solid rgba(255, 255, 255, 0.08);
    background: rgba(255, 255, 255, 0.025);

    .history {
      display: flex;
      gap: 6px;
      max-width: calc(100% - 24px);
      overflow-x: auto;
      z-index: 10;
      position: absolute;
      top: -40px;
      left: 12px;
      padding: 0;
      margin: 0;

      li {
        list-style: none;
      }

      &::-webkit-scrollbar {
        width: 0 !important;
        height: 0 !important;
      }
    }

    .ag-history-chip {
      padding: 4px 12px;
      border-radius: var(--radius-pill);
      border: 1px solid rgba(255, 255, 255, 0.14);
      background: rgba(18, 20, 27, 0.92);
      color: rgba(243, 245, 248, 0.8);
      font-family: var(--font-mono);
      font-size: 11.5px;
      white-space: nowrap;
      cursor: pointer;
      transition: all 0.14s ease;

      &:hover,
      &.history-tag-selected {
        background: #f3f5f8;
        border-color: #f3f5f8;
        color: #0b0c10;
        font-weight: 600;
      }
    }
  }

  .ag-cmd-dock {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 14px;
    background: rgba(255, 255, 255, 0.018);
  }

  .ag-cmd-prompt {
    font-family: var(--font-mono);
    font-size: 21px;
    font-weight: 500;
    line-height: 1;
    color: #6ee7b7;
    user-select: none;
    flex-shrink: 0;
  }

  .ag-cmd-field {
    flex: 1;
    min-width: 0;
    border: none;
    outline: none;
    background: transparent;
    color: #f3f5f8;
    font-family:
      "JetBrains Mono Variable", "JetBrains Mono", "Google Sans Code", "Cascadia Mono", "Consolas",
      "Google Sans SC", "DengXian", "等线", "Microsoft YaHei", monospace;
    font-size: 13.5px;
    line-height: 1.5;
    padding: 8px 10px;
    border: 1px solid rgba(255, 255, 255, 0.09);
    border-radius: 9px;
    background: rgba(0, 0, 0, 0.16);
    transition:
      border-color 0.15s ease,
      background-color 0.15s ease;

    &:focus {
      border-color: rgba(110, 231, 183, 0.42);
      background: rgba(0, 0, 0, 0.26);
    }

    &::placeholder {
      color: rgba(243, 245, 248, 0.36);
      font-family: var(--font-sans);
    }

    &:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }
  }

  .ag-cmd-send {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 32px;
    padding: 0 15px;
    border-radius: var(--radius-pill);
    border: none;
    background: #f3f5f8;
    color: #0b0c10;
    font-family: inherit;
    font-size: 12.5px;
    font-weight: 600;
    cursor: pointer;
    flex-shrink: 0;
    transition: opacity 0.15s ease, transform 0.15s ease;

    &:hover:not(:disabled) {
      opacity: 0.88;
      transform: translateY(-1px);
    }

    &:disabled {
      opacity: 0.35;
      cursor: not-allowed;
    }
  }

  @media (max-width: 540px) {
    .ag-console-chrome {
      padding: 8px 10px;
      gap: 6px;
    }

    .ag-console-chrome-center {
      display: none;
    }

    .ag-chrome-label {
      display: none;
    }

    .ag-chrome-btn {
      width: 32px;
      height: 30px;
      justify-content: center;
      padding: 4px;

      span {
        display: none;
      }
    }

    .ag-console-chrome-right {
      gap: 6px;
    }
  }

  .terminal-design-tip {
    color: rgba(255, 255, 255, 0.584);
  }
}
</style>
