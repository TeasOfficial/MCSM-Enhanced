<script setup lang="ts">
import LayoutCardComponent from "@/components//LayoutCard.vue";
import NewCardList from "@/components//NewCardList/index.vue";
import PlaceHolderCard from "@/components//PlaceHolderCard.vue";
import CardOperator from "@/components/CardOperator.vue";
import OverviewPageHeader from "@/components/OverviewPageHeader.vue";
import { useCardDragMove } from "@/hooks/useCardDragMove";
import { PLACE_HOLDER_CARD, useCardLayoutComputed } from "@/hooks/useCardLayoutComputed";
import { useMouseEnter } from "@/hooks/useMouseEnter";
import { useScreen } from "@/hooks/useScreen";
import { useLayoutConfigStore } from "@/stores/useLayoutConfig";
import { useLayoutContainerStore } from "@/stores/useLayoutContainerStore";
import InstanceWorkspace from "@/widgets/instance/InstanceWorkspace.vue";
import { computed } from "vue";
import { useRoute } from "vue-router";
import { useRouterParams } from "../hooks/useRouterParams";

const INSTANCE_SUBPAGE_PATHS = new Set([
  "/instances/terminal/files",
  "/instances/schedule",
  "/instances/terminal/serverConfig",
  "/instances/terminal/serverConfig/fileEdit",
  "/instances/terminal/mods"
]);

const route = useRoute();
const { containerState } = useLayoutContainerStore();
const { currentRoutePath } = useRouterParams();
const { getPageLayoutConfig } = useLayoutConfigStore();
const currentLayoutConfig = getPageLayoutConfig(currentRoutePath.value);
const { computedLayout } = useCardLayoutComputed(currentLayoutConfig);
const { isPhone } = useScreen();
const instanceId = computed(() => String(route.query.instanceId || ""));
const daemonId = computed(() => String(route.query.daemonId || ""));
const isInstanceConsolePage = computed(
  () =>
    !containerState.isDesignMode &&
    currentRoutePath.value === "/instances/terminal" &&
    Boolean(instanceId.value && daemonId.value)
);
const isInstanceSubpage = computed(
  () =>
    !containerState.isDesignMode &&
    INSTANCE_SUBPAGE_PATHS.has(currentRoutePath.value) &&
    Boolean(instanceId.value && daemonId.value)
);
const isOverviewPage = computed(() => currentRoutePath.value === "/overview");
const isSingleFullWidthPage = computed(
  () => currentLayoutConfig.length === 1 && currentLayoutConfig[0].type === "Settings"
);

const getCardMinHeight = (card: ILayoutCard) => {
  if (!isOverviewPage.value) return card.height;

  const height = Number.parseFloat(card.height);
  if (card.type === "StatusBlock" && (card.height === "100px" || card.height === "200px")) {
    return "156px";
  }
  if ((card.type === "RequestChart" || card.type === "InstanceChart") && (Number.isNaN(height) || height < 248)) {
    return "248px";
  }
  return card.height;
};

const {
  dragover,
  dragleave,
  drop,
  dragstart,
  dropToNewArea,
  dragenter,
  newAreaDragenter,
  newAreaDragleave
} = useCardDragMove();

const { targetId, handleMouseEnter, handleMouseLeave } = useMouseEnter();

const showCardOperator = (card: ILayoutCard) => {
  return (
    card.type != PLACE_HOLDER_CARD && containerState.isDesignMode && targetId.value === card.id
  );
};
</script>

<template>
  <main
    class="main-layout-container"
    :class="{
      'overview-layout': isOverviewPage,
      'is-console-workspace': isInstanceConsolePage
    }"
  >
    <NewCardList v-if="containerState.isDesignMode" ref="newCardList" />
    <OverviewPageHeader v-if="isOverviewPage && !containerState.isDesignMode" />

    <InstanceWorkspace
      v-if="isInstanceConsolePage"
      mode="console"
      :instance-id="instanceId"
      :daemon-id="daemonId"
    />

    <template v-else>
      <InstanceWorkspace
        v-if="isInstanceSubpage"
        mode="subpage"
        :instance-id="instanceId"
        :daemon-id="daemonId"
      />

      <a-row
        v-if="currentLayoutConfig.length > 1"
        :class="{ 'row-order-mode': containerState.isDesignMode }"
        :gutter="[24, 24]"
      >
        <a-col
          v-for="card in computedLayout"
          :key="card.id"
          :span="24"
          :md="24"
          :lg="card.width * 2"
          class="layout-card-col"
          :class="{ 'is-order-mode': containerState.isDesignMode }"
          :data-card-type="card.type"
          :style="{ minHeight: getCardMinHeight(card) }"
          @mouseenter="() => handleMouseEnter(card.id)"
          @mouseleave="() => handleMouseLeave(card.id)"
        >
          <CardOperator v-if="showCardOperator(card)" :card="card" />
          <LayoutCardComponent
            v-if="card.type != PLACE_HOLDER_CARD"
            :card="card"
            :data-id="card.id"
            :design-mode="containerState.isDesignMode"
            :draggable="containerState.isDesignMode"
            @dragstart="(e: DragEvent) => dragstart(e, card.id)"
            @dragover="(e: DragEvent) => dragover(e, card.id)"
            @dragleave="(e: DragEvent) => dragleave(e, card.id)"
            @dragenter="(e: DragEvent) => dragenter(e, card.id)"
            @drop="(e: DragEvent) => drop(e, card.id)"
          />

          <PlaceHolderCard
            v-else-if="card.type == PLACE_HOLDER_CARD"
            :id="'layout-card-container-' + card.id"
            :design-mode="containerState.isDesignMode"
            :card="card"
            :data-id="card.id"
            :draggable="containerState.isDesignMode"
            @dragstart="(e: DragEvent) => e.preventDefault()"
            @dragover="(e: DragEvent) => e.preventDefault()"
            @dragleave="(e: DragEvent) => newAreaDragleave(e)"
            @dragenter="(e: DragEvent) => newAreaDragenter(e)"
            @drop="(e: DragEvent) => dropToNewArea(e, String(card.followId))"
          />
        </a-col>
      </a-row>

      <div
        v-if="currentLayoutConfig.length <= 1 && currentLayoutConfig.length != 0"
        :class="{
          'main-flex-center': !isPhone && !isSingleFullWidthPage && currentLayoutConfig[0].width < 10
        }"
      >
        <a-row :gutter="[0, 0]" :align="'center' as any" style="width: 100%">
          <a-col
            :span="24"
            :md="24"
            :lg="isSingleFullWidthPage ? 24 : currentLayoutConfig[0].width * 2"
            class="layout-card-col transition-all-6"
          >
            <CardOperator v-if="containerState.isDesignMode" :card="currentLayoutConfig[0]" />
            <LayoutCardComponent
              :card="currentLayoutConfig[0]"
              :data-id="currentLayoutConfig[0].id"
              :style="{ minHeight: getCardMinHeight(currentLayoutConfig[0]) }"
            />
          </a-col>
        </a-row>
      </div>
    </template>
  </main>
</template>

<style lang="scss">
// Hide the EmptyCard component when mobile device.
@media (max-width: 992px) {
  .layout-card-col[data-card-type="EmptyCard"] {
    display: none;
  }
  .layout-card-col[data-card-type="PLACEHOLDER"] {
    display: none;
  }
}
</style>

<style lang="scss" scoped>
@import "../assets/global.scss";

.layout-card-col {
  position: relative;
}
.main-flex-center {
  margin-top: 10vh;
  height: 100%;
  width: 100%;
  text-align: center;
}
.main-layout-container {
  position: relative;
  animation: fadeIn 0.2s ease-out;
  min-height: 100%;
  margin: auto;
  padding: 4px 1px 28px;
}

@keyframes fadeIn {
  0% {
    opacity: 0;
  }

  100% {
    opacity: 1;
  }
}
</style>
