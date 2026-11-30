<script setup lang="ts">
import UploadBubble from "@/components/UploadBubble.vue";
import { useScreen } from "@/hooks/useScreen";
import { useAppConfigStore } from "@/stores/useAppConfigStore";

import { Button, Input, Select, Table } from "ant-design-vue";
import { computed, onMounted } from "vue";
import { RouterView, useRoute } from "vue-router";
import AppBottomNav from "./components/AppBottomNav.vue";
import AppConfigProvider from "./components/AppConfigProvider.vue";
import AppHeader from "./components/AppHeader.vue";
import AppSidebarMenu from "./components/AppSidebarMenu.vue";
import Breadcrumbs from "./components/Breadcrumbs.vue";
import InputDialogProvider from "./components/InputDialogProvider.vue";
import MyselfInfoDialog from "./components/MyselfInfoDialog.vue";
import { useAppStateStore } from "./stores/useAppStateStore";
import { useLayoutContainerStore } from "./stores/useLayoutContainerStore";
import { closeAppLoading, setLoadingTitle } from "./tools/dom";

const { hasBgImage, initAppTheme, loginLayout, useSidebarLayout } = useAppConfigStore();
const { containerState } = useLayoutContainerStore();
const { state: appState } = useAppStateStore();
const { isPhone } = useScreen();
const route = useRoute();

const isFullPageLogin = computed(
  () => route.path === "/login" && loginLayout.value === "page"
);
const showBreadcrumbs = computed(() => !isFullPageLogin.value && route.path !== "/overview");

// The phone layout shows a fixed bottom navigation, so the content needs extra
// bottom room; otherwise the last row of cards is hidden behind the bar.
const showBottomNav = computed(() => isPhone.value && !useSidebarLayout.value && !isFullPageLogin.value);

const GLOBAL_COMPONENTS = [InputDialogProvider, MyselfInfoDialog, UploadBubble];

[Button, Select, Input, Table].forEach((element) => {
  element.props.size.default = "middle";
});

const designModeNavStyle = computed(() => {
  if (!appState.userInfo) return {};
  return {
    zIndex: containerState.isDesignMode ? 997 : 1
  };
});

onMounted(async () => {
  setLoadingTitle("Loading application settings...");
  await initAppTheme();
  closeAppLoading();
});
</script>

<template>
  <AppConfigProvider :has-bg-image="hasBgImage">
    <!-- App Container -->
    <div class="global-app-container" :class="{ 'is-full-page-login': isFullPageLogin }">
      <AppSidebarMenu v-if="useSidebarLayout && !isFullPageLogin" :style="designModeNavStyle" />
      <main
        class="main-content"
        :class="{
          'app-layout-sidebar-only': useSidebarLayout,
          'is-full-page-login': isFullPageLogin,
          'has-bottom-nav': showBottomNav
        }"
      >
        <AppHeader v-if="!useSidebarLayout && !isFullPageLogin" :style="designModeNavStyle" />
        <Breadcrumbs v-if="showBreadcrumbs" />
        <RouterView :key="$route.fullPath" />
      </main>
    </div>

    <!-- Mobile Bottom Navigation -->
    <AppBottomNav v-if="showBottomNav" />

    <!-- Global Components -->
    <component :is="component" v-for="(component, index) in GLOBAL_COMPONENTS" :key="index" />
  </AppConfigProvider>
</template>

<style scoped>
.global-app-container.is-full-page-login {
  max-width: none;
}

.main-content.is-full-page-login {
  width: 100%;
  height: 100%;
}
</style>
