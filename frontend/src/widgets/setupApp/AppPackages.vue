<script setup lang="ts">
import FadeUpAnimation from "@/components/FadeUpAnimation.vue";
import Loading from "@/components/Loading.vue";
import { SEARCH_ALL_KEY, useMarketPackages } from "@/hooks/useMarketPackages";
import { t } from "@/lang/i18n";
import type { QuickStartPackages } from "@/types";
import { ArrowLeftOutlined, SearchOutlined } from "@ant-design/icons-vue";
import { computed, onMounted } from "vue";
import PackageDetailTable from "./PackageDetailTable.vue";

const props = defineProps<{
  title?: string;
  btnText?: string;
  showCustomBtn?: boolean;
  onlyDockerTemplate?: boolean;
  fixedCategories?: QuickStartPackages[];
}>();

const emit = defineEmits<{
  "handle-select-template": [item: QuickStartPackages, type: "normal" | "docker"];
  "handle-select-category": [item: QuickStartPackages];
  "handle-back-to-category": [];
}>();

const {
  searchForm,
  appListLoading,
  filteredList: appList,
  platformOptions,
  handleSelectTopCategory,
  fetchTemplate
} = useMarketPackages({
  onlyDockerTemplate: props.onlyDockerTemplate
});

const isCategoryView = computed(() => searchForm.gameType === SEARCH_ALL_KEY);
const detailList = computed(() => (isCategoryView.value ? [] : appList.value));
const categoryCards = computed(() => [...(props.fixedCategories ?? []), ...appList.value]);

const handleBackToCategory = () => {
  searchForm.gameType = SEARCH_ALL_KEY;
  searchForm.platform = SEARCH_ALL_KEY;
  emit("handle-back-to-category");
};

const onCategoryCardClick = (item: QuickStartPackages) => {
  emit("handle-select-category", item);
};

const onTemplateSelect = (item: QuickStartPackages, type: "normal" | "docker") => {
  emit("handle-select-template", item, type);
};

onMounted(() => {
  fetchTemplate();
});

defineExpose({
  appList,
  fetchTemplate,
  handleSelectTopCategory
});
</script>

<template>
  <div v-if="appListLoading" class="ag-market-loading">
    <Loading />
    <span class="ag-market-loading-text">{{ t("TXT_CODE_7fca723a") }}</span>
  </div>

  <div v-else class="ag-packages-wrap">
    <div v-if="showCustomBtn" class="ag-custom-row">
      <a-button type="link" style="margin: 0; padding: 0">
        {{ t("TXT_CODE_181c72ba") }}
      </a-button>
    </div>

    <div class="ag-packages-toolbar">
      <div class="ag-search-capsule">
        <SearchOutlined class="ag-search-icon" />
        <input
          v-model="searchForm.keyword"
          type="text"
          :placeholder="t('TXT_CODE_ce132192')"
        />
      </div>

      <div class="ag-platform-pills">
        <button
          v-for="opt in platformOptions"
          :key="String(opt.value)"
          type="button"
          class="ag-pill-btn"
          :class="{ active: searchForm.platform === opt.value }"
          @click="searchForm.platform = String(opt.value)"
        >
          {{ opt.label }}
        </button>

        <button
          v-if="!isCategoryView"
          type="button"
          class="ag-pill-btn"
          @click="handleBackToCategory"
        >
          <ArrowLeftOutlined />
          <span>{{ t("TXT_CODE_c14b2ea3") }}</span>
        </button>
      </div>
    </div>

    <div v-if="!isCategoryView && appList.length === 0" class="ag-market-empty">
      {{ t("TXT_CODE_7356e569") }}
    </div>

    <template v-else-if="!isCategoryView">
      <PackageDetailTable
        :data-source="detailList"
        :btn-text="btnText"
        @select="(item, type) => onTemplateSelect(item, type)"
      />
    </template>

    <div v-else class="ag-category-grid">
      <fade-up-animation :delay="60">
        <div
          v-for="(item, index) in categoryCards"
          :key="item.key ?? item.title"
          :data-index="index"
          class="ag-category-card"
          @click="onCategoryCardClick(item)"
        >
          <img class="ag-category-img" :src="item.image" :alt="item.title" />
          <div class="ag-category-scrim">
            <span class="ag-category-title">{{ item.title }}</span>
          </div>
        </div>
      </fade-up-animation>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.ag-market-loading {
  height: 44vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
}

.ag-market-loading-text {
  color: var(--text-3);
  font-size: 13px;
}

.ag-packages-wrap {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.ag-custom-row {
  display: flex;
  justify-content: flex-end;
}

.ag-packages-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.ag-search-capsule {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 8px 15px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border);
  background: var(--surface-soft);
  min-width: 220px;
  flex: 0 1 300px;
  transition:
    border-color 0.16s ease,
    background-color 0.16s ease;

  &:focus-within {
    border-color: var(--border-hover);
    background: var(--surface-solid);
  }

  input {
    flex: 1;
    min-width: 0;
    border: none;
    outline: none;
    background: transparent;
    color: var(--text);
    font-family: inherit;
    font-size: 13px;

    &::placeholder {
      color: var(--text-3);
    }
  }
}

.ag-search-icon {
  color: var(--text-3);
  font-size: 13px;
}

.ag-platform-pills {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.ag-pill-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 14px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border);
  background: transparent;
  color: var(--text-2);
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s ease;

  &:hover {
    border-color: var(--border-hover);
    color: var(--text);
    background: var(--surface-soft);
  }

  &.active {
    background: var(--pill-bg);
    border-color: var(--pill-bg);
    color: var(--pill-txt);
    font-weight: 600;
  }
}

.ag-market-empty {
  display: flex;
  justify-content: center;
  align-items: center;
  height: 36vh;
  color: var(--text-3);
  font-size: 13.5px;
}

.ag-category-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

.ag-category-card {
  position: relative;
  border-radius: 20px;
  overflow: hidden;
  border: 1px solid var(--border);
  background: var(--surface-soft);
  aspect-ratio: 16 / 9;
  cursor: pointer;
  transition:
    transform 220ms var(--motion-ease),
    border-color 220ms ease,
    box-shadow 220ms ease;

  &:hover {
    transform: translateY(-4px);
    border-color: var(--border-hover);
    box-shadow: var(--shadow-lift);

    .ag-category-img {
      transform: scale(1.04);
    }
  }
}

.ag-category-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform 360ms var(--motion-ease);
}

.ag-category-scrim {
  position: absolute;
  inset: auto 0 0 0;
  padding: 28px 16px 14px;
  background: linear-gradient(180deg, rgba(11, 12, 16, 0) 0%, rgba(11, 12, 16, 0.78) 100%);
  display: flex;
  align-items: flex-end;
}

.ag-category-title {
  color: #ffffff;
  font-size: 14.5px;
  font-weight: 600;
  letter-spacing: -0.01em;
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.35);
}

@media (max-width: 960px) {
  .ag-category-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 600px) {
  .ag-category-grid {
    grid-template-columns: 1fr;
  }

  .ag-search-capsule {
    flex: 1 1 100%;
  }
}
</style>
