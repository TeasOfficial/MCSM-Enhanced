<script setup lang="ts">
import { t } from "@/lang/i18n";
import { reportErrorMsg } from "@/tools/validator";
import type { LayoutCard } from "@/types/index";
import { SearchOutlined } from "@ant-design/icons-vue";
import { ref } from "vue";
import { useRemoteNode } from "../hooks/useRemoteNode";
import NodeDetailDialog from "./node/NodeDetailDialog.vue";
import NodeItem from "./node/NodeItem.vue";

defineProps<{
  card: LayoutCard;
}>();

const nodeDetailDialog = ref<InstanceType<typeof NodeDetailDialog>>();

const {
  operationForm,
  remoteNodes: remotes,
  refreshLoading,
  currentStatus,
  refresh: refreshOverviewInfo
} = useRemoteNode();

const refresh = async () => {
  try {
    refreshLoading.value = true;
    await refreshOverviewInfo();
  } catch (error: any) {
    reportErrorMsg(error.message);
  } finally {
    refreshLoading.value = false;
  }
};

const handleOpenDetailDialog = async () => {
  nodeDetailDialog.value?.openDialog();
};
</script>

<template>
  <div class="ag-page-section">
    <section class="ag-page-hero">
      <div class="ag-page-hero-lead">
        <h1 class="ag-page-title">{{ card.title }}</h1>
        <p class="ag-page-sub">
          {{ t("TXT_CODE_f9a92e38") }} · {{ t("TXT_CODE_a65c65c2") }}
        </p>
      </div>
      <div class="ag-page-actions">
        <a-button :disabled="refreshLoading" :loading="refreshLoading" @click="refresh">
          {{ t("TXT_CODE_b76d94e0") }}
        </a-button>
        <a-button href="https://docs.mcsmanager.com/" target="_blank">
          {{ t("TXT_CODE_3a302f23") }}
        </a-button>
        <a-button type="primary" @click="handleOpenDetailDialog">
          {{ t("TXT_CODE_15a381d5") }}
        </a-button>
      </div>
    </section>

    <section class="ag-page-toolbar">
      <div class="ag-search-capsule">
        <SearchOutlined class="ag-search-icon" />
        <input
          v-model.trim="operationForm.name"
          type="text"
          :placeholder="t('TXT_CODE_461d1a01')"
          @input="operationForm.current = 1"
        />
      </div>

      <div class="ag-filter-group">
        <button
          type="button"
          class="ag-pill-btn"
          :class="{ active: currentStatus === 'all' }"
          @click="currentStatus = 'all'"
        >
          {{ t("TXT_CODE_c48f6f64") }}
        </button>
        <button
          type="button"
          class="ag-pill-btn"
          :class="{ active: currentStatus === true }"
          @click="currentStatus = true"
        >
          {{ t("TXT_CODE_823bfe63") }}
        </button>
        <button
          type="button"
          class="ag-pill-btn"
          :class="{ active: currentStatus === false }"
          @click="currentStatus = false"
        >
          {{ t("TXT_CODE_66ce073e") }}
        </button>
      </div>
    </section>

    <a-row :gutter="[18, 18]">
      <fade-up-animation v-if="!refreshLoading" :delay="3000">
        <a-col
          v-for="item in remotes"
          :key="item.uuid + item.available + item.ip"
          :span="24"
          :lg="12"
        >
          <NodeItem :item="item" />
        </a-col>
      </fade-up-animation>
    </a-row>

    <div v-if="operationForm.total > operationForm.pageSize" class="ag-page-pagination">
      <a-pagination
        :current="operationForm.current"
        :total="operationForm.total"
        :page-size="operationForm.pageSize"
        show-size-changer
        @show-size-change="(_current, size) => (operationForm.pageSize = size)"
        @change="operationForm.current = $event"
      />
    </div>
  </div>
  <NodeDetailDialog ref="nodeDetailDialog" />
</template>

<style lang="scss" scoped>
.ag-page-section {
  padding-top: 14px;
  padding-bottom: 40px;
}

.ag-page-hero {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px 24px;
  flex-wrap: wrap;
  margin-bottom: 22px;
}

.ag-page-hero-lead {
  flex: 1 1 320px;
  min-width: 0;
}

.ag-page-title {
  margin: 0;
  color: var(--text);
  font-size: 35px;
  font-weight: 550;
  letter-spacing: -0.04em;
  line-height: 1.1;
}

.ag-page-sub {
  margin: 8px 0 0;
  max-width: 660px;
  color: var(--text-3);
  font-size: 13px;
  line-height: 1.55;
}

.ag-page-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  flex-shrink: 0;
}

.ag-page-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 20px;
}

.ag-search-capsule {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 16px;
  border-radius: var(--radius-pill);
  background: var(--surface);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid var(--border);
  box-shadow: var(--shadow-card);
  min-width: 260px;
  flex: 0 1 340px;
  transition:
    border-color 0.16s ease,
    box-shadow 0.16s ease;

  &:focus-within {
    border-color: var(--border-hover);
    box-shadow: var(--shadow-lift);
  }

  input {
    flex: 1;
    min-width: 0;
    border: none;
    outline: none;
    background: transparent;
    color: var(--text);
    font-family: inherit;
    font-size: 13.5px;

    &::placeholder {
      color: var(--text-3);
    }
  }
}

.ag-search-icon {
  color: var(--text-3);
}

.ag-filter-group {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.ag-pill-btn {
  padding: 8px 15px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border);
  background: var(--surface);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  color: var(--text-2);
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s ease;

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

.ag-page-pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 22px;
}

@media (max-width: 700px) {
  .ag-page-title {
    font-size: 28px;
  }

  .ag-search-capsule {
    min-width: 0;
    flex: 1 1 100%;
  }
}
</style>
