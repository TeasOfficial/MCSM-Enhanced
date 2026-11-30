<script setup lang="ts">
import { useAppRouters } from "@/hooks/useAppRouters";
import { useLayoutCardTools } from "@/hooks/useCardTools";
import { getInstanceConfigByType, type InstanceConfigs } from "@/hooks/useInstance";
import { t } from "@/lang/i18n";
import { getConfigFileList } from "@/services/apis/instance";
import { reportErrorMsg } from "@/tools/validator";
import type { LayoutCard } from "@/types";
import { computed, onMounted, ref } from "vue";

const props = defineProps<{
  card: LayoutCard;
}>();

const { getMetaOrRouteValue } = useLayoutCardTools(props.card);
const instanceId = getMetaOrRouteValue("instanceId");
const daemonId = getMetaOrRouteValue("daemonId");
const type = getMetaOrRouteValue("type");

const { toPage } = useAppRouters();
const toConsole = () => {
  toPage({
    path: "/instances/terminal",
    query: {
      daemonId,
      instanceId
    }
  });
};

const InstanceConfigsList = ref<InstanceConfigs[]>([]);
const { execute, state: realFiles, isLoading } = getConfigFileList();

const visibleConfigs = computed(() => InstanceConfigsList.value.filter((item) => item.check));

const render = async () => {
  try {
    const configFiles: InstanceConfigs[] = getInstanceConfigByType(type ?? "");
    const files: string[] = [];
    configFiles.forEach((v: InstanceConfigs) => {
      files.push(v.path);
    });
    await execute({
      params: {
        uuid: instanceId ?? "",
        daemonId: daemonId ?? ""
      },
      data: {
        files: files
      }
    });
    if (!realFiles.value) return reportErrorMsg(t("TXT_CODE_83e553fc"));
    realFiles.value.forEach((v) => {
      configFiles.forEach((z) => {
        if (z.path === v.file) {
          configFiles.forEach((p) => {
            if (p.path == z.path && p.check) z.conflict = true;
          });
          z.check = true;
        }
      });
    });
    InstanceConfigsList.value = configFiles;
  } catch (err: any) {
    console.error(err);
    return reportErrorMsg(err.message);
  }
};

const toEdit = (configName: string, configPath: string, extName: string) => {
  toPage({
    path: "/instances/terminal/serverConfig/fileEdit",
    query: {
      type: type,
      configName,
      configPath,
      extName
    }
  });
};

onMounted(async () => {
  await render();
});
</script>

<template>
  <div class="ag-config-page">
    <div class="ag-step-nav">
      <button type="button" class="ag-back-pill" @click="toConsole">
        <span>←</span>
        <span>{{ t("TXT_CODE_95b9833f") }}</span>
      </button>
    </div>

    <section class="ag-page-hero">
      <div class="ag-title-row">
        <h1 class="ag-page-title">{{ card.title }}</h1>
        <span class="ag-count-pill">{{ visibleConfigs.length }}</span>
      </div>

      <div class="ag-page-actions">
        <a-button :loading="isLoading" @click="render">
          {{ t("TXT_CODE_b76d94e0") }}
        </a-button>
      </div>
    </section>

    <section class="ag-list-surface" :class="{ 'is-loading': isLoading }">
      <div v-if="visibleConfigs.length === 0" class="ag-empty-state">
        <p class="ag-empty-title">{{ t("TXT_CODE_37a4c14a") }}</p>
        <p class="ag-empty-sub">{{ t("TXT_CODE_4c0fda9") }}</p>
      </div>

      <div v-else class="ag-config-rows">
        <div
          v-for="item in visibleConfigs"
          :key="`${item.path}-${item.redirect}`"
          class="ag-config-row"
        >
          <div class="ag-config-meta">
            <div class="ag-config-head">
              <span class="ag-config-name">{{ item.fileName }}</span>
              <span class="ag-config-path">{{ item.path }}</span>
              <span v-if="item.conflict" class="ag-warn-pill">
                {{ t("TXT_CODE_1af148fe") }}
              </span>
            </div>
            <p class="ag-config-desc">{{ item.info }}</p>
            <p v-if="item.conflict" class="ag-config-conflict">{{ t("TXT_CODE_91b3fa98") }}</p>
          </div>

          <a-button type="primary" @click="toEdit(item.redirect, item.path, item.type)">
            {{ t("TXT_CODE_ad207008") }} →
          </a-button>
        </div>
      </div>
    </section>
  </div>
</template>

<style lang="scss" scoped>
.ag-config-page {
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
  padding: 60px 24px;
  text-align: center;
}

.ag-empty-title {
  margin: 0 0 8px;
  font-size: 15px;
  font-weight: 600;
  color: var(--text);
}

.ag-empty-sub {
  margin: 0;
  font-size: 13px;
  color: var(--text-3);
}

.ag-config-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  flex-wrap: wrap;
  padding: 20px 24px;
  border-bottom: 1px solid var(--border);
  transition: background-color 0.14s ease;

  &:last-child {
    border-bottom: none;
  }

  &:hover {
    background: var(--surface-soft);
  }
}

.ag-config-meta {
  flex: 1 1 320px;
  min-width: 0;
}

.ag-config-head {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 6px;
}

.ag-config-name {
  font-size: 15px;
  font-weight: 600;
  color: var(--text);
}

.ag-config-path {
  padding: 2px 9px;
  border-radius: var(--radius-pill);
  background: var(--surface-soft);
  border: 1px solid var(--border);
  font-family: var(--font-mono);
  font-size: 11.5px;
  color: var(--text-2);
}

.ag-warn-pill {
  padding: 2px 9px;
  border-radius: var(--radius-pill);
  background: color-mix(in srgb, var(--warn) 14%, transparent);
  color: var(--warn);
  font-size: 11.5px;
  font-weight: 550;
}

.ag-config-desc {
  margin: 0;
  font-size: 13px;
  color: var(--text-3);
  line-height: 1.55;
}

.ag-config-conflict {
  margin: 6px 0 0;
  font-size: 12px;
  color: var(--danger);
}
</style>
