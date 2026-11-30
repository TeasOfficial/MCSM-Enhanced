<script setup lang="ts">
import { useAppRouters } from "@/hooks/useAppRouters";
import { useLayoutCardTools } from "@/hooks/useCardTools";
import { useSchedule } from "@/hooks/useSchedule";
import { t as $t, t } from "@/lang/i18n";
import { padZero } from "@/tools/common";
import { ScheduleActionType, ScheduleCreateType, ScheduleType } from "@/types/const";
import type { LayoutCard, Schedule } from "@/types/index";
import NewSchedule from "@/widgets/instance/dialogs/NewSchedule.vue";
import { message } from "ant-design-vue";
import { computed, onMounted, ref } from "vue";

const props = defineProps<{
  card: LayoutCard;
}>();

const { getMetaOrRouteValue } = useLayoutCardTools(props.card);
const instanceId = getMetaOrRouteValue("instanceId");
const daemonId = getMetaOrRouteValue("daemonId");
const { toPage } = useAppRouters();
const newScheduleDialog = ref<InstanceType<typeof NewSchedule>>();
const { getScheduleList, schedules, scheduleListLoading, deleteSchedule } = useSchedule(
  String(instanceId),
  String(daemonId)
);

const timeRender = (text: string, schedule: Schedule) => {
  const formatFunctions = {
    [ScheduleCreateType.INTERVAL]: (val: string) => {
      const time = Number(val);
      const h = padZero(Math.floor(time / 3600).toString());
      const m = padZero(Math.floor((time % 3600) / 60).toString());
      const s = padZero((time % 60).toString());
      return `${$t("TXT_CODE_ec6d29f4")} ${h} ${$t("TXT_CODE_e3db239d")} ${m} ${$t(
        "TXT_CODE_3b1bb444"
      )} ${s} ${$t("TXT_CODE_acabc771")}`;
    },
    [ScheduleCreateType.CYCLE]: (time: string) => {
      const [s, m, h, , , w] = time.split(" ");
      return `${t("TXT_CODE_76750199")} ${w} / ${padZero(h)}:${padZero(m)}:${padZero(s)}`;
    },
    [ScheduleCreateType.SPECIFY]: (time: string) => {
      const [s, m, h, dd, mm] = time.split(" ");
      return `${mm}/${dd} ${padZero(h)}:${padZero(m)}:${padZero(s)}`;
    }
  };

  const formatFunction = formatFunctions[schedule.type as ScheduleCreateType];
  return formatFunction ? formatFunction(text) : "Unknown Time";
};

const scheduleItems = computed(() =>
  ((schedules.value ?? []) as Array<
    Schedule & { action?: string; payload?: string; count?: number | string }
  >)
);

const actionLabel = (action?: string) =>
  action ? (ScheduleActionType as Record<string, string>)[action] || action : "--";

const typeLabel = (type: number | string) =>
  (ScheduleType as Record<string, string>)[String(type)] || String(type);

const countLabel = (count?: number | string) =>
  Number(count) > 0 ? String(count) : t("TXT_CODE_a92df201");

const refresh = async () => {
  await getScheduleList();
  message.success(t("TXT_CODE_fbde647e"));
};

const toConsole = () => {
  toPage({
    path: "/instances/terminal",
    query: {
      daemonId,
      instanceId
    }
  });
};

onMounted(async () => {
  getScheduleList();
});
</script>

<template>
  <div class="ag-schedule-page">
    <div class="ag-step-nav">
      <button type="button" class="ag-back-pill" @click="toConsole">
        <span>←</span>
        <span>{{ t("TXT_CODE_c14b2ea3") }}</span>
      </button>
    </div>

    <section class="ag-page-hero">
      <div class="ag-title-row">
        <h1 class="ag-page-title">{{ card.title }}</h1>
        <span class="ag-count-pill">{{ scheduleItems.length }}</span>
      </div>

      <div class="ag-page-actions">
        <a-button :loading="scheduleListLoading" @click="refresh">
          {{ t("TXT_CODE_b76d94e0") }}
        </a-button>
        <a-button type="primary" @click="newScheduleDialog?.openDialog()">
          {{ t("TXT_CODE_1644b775") }}
        </a-button>
      </div>
    </section>

    <section class="ag-list-surface" :class="{ 'is-loading': scheduleListLoading }">
      <div v-if="scheduleItems.length === 0" class="ag-empty-state">
        <p class="ag-empty-text">{{ t("TXT_CODE_7356e569") }}</p>
        <a-button type="primary" @click="newScheduleDialog?.openDialog()">
          {{ t("TXT_CODE_1644b775") }}
        </a-button>
      </div>

      <template v-else>
        <div class="ag-list-head">
          <span>{{ t("TXT_CODE_2d542e4c") }}</span>
          <span class="ag-col-action">{{ t("TXT_CODE_82fbc5ad") }}</span>
          <span class="ag-col-payload">{{ t("TXT_CODE_1544562") }}</span>
          <span class="ag-col-time">{{ t("TXT_CODE_3554dac0") }}</span>
          <span class="ag-col-count">{{ t("TXT_CODE_485e2d41") }}</span>
          <span class="ag-col-ops">{{ t("TXT_CODE_fe731dfc") }}</span>
        </div>

        <div v-for="record in scheduleItems" :key="record.name" class="ag-list-row">
          <div class="ag-cell-name">
            <span class="ag-task-name">{{ record.name }}</span>
            <span class="ag-task-type">{{ typeLabel(record.type) }}</span>
          </div>

          <div class="ag-col-action">
            <span class="ag-action-pill">{{ actionLabel(record.action) }}</span>
          </div>

          <div class="ag-col-payload">
            <code v-if="record.payload" class="ag-payload-chip" :title="record.payload">
              {{ record.payload }}
            </code>
            <span v-else class="ag-muted">--</span>
          </div>

          <div class="ag-col-time ag-mono">
            {{ timeRender(record.time, record) }}
          </div>

          <div class="ag-col-count ag-mono">
            {{ countLabel(record.count) }}
          </div>

          <div class="ag-col-ops">
            <button
              type="button"
              class="ag-row-pill-btn"
              @click="newScheduleDialog?.openDialog(record as Schedule)"
            >
              {{ t("TXT_CODE_ad207008") }}
            </button>
            <a-popconfirm :title="t('TXT_CODE_6ff0668f')" @confirm="deleteSchedule(record.name)">
              <button type="button" class="ag-row-danger-btn">
                {{ t("TXT_CODE_ecbd7449") }}
              </button>
            </a-popconfirm>
          </div>
        </div>
      </template>
    </section>
  </div>

  <NewSchedule
    ref="newScheduleDialog"
    :daemon-id="daemonId ?? ''"
    :instance-id="instanceId ?? ''"
    @get-schedule-list="getScheduleList()"
  />
</template>

<style lang="scss" scoped>
.ag-schedule-page {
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

.ag-title-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.ag-page-title {
  margin: 0;
  color: var(--text);
  font-size: clamp(26px, 2.8vw, 33px);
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
}

.ag-list-surface {
  border-radius: var(--radius-surface);
  border: 1px solid var(--border);
  background: var(--surface);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  box-shadow: var(--shadow-card);
  overflow: hidden;
  transition: opacity 0.16s ease;

  &.is-loading {
    opacity: 0.6;
  }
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
  grid-template-columns: minmax(150px, 1.2fr) 120px minmax(140px, 1.3fr) minmax(160px, 1.2fr) 88px 140px;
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

.ag-task-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ag-task-type {
  font-size: 11.5px;
  color: var(--text-3);
}

.ag-action-pill {
  display: inline-flex;
  padding: 3px 10px;
  border-radius: var(--radius-pill);
  background: var(--surface-soft);
  border: 1px solid var(--border);
  color: var(--text-2);
  font-size: 12px;
  font-weight: 500;
}

.ag-payload-chip {
  display: inline-block;
  max-width: 100%;
  padding: 3px 9px;
  border-radius: 10px;
  background: var(--surface-soft);
  color: var(--text);
  font-family: var(--font-mono);
  font-size: 12px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ag-muted {
  color: var(--text-3);
}

.ag-mono {
  font-family: var(--font-mono);
  font-size: 12.5px;
  color: var(--text-2);
  font-variant-numeric: tabular-nums;
}

.ag-col-ops {
  display: flex;
  justify-content: flex-end;
  gap: 6px;
}

.ag-row-pill-btn {
  padding: 5px 12px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border);
  background: transparent;
  color: var(--text-2);
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.14s ease;

  &:hover {
    border-color: var(--border-hover);
    color: var(--text);
    background: var(--surface-solid);
  }
}

.ag-row-danger-btn {
  padding: 5px 12px;
  border-radius: var(--radius-pill);
  border: 1px solid color-mix(in srgb, var(--danger) 30%, transparent);
  background: transparent;
  color: var(--danger);
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.14s ease;

  &:hover {
    background: color-mix(in srgb, var(--danger) 10%, transparent);
    border-color: var(--danger);
  }
}

@media (max-width: 960px) {
  .ag-list-head {
    display: none;
  }

  .ag-list-row {
    grid-template-columns: 1fr auto;
    padding: 14px 18px;
  }

  .ag-col-action,
  .ag-col-payload,
  .ag-col-time,
  .ag-col-count {
    display: none;
  }
}
</style>
