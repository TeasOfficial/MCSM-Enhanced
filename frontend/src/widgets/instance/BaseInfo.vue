<script setup lang="ts">
import { useInstanceInfo } from "@/hooks/useInstance";
import { t } from "@/lang/i18n";
import type { LayoutCard } from "@/types";
import { message } from "ant-design-vue";
import { computed, onMounted, ref } from "vue";
import { GLOBAL_INSTANCE_NAME } from "../../config/const";
import { useLayoutCardTools } from "../../hooks/useCardTools";
import { parseTimestamp } from "../../tools/time";
import DockerInfo from "./dialogs/DockerInfo.vue";

const props = defineProps<{
  card: LayoutCard;
}>();

const DockerInfoDialog = ref<InstanceType<typeof DockerInfo>>();
const { getMetaOrRouteValue } = useLayoutCardTools(props.card);

const instanceId = getMetaOrRouteValue("instanceId");
const daemonId = getMetaOrRouteValue("daemonId");

const { statusText, isRunning, isStopped, instanceTypeText, instanceInfo, execute } =
  useInstanceInfo({
    instanceId,
    daemonId,
    autoRefresh: true
  });

const getInstanceName = computed(() => {
  if (instanceInfo.value?.config.nickname === GLOBAL_INSTANCE_NAME) {
    return t("TXT_CODE_5bdaf23d");
  } else {
    return instanceInfo.value?.config.nickname;
  }
});

const instanceGameServerInfo = computed(() => {
  if (instanceInfo.value?.info?.mcPingOnline) {
    return {
      players: `${instanceInfo.value?.info.currentPlayers} / ${instanceInfo.value?.info.maxPlayers}`,
      version: instanceInfo.value?.info.version
    };
  }
  return null;
});

const shortId = (id?: string) => {
  if (!id) return "--";
  return id.length > 10 ? `${id.slice(0, 8)}…` : id;
};

const copyText = async (val?: string) => {
  if (!val) return;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(val);
    }
    message.success(t("TXT_CODE_b858d78a"));
  } catch {
    // ignore
  }
};

const stripColon = (label: string) => label.replace(/[:：]\s*$/, "");

onMounted(async () => {
  if (instanceId && daemonId) {
    await execute({
      params: {
        uuid: instanceId,
        daemonId: daemonId
      }
    });
  }
});
</script>

<template>
  <section class="ag-info-card">
    <header class="ag-info-head">
      <div class="ag-info-head-left">
        <h3 class="ag-info-title">{{ card.title }}</h3>
        <span
          v-if="statusText"
          class="ag-status-pill"
          :class="{ 'is-running': isRunning, 'is-stopped': isStopped }"
        >
          <i class="ag-status-dot" />
          {{ statusText }}
        </span>
      </div>

      <button
        v-if="instanceInfo?.config.processType === 'docker'"
        type="button"
        class="ag-docker-pill"
        @click="DockerInfoDialog?.openDialog()"
      >
        {{ t("TXT_CODE_530f5951") }} →
      </button>
    </header>

    <dl class="ag-spec-grid">
      <div class="ag-spec-item">
        <dt>{{ stripColon(t("TXT_CODE_7ec9c59c")) }}</dt>
        <dd :title="getInstanceName">{{ getInstanceName || "--" }}</dd>
      </div>

      <div class="ag-spec-item">
        <dt>{{ stripColon(t("TXT_CODE_68831be6")) }}</dt>
        <dd>{{ instanceTypeText || "--" }}</dd>
      </div>

      <div class="ag-spec-item">
        <dt>{{ stripColon(t("TXT_CODE_ad30f3c5")) }}</dt>
        <dd class="ag-mono">{{ instanceInfo?.started ?? 0 }}</dd>
      </div>

      <div class="ag-spec-item">
        <dt>{{ stripColon(t("TXT_CODE_6420023d")) }}</dt>
        <dd class="ag-mono">{{ instanceInfo?.autoRestarted ?? 0 }}</dd>
      </div>

      <template v-if="instanceGameServerInfo">
        <div class="ag-spec-item">
          <dt>{{ stripColon(t("TXT_CODE_855c4a1c")) }}</dt>
          <dd class="ag-mono">{{ instanceGameServerInfo.players }}</dd>
        </div>
        <div class="ag-spec-item">
          <dt>{{ stripColon(t("TXT_CODE_e260a220")) }}</dt>
          <dd class="ag-mono">{{ instanceGameServerInfo.version }}</dd>
        </div>
      </template>

      <div class="ag-spec-item">
        <dt>{{ stripColon(t("TXT_CODE_ae747cc0")) }}</dt>
        <dd class="ag-mono">
          {{ parseTimestamp(instanceInfo?.config.endTime) || t("TXT_CODE_e3a77a77") }}
        </dd>
      </div>

      <div v-if="!instanceGameServerInfo" class="ag-spec-item">
        <dt>{{ stripColon(t("TXT_CODE_8b8e08a6")) }}</dt>
        <dd class="ag-mono">{{ parseTimestamp(instanceInfo?.config.createDatetime) || "--" }}</dd>
      </div>

      <div class="ag-spec-item">
        <dt>{{ stripColon(t("TXT_CODE_46f575ae")) }}</dt>
        <dd class="ag-mono">{{ parseTimestamp(instanceInfo?.config.lastDatetime) || "--" }}</dd>
      </div>

      <div v-if="!instanceGameServerInfo && instanceInfo" class="ag-spec-item">
        <dt>{{ stripColon(t("TXT_CODE_cec321b4")) }} / {{ stripColon(t("TXT_CODE_400a4210")) }}</dt>
        <dd class="ag-mono">
          {{ instanceInfo.config.oe.toUpperCase() }} / {{ instanceInfo.config.ie.toUpperCase() }}
        </dd>
      </div>
    </dl>

    <!-- Allocated Ports -->
    <div v-if="Number(instanceInfo?.info?.allocatedPorts?.length) > 0" class="ag-sub-row">
      <span class="ag-sub-label">{{ stripColon(t("TXT_CODE_2e4469f6")) }}</span>
      <div class="ag-chip-list">
        <span
          v-for="(item, index) in instanceInfo?.info?.allocatedPorts"
          :key="index"
          class="ag-port-chip"
        >
          <b>{{ item.protocol.toUpperCase() }}</b>
          <span>{{ item.host }} → {{ item.container }}</span>
        </span>
      </div>
    </div>

    <!-- Tags -->
    <div v-if="instanceInfo?.config.tag?.length" class="ag-sub-row">
      <span class="ag-sub-label">{{ stripColon(t("TXT_CODE_eaabd222")) }}</span>
      <div class="ag-chip-list">
        <span v-for="tag in instanceInfo.config.tag" :key="tag" class="ag-tag-chip">
          {{ tag }}
        </span>
      </div>
    </div>

    <!-- Compact Click-to-Copy IDs -->
    <footer class="ag-info-foot">
      <button
        type="button"
        class="ag-id-chip"
        :title="instanceInfo?.instanceUuid"
        @click="copyText(instanceInfo?.instanceUuid)"
      >
        <span class="ag-id-k">{{ stripColon(t("TXT_CODE_30051f9b")) }}</span>
        <span class="ag-id-v">{{ shortId(instanceInfo?.instanceUuid) }}</span>
      </button>

      <button
        type="button"
        class="ag-id-chip"
        :title="daemonId"
        @click="copyText(daemonId)"
      >
        <span class="ag-id-k">{{ stripColon(t("TXT_CODE_5f2d2e30")) }}</span>
        <span class="ag-id-v">{{ shortId(daemonId) }}</span>
      </button>
    </footer>
  </section>

  <DockerInfo ref="DockerInfoDialog" :docker-info="instanceInfo?.config.docker" />
</template>

<style lang="scss" scoped>
.ag-info-card {
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding: 22px 24px;
  border-radius: var(--radius-surface);
  border: 1px solid var(--border);
  background: var(--surface);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  box-shadow: var(--shadow-card);
  text-align: left;
}

.ag-info-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.ag-info-head-left {
  display: flex;
  align-items: center;
  gap: 10px;
}

.ag-info-title {
  margin: 0;
  font-size: 15.5px;
  font-weight: 600;
  letter-spacing: -0.02em;
  color: var(--text);
}

.ag-status-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 2px 10px;
  border-radius: var(--radius-pill);
  background: var(--surface-soft);
  color: var(--text-2);
  font-size: 11.5px;
  font-weight: 550;

  &.is-running {
    background: color-mix(in srgb, var(--ok) 12%, transparent);
    color: var(--ok);
  }
}

.ag-status-dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: currentColor;
}

.ag-docker-pill {
  padding: 4px 12px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border);
  background: var(--surface-soft);
  color: var(--text-2);
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s ease;

  &:hover {
    border-color: var(--border-hover);
    color: var(--text);
    background: var(--surface-solid);
  }
}

.ag-spec-grid {
  margin: 0;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px 20px;
}

.ag-spec-item {
  min-width: 0;

  dt {
    font-size: 11.5px;
    font-weight: 500;
    color: var(--text-3);
    margin-bottom: 3px;
  }

  dd {
    margin: 0;
    font-size: 13.5px;
    font-weight: 550;
    color: var(--text);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;

    &.ag-mono {
      font-family: var(--font-mono);
      font-size: 12.5px;
      font-variant-numeric: tabular-nums;
    }
  }
}

.ag-sub-row {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 12px;
  border-top: 1px solid var(--border);
}

.ag-sub-label {
  font-size: 11.5px;
  font-weight: 500;
  color: var(--text-3);
}

.ag-chip-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.ag-port-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 10px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border);
  background: var(--surface-soft);
  font-family: var(--font-mono);
  font-size: 11.5px;
  color: var(--text-2);

  b {
    color: var(--ok);
    font-weight: 600;
  }
}

.ag-tag-chip {
  padding: 2px 10px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border);
  background: var(--surface-soft);
  color: var(--text-2);
  font-size: 11.5px;
}

.ag-info-foot {
  margin-top: auto;
  padding-top: 12px;
  border-top: 1px solid var(--border);
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.ag-id-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 11px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border);
  background: var(--surface-soft);
  color: var(--text-2);
  font-family: inherit;
  font-size: 11.5px;
  cursor: pointer;
  transition: all 0.14s ease;

  .ag-id-k {
    color: var(--text-3);
  }

  .ag-id-v {
    font-family: var(--font-mono);
    color: var(--text);
  }

  &:hover {
    border-color: var(--border-hover);
    background: var(--surface-solid);
  }
}
</style>
