<script setup lang="ts">
import connectErrorImage from "@/assets/daemon_connection_error.png";
import { useCommandHistory } from "@/hooks/useCommandHistory";
import { useXhrPollError } from "@/hooks/useXhrPollError";
import { t } from "@/lang/i18n";
import { getInstanceOutputLog } from "@/services/apis/instance";
import { useLayoutContainerStore } from "@/stores/useLayoutContainerStore";
import { DeleteOutlined, LoadingOutlined } from "@ant-design/icons-vue";
import { Terminal } from "@xterm/xterm";
import { message } from "ant-design-vue";
import { onMounted, ref } from "vue";
import { encodeConsoleColor, type UseTerminalHook } from "../hooks/useTerminal";
import { getRandomId } from "../tools/randId";

const props = defineProps<{
  instanceId: string;
  daemonId: string;
  height: string;
  useTerminalHook: UseTerminalHook;
}>();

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

const socketError = ref<Error>();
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

// Initialize the terminal when the component is mounted.
// Do not reinitialize it in the parent component.
onMounted(async () => {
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
  <div class="console-wrapper">
    <div v-if="!isConnect" class="terminal-loading">
      <LoadingOutlined style="font-size: 48px; color: rgba(255, 255, 255, 0.72)" />
    </div>

    <div class="ag-console-shell">
      <div class="ag-console-chrome">
        <div class="ag-console-chrome-left">
          <span class="ag-conn-dot" :class="{ connected: isConnect }" />
          <span class="ag-chrome-label">CONSOLE</span>
        </div>

        <a-tooltip placement="top">
          <template #title>
            <span>{{ t("TXT_CODE_b1e2e1b4") }}</span>
          </template>
          <button type="button" class="ag-chrome-btn" @click="clearTerminal()">
            <delete-outlined />
            <span>{{ t("TXT_CODE_b1e2e1b4") }}</span>
          </button>
        </a-tooltip>
      </div>

      <div class="terminal-wrapper">
        <div class="terminal-container">
          <div
            v-if="!containerState.isDesignMode"
            :id="terminalDomId"
            :style="{ height: props.height }"
          ></div>
          <div v-else :style="{ height: props.height }">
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
          <span class="ag-cmd-prompt">$</span>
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

    <!-- Error Dialog -->
    <div v-if="socketError" class="error-card">
      <div class="error-card-container">
        <a-typography-title :level="5">{{ $t("TXT_CODE_6929b0b2") }}</a-typography-title>
        <a-typography-paragraph>
          {{ $t("TXT_CODE_812a629e") + socketAddress }}
        </a-typography-paragraph>
        <div>
          <img :src="connectErrorImage" style="width: 100%; height: 110px; object-fit: contain" />
        </div>
        <a-typography-title :level="5">{{ $t("TXT_CODE_9c95b60f") }}</a-typography-title>
        <a-typography-paragraph>
          <pre style="font-size: 12px"><code>{{ socketError?.message||"" }}</code></pre>

          <div v-if="isXhrPollError" style="font-size: 12px">
            <span> {{ xhrPollErrorReason }}</span>
          </div>
        </a-typography-paragraph>
        <a-typography-paragraph v-if="isXhrPollError">
          <div class="flex" style="gap: 8px; font-size: 12px">
            <span>
              <strong>{{ $t("TXT_CODE_d4c8fb3b") }}</strong>
            </span>
            <a
              href="https://docs.mcsmanager.com/ops/proxy_https.html"
              target="_blank"
              rel="noopener noreferrer"
            >
              {{ $t("TXT_CODE_9b3ce825") }}
            </a>
            <span>|</span>
            <a
              href="https://docs.mcsmanager.com/ops/mcsm_network.html"
              target="_blank"
              rel="noopener noreferrer"
            >
              {{ $t("TXT_CODE_10cc2794") }}
            </a>
          </div>
        </a-typography-paragraph>
        <a-typography-title :level="5">{{ $t("TXT_CODE_f1c96d8a") }}</a-typography-title>
        <a-typography-paragraph>
          <ul>
            <li>{{ $t("TXT_CODE_ceba9262") }}</li>
            <li>{{ $t("TXT_CODE_84099e5") }}</li>
            <li>{{ $t("TXT_CODE_86ff658a") }}</li>
          </ul>
          <div class="flex flex-center">
            <a-typography-link @click="refreshPage">
              {{ $t("TXT_CODE_f8b28901") }}
            </a-typography-link>
          </div>
        </a-typography-paragraph>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.error-card {
  position: absolute;
  inset: 0;
  z-index: 10;
  border-radius: var(--radius-surface);
  background: rgba(11, 12, 16, 0.55);
  backdrop-filter: blur(8px);
  display: flex;
  align-items: center;
  justify-content: center;

  .error-card-container {
    overflow: hidden;
    max-width: 460px;
    border: 1px solid var(--border) !important;
    background-color: var(--surface-solid);
    border-radius: var(--radius-panel);
    padding: 20px 22px;
    box-shadow: var(--shadow-lift);
  }

  @media (max-width: 992px) {
    .error-card-container {
      max-width: 90vw !important;
    }
  }
}

.console-wrapper {
  position: relative;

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
    padding: 10px 16px;
    border-bottom: 1px solid rgba(255, 255, 255, 0.07);
    background: rgba(255, 255, 255, 0.025);
  }

  .ag-console-chrome-left {
    display: inline-flex;
    align-items: center;
    gap: 8px;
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
  }

  .ag-cmd-prompt {
    font-family: var(--font-mono);
    font-size: 14px;
    font-weight: 650;
    color: #34d399;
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

  .terminal-design-tip {
    color: rgba(255, 255, 255, 0.584);
  }
}
</style>
