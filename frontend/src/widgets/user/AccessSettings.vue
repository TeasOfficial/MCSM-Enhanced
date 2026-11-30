<script setup lang="ts">
import { router } from "@/config/router";
import { useLayoutCardTools } from "@/hooks/useCardTools";
import { t } from "@/lang/i18n";
import { updateUserInstance, userInfoApiAdvanced } from "@/services/apis";
import { reportErrorMsg } from "@/tools/validator";
import type { LayoutCard } from "@/types";
import { INSTANCE_STATUS } from "@/types/const";
import type { UserInstance } from "@/types/user";
import { message } from "ant-design-vue";
import dayjs from "dayjs";
import { onMounted, ref } from "vue";
import { useRoute } from "vue-router";

const props = defineProps<{
  card: LayoutCard;
  uuid?: string;
}>();

const route = useRoute();
const dataSource = ref<UserInstance[]>([]);
const isLoading = ref(false);
const { getMetaOrRouteValue } = useLayoutCardTools(props.card);
const userUuid = getMetaOrRouteValue("uuid");

const formatEndTime = (value: string | number | undefined) => {
  if (value === undefined || value === null || value === "" || Number(value) === 0) {
    return t("TXT_CODE_8dfd8b17");
  }
  if (!Number.isNaN(Number(value))) {
    return dayjs(Number(value)).format("YYYY-MM-DD HH:mm:ss");
  }
  return String(value);
};

const formatStatus = (status: number | string | undefined) => {
  const map = INSTANCE_STATUS as Record<string, string>;
  return map[String(status ?? "")] || String(status ?? "--");
};

const isRunningStatus = (status: number | string | undefined) => Number(status) === 3;

const handleDelete = async (deletedInstance: UserInstance) => {
  try {
    for (let valueKey = 0; valueKey < dataSource.value.length; valueKey++) {
      const instance = dataSource.value[valueKey];
      if (
        deletedInstance.daemonId == instance.daemonId &&
        deletedInstance.instanceUuid == instance.instanceUuid
      ) {
        dataSource.value.splice(valueKey, 1);
        break;
      }
    }
    await saveData();
  } catch (error: any) {
    reportErrorMsg(error);
  }
};

const assignApp = () => {
  router.push({
    path: "/users/resources/assign",
    query: {
      ...route.query,
      uuid: String(userUuid ?? "")
    }
  });
};

const saveData = async () => {
  try {
    await updateUserInstance().execute({
      data: {
        config: {
          instances: dataSource.value
        },
        uuid: <string>userUuid
      }
    });
    message.success(t("TXT_CODE_d3de39b4"));
    refreshTableData().catch(() => {
      // ignore
    });
  } catch (err: any) {
    reportErrorMsg(err.message);
  }
};

async function refreshTableData() {
  if (userUuid == null) {
    return;
  }
  isLoading.value = true;
  try {
    const rawUserInfo = (
      await userInfoApiAdvanced().execute({
        params: {
          uuid: <string>userUuid,
          advanced: true
        },
        forceRequest: true
      })
    ).value;
    if (!rawUserInfo) {
      return;
    }
    dataSource.value = [...rawUserInfo.instances];
  } finally {
    isLoading.value = false;
  }
}

onMounted(() => {
  refreshTableData();
});
</script>

<template>
  <div v-if="userUuid" class="ag-page-section">
    <section class="ag-page-hero">
      <div class="ag-page-hero-lead">
        <div class="ag-title-row">
          <h1 class="ag-page-title">{{ t("TXT_CODE_76d20724") }}</h1>
          <span class="ag-count-pill">{{ dataSource.length }}</span>
        </div>
      </div>

      <div class="ag-page-actions">
        <a-button :loading="isLoading" @click="refreshTableData()">
          {{ t("TXT_CODE_b76d94e0") }}
        </a-button>
        <a-button type="primary" @click="assignApp">
          {{ t("TXT_CODE_9393b484") }}
        </a-button>
      </div>
    </section>

    <section class="ag-list-surface">
      <div v-if="dataSource.length === 0" class="ag-empty-state">
        <p class="ag-empty-text">{{ t("TXT_CODE_3171077e") || "No assigned instances yet" }}</p>
        <a-button type="primary" @click="assignApp">
          {{ t("TXT_CODE_9393b484") }}
        </a-button>
      </div>

      <template v-else>
        <div class="ag-list-head">
          <span>{{ t("TXT_CODE_f70badb9") }}</span>
          <span class="ag-col-node">{{ t("TXT_CODE_b26a0528") }}</span>
          <span class="ag-col-status">{{ t("TXT_CODE_3d602459") }}</span>
          <span class="ag-col-time">{{ t("TXT_CODE_fa920c0") }}</span>
          <span class="ag-col-ops">{{ t("TXT_CODE_fe731dfc") }}</span>
        </div>

        <div
          v-for="record in dataSource"
          :key="`${record.daemonId}-${record.instanceUuid}`"
          class="ag-list-row"
        >
          <div class="ag-cell-name">
            <span class="ag-instance-name">{{ record.nickname }}</span>
            <span class="ag-instance-uuid">{{ record.instanceUuid.slice(0, 8) }}…</span>
          </div>

          <div class="ag-col-node ag-cell-node">
            <span class="ag-node-chip">
              {{ record.remarks || record.hostIp }}
              <small v-if="record.remarks && record.hostIp">{{ record.hostIp }}</small>
            </span>
          </div>

          <div class="ag-col-status">
            <span class="ag-status-pill" :class="{ 'is-running': isRunningStatus(record.status) }">
              <i class="ag-status-dot" />
              {{ formatStatus(record.status) }}
            </span>
          </div>

          <div class="ag-col-time ag-cell-mono">
            {{ formatEndTime(record.endTime) }}
          </div>

          <div class="ag-col-ops">
            <a-popconfirm :title="t('TXT_CODE_71155575')" @confirm="handleDelete(record)">
              <button type="button" class="ag-row-danger-btn">
                {{ t("TXT_CODE_ecbd7449") }}
              </button>
            </a-popconfirm>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style lang="scss" scoped>
.ag-page-section {
  padding-top: 8px;
  padding-bottom: 40px;
  text-align: left;
}

.ag-page-hero {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  margin-bottom: 22px;
}

.ag-title-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.ag-page-title {
  margin: 0;
  color: var(--text);
  font-size: 34px;
  font-weight: 550;
  letter-spacing: -0.04em;
  line-height: 1.1;
}

.ag-count-pill {
  padding: 2px 10px;
  border-radius: var(--radius-pill);
  background: var(--surface-soft);
  border: 1px solid var(--border);
  color: var(--text-2);
  font-family: var(--font-mono);
  font-size: 12px;
  font-weight: 600;
}

.ag-page-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.ag-list-surface {
  border-radius: var(--radius-surface);
  border: 1px solid var(--border);
  background: var(--surface);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  box-shadow: var(--shadow-card);
  overflow: hidden;
}

.ag-empty-state {
  padding: 56px 24px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  text-align: center;
}

.ag-empty-text {
  margin: 0;
  color: var(--text-3);
  font-size: 13.5px;
}

.ag-list-head,
.ag-list-row {
  display: grid;
  grid-template-columns: minmax(180px, 1.5fr) minmax(180px, 1.3fr) 120px 175px 100px;
  align-items: center;
  gap: 14px;
  padding: 0 24px;
}

.ag-list-head {
  height: 44px;
  font-size: 12px;
  font-weight: 550;
  color: var(--text-3);
  border-bottom: 1px solid var(--border);
}

.ag-list-row {
  min-height: 62px;
  padding-top: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--border);
  transition: background-color 0.14s ease;

  &:last-child {
    border-bottom: none;
  }

  &:hover {
    background: var(--surface-soft);
  }
}

.ag-cell-name {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.ag-instance-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ag-instance-uuid {
  font-family: var(--font-mono);
  font-size: 11.5px;
  color: var(--text-3);
}

.ag-node-chip {
  display: inline-flex;
  align-items: baseline;
  gap: 6px;
  max-width: 100%;
  font-size: 13px;
  color: var(--text-2);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;

  small {
    font-family: var(--font-mono);
    font-size: 11.5px;
    color: var(--text-3);
  }
}

.ag-status-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 10px;
  border-radius: var(--radius-pill);
  background: var(--surface-soft);
  color: var(--text-2);
  font-size: 12px;
  font-weight: 500;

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

.ag-cell-mono {
  font-family: var(--font-mono);
  font-size: 12.5px;
  color: var(--text-2);
  font-variant-numeric: tabular-nums;
}

.ag-col-ops {
  display: flex;
  justify-content: flex-end;
}

.ag-row-danger-btn {
  padding: 5px 14px;
  border-radius: var(--radius-pill);
  border: 1px solid color-mix(in srgb, var(--danger) 30%, transparent);
  background: transparent;
  color: var(--danger);
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s ease;

  &:hover {
    background: color-mix(in srgb, var(--danger) 10%, transparent);
    border-color: var(--danger);
  }
}

@media (max-width: 860px) {
  .ag-list-head {
    display: none;
  }

  .ag-list-row {
    grid-template-columns: 1fr auto;
    gap: 10px 12px;
    padding: 14px 18px;
  }

  .ag-col-node,
  .ag-col-status,
  .ag-col-time {
    display: none;
  }
}
</style>
