<script setup lang="ts">
import AntigravityAurora from "@/components/AntigravityAurora.vue";
import AntigravityParticles from "@/components/AntigravityParticles.vue";
import UploadBubble from "@/components/UploadBubble.vue";
import { useScreen } from "@/hooks/useScreen";
import { useAppConfigStore } from "@/stores/useAppConfigStore";

import { Button, Input, Select, Table } from "ant-design-vue";
import { computed, onMounted } from "vue";
import { RouterView, useRoute } from "vue-router";
import AppBottomNav from "./components/AppBottomNav.vue";
import AppConfigProvider from "./components/AppConfigProvider.vue";
import AppHeader from "./components/AppHeader.vue";
import Breadcrumbs from "./components/Breadcrumbs.vue";
import InputDialogProvider from "./components/InputDialogProvider.vue";
import MyselfInfoDialog from "./components/MyselfInfoDialog.vue";
import { useAppStateStore } from "./stores/useAppStateStore";
import { useLayoutContainerStore } from "./stores/useLayoutContainerStore";
import { closeAppLoading, setLoadingTitle } from "./tools/dom";

const { hasBgImage, initAppTheme, loginLayout } = useAppConfigStore();
const { containerState } = useLayoutContainerStore();
const { state: appState, isLogged } = useAppStateStore();
const { isPhone } = useScreen();
const route = useRoute();

const isFullPageLogin = computed(
  () => route.path === "/login" && loginLayout.value === "page"
);

const INSTANCE_WORKSPACE_PATHS = new Set([
  "/instances/terminal",
  "/instances/terminal/files",
  "/instances/schedule",
  "/instances/terminal/serverConfig",
  "/instances/terminal/serverConfig/fileEdit",
  "/instances/terminal/mods"
]);

// Only display breadcrumbs on nested child routes (e.g. node/image, users/resources);
// instance workspace routes render their own integrated workspace header & tab bar.
const showBreadcrumbs = computed(() => {
  if (isFullPageLogin.value) return false;
  if (
    !containerState.isDesignMode &&
    INSTANCE_WORKSPACE_PATHS.has(route.path) &&
    Boolean(route.query.instanceId && route.query.daemonId)
  ) {
    return false;
  }
  const crumbs = route.meta?.breadcrumbs;
  return Array.isArray(crumbs) && crumbs.length > 0;
});

// Narrow screens show a floating bottom capsule nav; reserve bottom room so the last cards stay clear.
const showBottomNav = computed(() => isPhone.value && !isFullPageLogin.value && isLogged.value);

const GLOBAL_COMPONENTS = [InputDialogProvider, MyselfInfoDialog, UploadBubble];

[Button, Select, Input, Table].forEach((element) => {
  element.props.size.default = "middle";
});

const designModeNavStyle = computed(() => {
  if (!appState.userInfo) return {};
  return {
    zIndex: containerState.isDesignMode ? 997 : 20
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
    <!-- Weightless Ambient Aurora & Particle Field -->
    <AntigravityAurora />
    <AntigravityParticles />

    <!-- App Container -->
    <div class="global-app-container" :class="{ 'is-full-page-login': isFullPageLogin }">
      <AppHeader v-if="!isFullPageLogin" :style="designModeNavStyle" />
      <main
        class="main-content"
        :class="{
          'is-full-page-login': isFullPageLogin,
          'has-bottom-nav': showBottomNav
        }"
      >
        <Breadcrumbs v-if="showBreadcrumbs" />
        <RouterView :key="$route.fullPath" />
      </main>
    </div>

    <!-- Mobile Floating Capsule Bottom Navigation -->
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
  padding: 0;
}
</style>
