<script setup lang="ts">
import type { RouterMetaInfo } from "@/config/router";
import { useAppRouters } from "@/hooks/useAppRouters";
import { t } from "@/lang/i18n";
import { useAppStateStore } from "@/stores/useAppStateStore";
import { computed } from "vue";
import { useRoute } from "vue-router";

export interface BreadcrumbItem {
  title: string;
  disabled: boolean;
  href: string;
}

const route = useRoute();
const { getRouteParamsUrl } = useAppRouters();
const { state: appState } = useAppStateStore();

const items = computed<BreadcrumbItem[]>(() => {
  const arr: BreadcrumbItem[] = [
    {
      title: t("TXT_CODE_f5b9d58f"),
      disabled: false,
      href: "."
    }
  ];

  const queryUrl = getRouteParamsUrl();

  if (route.meta.breadcrumbs instanceof Array) {
    const meta = route.meta as RouterMetaInfo;
    meta.breadcrumbs?.forEach((v) => {
      const params = queryUrl && !v.mainMenu ? `?${queryUrl}` : "";
      if ((appState.userInfo?.permission || 0) < v.permission) return;
      arr.push({
        title: v.name,
        disabled: false,
        href: `./#${v.path}${params}`
      });
    });
  }

  arr.push({
    title: String(route.name),
    disabled: true,
    href: `./#${route.fullPath}`
  });

  return arr;
});
</script>

<template>
  <nav class="breadcrumbs" aria-label="Breadcrumb">
    <template v-for="(item, idx) in items" :key="item.title">
      <a v-if="!item.disabled" :href="item.href" class="ag-crumb-link">{{ item.title }}</a>
      <span v-else class="ag-crumb-current">{{ item.title }}</span>
      <span v-if="idx < items.length - 1" class="ag-crumb-sep" aria-hidden="true">/</span>
    </template>
  </nav>
</template>

<style lang="scss" scoped>
.breadcrumbs {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 12px 0 4px;
  font-size: 12.5px;
  color: var(--text-3);
}

.ag-crumb-link {
  color: var(--text-2);
  text-decoration: none;
  padding: 3px 10px;
  border-radius: var(--radius-pill);
  transition:
    background-color 0.15s ease,
    color 0.15s ease;

  &:hover {
    background: var(--surface-soft);
    color: var(--text);
  }
}

.ag-crumb-current {
  color: var(--text);
  font-weight: 550;
  padding: 3px 4px;
}

.ag-crumb-sep {
  color: var(--text-3);
  opacity: 0.55;
  user-select: none;
}
</style>
