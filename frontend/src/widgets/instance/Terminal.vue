<script setup lang="ts">
import CardPanel from "@/components/CardPanel.vue";
import { openInstanceReinstallDialog, openRenewalDialog } from "@/components/fc";
import IconBtn from "@/components/IconBtn.vue";
import TerminalCore from "@/components/TerminalCore.vue";
import TerminalTopTags from "@/components/TerminalTopTags.vue";
import { useLayoutCardTools } from "@/hooks/useCardTools";
import { useInstancePermission } from "@/hooks/useInstancePermission";
import { INSTANCE_TYPE_TRANSLATION, verifyEULA } from "@/hooks/useInstance";
import { useScreen } from "@/hooks/useScreen";
import { t } from "@/lang/i18n";
import {
  killInstance,
  openInstance,
  restartInstance,
  stopInstance,
  updateInstance
} from "@/services/apis/instance";
import { useAppStateStore } from "@/stores/useAppStateStore";
import { sleep } from "@/tools/common";
import { reportErrorMsg } from "@/tools/validator";
import type { LayoutCard } from "@/types";
import { INSTANCE_CRASH_TIMEOUT, INSTANCE_STATUS } from "@/types/const";
import {
  CloseOutlined,
  CloudDownloadOutlined,
  DownOutlined,
  InteractionOutlined,
  LaptopOutlined,
  MoneyCollectOutlined,
  PauseCircleOutlined,
  PlayCircleOutlined,
  RedoOutlined
} from "@ant-design/icons-vue";
import { Modal } from "ant-design-vue";
import { computed, h, onUnmounted } from "vue";
import { GLOBAL_INSTANCE_NAME } from "../../config/const";
import { useTerminal, type UseTerminalHook } from "../../hooks/useTerminal";
import { arrayFilter } from "../../tools/array";

const props = defineProps<{
  card: LayoutCard;
}>();

const { isPhone } = useScreen();
const { state, isAdmin } = useAppStateStore();
const { hasPermission: hasInstancePermission } = useInstancePermission();
const { getMetaOrRouteValue } = useLayoutCardTools(props.card);

// The `useTerminal` is shared by this component and `TerminalCore`.
// Please do not initialize `useTerminal` in this component; all initialization logic should be placed in its child component `TerminalCore.vue`.
// The state of the shared terminal is used here.
const terminalHook: UseTerminalHook = useTerminal();
const {
  state: instanceInfo,
  isStopped,
  isRunning,
  isBuys,
  isGlobalTerminal,
  isDockerMode,
  clearTerminal
} = terminalHook;

const instanceId = getMetaOrRouteValue("instanceId");
const daemonId = getMetaOrRouteValue("daemonId");
const viewType = getMetaOrRouteValue("viewType", false);
const innerTerminalType = computed(() => props.card.width === 12 && viewType === "inner");
const instanceTypeText = computed(
  () => INSTANCE_TYPE_TRANSLATION[instanceInfo.value?.config.type ?? -1]
);

const { execute: requestOpenInstance, isLoading: isOpenInstanceLoading } = openInstance();

let checkRunningTimer: NodeJS.Timeout;
const toOpenInstance = async () => {
  if (checkRunningTimer) clearTimeout(checkRunningTimer);
  clearTerminal();
  try {
    if (instanceInfo.value?.config?.type?.startsWith("minecraft/java")) {
      const flag = await verifyEULA(instanceId ?? "", daemonId ?? "");
      if (!flag) return;
      await sleep(1000);
    }

    await requestOpenInstance({
      params: {
        uuid: instanceId ?? "",
        daemonId: daemonId ?? ""
      }
    });

    checkRunningTimer = setTimeout(() => {
      if (terminalHook.isStopped.value) {
        Modal.error({
          title: t("TXT_CODE_ac405b50"),
          content: h("div", [
            h("p", t("TXT_CODE_3409258a")),
            h("p", `${t("TXT_CODE_973414e1")}：${instanceInfo.value?.config.startCommand || ""}`),
            isDockerMode.value &&
              h("p", `${t("TXT_CODE_44b585c7")}：${instanceInfo.value?.config.docker.image || ""}`)
          ])
        });
      }
    }, INSTANCE_CRASH_TIMEOUT);
  } catch (error: any) {
    reportErrorMsg(error);
  }
};

const updateCmd = computed(() => (instanceInfo.value?.config.updateCommand ? true : false));
const instanceStatusText = computed(() => INSTANCE_STATUS[instanceInfo.value?.status ?? -1]);
const quickOperations = computed(() =>
  arrayFilter([
    {
      title: t("TXT_CODE_57245e94"),
      icon: PlayCircleOutlined,
      noConfirm: false,
      type: "default",
      class: "button-color-success",
      click: toOpenInstance,
      props: {},
      condition: () => isStopped.value && hasInstancePermission("start", daemonId, instanceId)
    },
    {
      title: t("TXT_CODE_b1dedda3"),
      icon: PauseCircleOutlined,
      type: "default",
      click: async () => {
        try {
          await stopInstance().execute({
            params: {
              uuid: instanceId || "",
              daemonId: daemonId || ""
            }
          });
        } catch (error: any) {
          reportErrorMsg(error);
        }
      },
      props: {
        danger: true
      },
      condition: () => isRunning.value && hasInstancePermission("stop", daemonId, instanceId)
    }
  ])
);
const instanceOperations = computed(() =>
  arrayFilter([
    {
      title: t("TXT_CODE_47dcfa5"),
      icon: RedoOutlined,
      type: "default",
      noConfirm: false,
      click: async () => {
        try {
          await restartInstance().execute({
            params: {
              uuid: instanceId || "",
              daemonId: daemonId || ""
            }
          });
        } catch (error: any) {
          reportErrorMsg(error);
        }
      },
      condition: () => isRunning.value && hasInstancePermission("restart", daemonId, instanceId)
    },
    {
      title: t("TXT_CODE_7b67813a"),
      icon: CloseOutlined,
      type: "danger",
      class: "color-warning",
      click: async () => {
        try {
          await killInstance().execute({
            params: {
              uuid: instanceId || "",
              daemonId: daemonId || ""
            }
          });
        } catch (error: any) {
          reportErrorMsg(error);
        }
      },
      condition: () => !isStopped.value && hasInstancePermission("kill", daemonId, instanceId)
    },
    {
      title: t("TXT_CODE_40ca4f2"),
      type: "default",
      icon: CloudDownloadOutlined,
      click: async () => {
        try {
          clearTerminal();
          await updateInstance().execute({
            params: {
              uuid: instanceId || "",
              daemonId: daemonId || "",
              task_name: "update"
            },
            data: {
              time: new Date().getTime()
            }
          });
        } catch (error: any) {
          reportErrorMsg(error);
        }
      },
      condition: () =>
        isStopped.value && updateCmd.value && hasInstancePermission("update", daemonId, instanceId)
    },
    {
      title: t("TXT_CODE_b19ed1dd"),
      icon: InteractionOutlined,
      noConfirm: true,
      click: async () => {
        try {
          clearTerminal();
          await openInstanceReinstallDialog(daemonId ?? "", instanceId ?? "", {
            autoInstall: true,
            onlyDockerTemplate: isDockerMode.value
          });
        } catch (error: any) {
          // ignore
        }
      },
      props: {},
      condition: () =>
        isStopped.value &&
        (state.settings.allowUsePreset || isAdmin.value) &&
        !isGlobalTerminal.value &&
        hasInstancePermission("update", daemonId, instanceId)
    },
    {
      title: t("TXT_CODE_f77093c8"),
      icon: MoneyCollectOutlined,
      noConfirm: true,
      click: async () => {
        await openRenewalDialog(
          instanceInfo.value?.instanceUuid ?? "",
          daemonId ?? "",
          instanceInfo.value?.config.category ?? 0
        );
      },
      props: {},
      condition: () => !!instanceInfo.value?.config?.category
    }
  ])
);

const getInstanceName = computed(() => {
  if (instanceInfo.value?.config.nickname === GLOBAL_INSTANCE_NAME) {
    return t("TXT_CODE_5bdaf23d");
  } else {
    return instanceInfo.value?.config.nickname;
  }
});

onUnmounted(() => {
  if (checkRunningTimer) clearTimeout(checkRunningTimer);
});
</script>

<template>
  <!-- Terminal Page View -->
  <div v-if="innerTerminalType" class="ag-terminal-page">
    <section class="ag-terminal-hero">
      <div class="ag-terminal-hero-lead">
        <div class="ag-terminal-title-row">
          <h1 class="ag-terminal-title">{{ getInstanceName }}</h1>
          <span
            v-if="instanceStatusText"
            class="ag-status-pill"
            :class="{
              'is-running': isRunning,
              'is-busy': isBuys,
              'is-stopped': !isRunning && !isBuys
            }"
          >
            <i class="ag-status-dot" />
            {{ instanceStatusText }}
          </span>
          <span v-if="instanceTypeText" class="ag-type-pill">
            {{ instanceTypeText }}
          </span>
          <a-tooltip v-if="instanceInfo?.watcher && instanceInfo?.watcher > 1 && !isPhone">
            <template #title>{{ t("TXT_CODE_4a37ec9c") }}</template>
            <span class="ag-type-pill ag-mono">
              <LaptopOutlined />
              {{ instanceInfo?.watcher }}
            </span>
          </a-tooltip>
        </div>
      </div>

      <div class="ag-terminal-actions">
        <template v-if="!isPhone">
          <template v-for="item in [...quickOperations, ...instanceOperations]" :key="item.title">
            <a-button
              v-if="item.noConfirm"
              :type="item.class === 'button-color-success' ? 'primary' : 'default'"
              :danger="item.type === 'danger'"
              :disabled="isOpenInstanceLoading"
              @click="item.click"
            >
              <component :is="item.icon" />
              {{ item.title }}
            </a-button>
            <a-popconfirm
              v-else
              :key="item.title"
              :title="t('TXT_CODE_276756b2')"
              @confirm="item.click"
            >
              <a-button
                :type="item.class === 'button-color-success' ? 'primary' : 'default'"
                :danger="item.type === 'danger'"
              >
                <component :is="item.icon" />
                {{ item.title }}
              </a-button>
            </a-popconfirm>
          </template>
        </template>

        <a-dropdown v-else>
          <template #overlay>
            <a-menu>
              <a-menu-item
                v-for="item in [...quickOperations, ...instanceOperations]"
                :key="item.title"
                @click="item.click"
              >
                <component :is="item.icon" />
                {{ item.title }}
              </a-menu-item>
            </a-menu>
          </template>
          <a-button type="primary">
            {{ t("TXT_CODE_fe731dfc") }}
            <DownOutlined />
          </a-button>
        </a-dropdown>
      </div>
    </section>

    <div class="ag-terminal-telemetry">
      <TerminalTopTags :info="instanceInfo?.info" :is-stopped="isStopped" />
    </div>

    <TerminalCore
      v-if="instanceId && daemonId && hasInstancePermission('terminal', daemonId, instanceId)"
      :use-terminal-hook="terminalHook"
      :instance-id="instanceId"
      :daemon-id="daemonId"
      :height="card.height"
    />
    <a-alert
      v-else
      type="warning"
      show-icon
      :message="t('TXT_CODE_permission.forbiddenInstanceAction')"
    />
  </div>

  <!-- Other Page View -->
  <CardPanel v-else class="containerWrapper" style="height: 100%">
    <template #title>
      <div class="ag-compact-title">
        <span>{{ getInstanceName }}</span>
        <span
          v-if="instanceStatusText"
          class="ag-status-pill"
          :class="{ 'is-running': isRunning, 'is-busy': isBuys }"
        >
          <i class="ag-status-dot" />
          {{ instanceStatusText }}
        </span>
        <span v-if="instanceTypeText" class="ag-type-pill">{{ instanceTypeText }}</span>
      </div>
    </template>
    <template #operator>
      <span
        v-for="item in quickOperations"
        :key="item.title"
        size="default"
        class="mr-2"
        v-bind="item.props"
      >
        <IconBtn :icon="item.icon" :title="item.title" @click="item.click"></IconBtn>
      </span>
      <a-dropdown>
        <template #overlay>
          <a-menu>
            <a-menu-item v-for="item in instanceOperations" :key="item.title" @click="item.click">
              <component :is="item.icon"></component>
              <span>&nbsp;{{ item.title }}</span>
            </a-menu-item>
          </a-menu>
        </template>
        <span size="default" type="primary">
          <IconBtn :icon="DownOutlined" :title="t('TXT_CODE_fe731dfc')"></IconBtn>
        </span>
      </a-dropdown>
    </template>
    <template #body>
      <div class="mb-10">
        <TerminalTopTags :info="instanceInfo?.info" :is-stopped="isStopped" />
      </div>
      <TerminalCore
        v-if="instanceId && daemonId && hasInstancePermission('terminal', daemonId, instanceId)"
        :use-terminal-hook="terminalHook"
        :instance-id="instanceId"
        :daemon-id="daemonId"
        :height="card.height"
      />
      <a-alert
        v-else
        type="warning"
        show-icon
        :message="t('TXT_CODE_permission.forbiddenInstanceAction')"
      />
    </template>
  </CardPanel>
</template>

<style lang="scss" scoped>
.ag-terminal-page {
  text-align: left;
}

.ag-terminal-hero {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px 24px;
  flex-wrap: wrap;
  margin-bottom: 16px;
}

.ag-terminal-hero-lead {
  flex: 1 1 320px;
  min-width: 0;
}

.ag-terminal-title-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}

.ag-terminal-title {
  margin: 0;
  color: var(--text);
  font-size: clamp(24px, 2.8vw, 32px);
  font-weight: 550;
  letter-spacing: -0.035em;
  line-height: 1.15;
}

.ag-compact-title {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.ag-status-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 11px;
  border-radius: var(--radius-pill);
  background: var(--surface-soft);
  border: 1px solid var(--border);
  color: var(--text-2);
  font-size: 12px;
  font-weight: 550;

  &.is-running {
    background: color-mix(in srgb, var(--ok) 13%, transparent);
    border-color: color-mix(in srgb, var(--ok) 25%, transparent);
    color: var(--ok);
  }

  &.is-busy {
    background: color-mix(in srgb, var(--warn) 14%, transparent);
    border-color: color-mix(in srgb, var(--warn) 28%, transparent);
    color: var(--warn);
  }
}

.ag-status-dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: currentColor;
}

.ag-type-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 11px;
  border-radius: var(--radius-pill);
  background: var(--surface);
  border: 1px solid var(--border);
  color: var(--text-2);
  font-size: 12px;
  font-weight: 500;

  &.ag-mono {
    font-family: var(--font-mono);
  }
}

.ag-terminal-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  flex-shrink: 0;
}

.ag-terminal-telemetry {
  margin-bottom: 14px;
}
</style>
