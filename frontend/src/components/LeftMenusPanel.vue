<script setup lang="ts">
import { useScreen } from "@/hooks/useScreen";
import { onMounted, ref, type FunctionalComponent } from "vue";
import LeftMenuBtn from "./LeftMenuBtn.vue";

const { isPhone } = useScreen();

interface LeftMenuItem {
  title: string;
  key: string;
  icon?: FunctionalComponent;
  click?: () => void;
}

const props = defineProps<{
  menus: LeftMenuItem[];
}>();

const activeKey = ref<string>();

const handleChangeMenu = (item: LeftMenuItem) => {
  if (item.click) {
    return item.click();
  }
  activeKey.value = item.key;
};

const setActiveKey = (key: string) => {
  activeKey.value = key;
};

onMounted(() => {
  activeKey.value = props.menus[0].key;
});

defineExpose({
  setActiveKey
});
</script>

<template>
  <div v-if="!isPhone" class="menu-body">
    <div class="left-menu">
      <div
        v-for="item in props.menus"
        :key="item.key"
        class="left-menu-item"
        @click="handleChangeMenu(item)"
      >
        <LeftMenuBtn
          :title="item.title"
          :icon="item.icon"
          :is-active="activeKey === item.key"
        ></LeftMenuBtn>
      </div>
    </div>
    <div class="right-content">
      <slot :name="activeKey"></slot>
    </div>
  </div>

  <div v-else class="mobile-menu-body">
    <div class="mobile-menu-pills" role="tablist">
      <button
        v-for="item in props.menus"
        :key="item.key"
        type="button"
        class="mobile-pill-btn"
        :class="{ 'is-active': activeKey === item.key }"
        @click="handleChangeMenu(item)"
      >
        <component :is="item.icon" v-if="item.icon" class="mobile-pill-icon" />
        <span>{{ item.title }}</span>
      </button>
    </div>
    <div class="right-content">
      <slot :name="activeKey"></slot>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.menu-body {
  display: flex;
  align-items: flex-start;
  gap: 28px;
  width: 100%;

  .left-menu {
    flex: 0 0 220px;
    position: sticky;
    top: 84px;
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 0;
    background: transparent;
    border: none;
  }

  .left-menu-item {
    width: 100%;
  }

  .right-content {
    flex: 1;
    min-width: 0;
    max-width: 100%;
    text-align: left;
    border-radius: var(--radius-surface);
    border: 1px solid var(--border);
    background: var(--surface);
    backdrop-filter: blur(18px);
    -webkit-backdrop-filter: blur(18px);
    box-shadow: var(--shadow-card);
    overflow-x: clip;
  }
}

.mobile-menu-body {
  display: flex;
  flex-direction: column;
  gap: 16px;
  width: 100%;

  .mobile-menu-pills {
    display: flex;
    align-items: center;
    gap: 6px;
    overflow-x: auto;
    padding: 2px 0 6px;
    scrollbar-width: none;

    &::-webkit-scrollbar {
      display: none;
    }
  }

  .mobile-pill-btn {
    flex: 0 0 auto;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 36px;
    padding: 0 14px;
    border-radius: var(--radius-pill);
    border: 1px solid var(--border);
    background: var(--surface);
    color: var(--text-2);
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
    transition:
      background-color 0.16s ease,
      color 0.16s ease,
      border-color 0.16s ease;

    &.is-active {
      background: var(--pill-bg);
      color: var(--pill-txt);
      border-color: var(--pill-bg);
      font-weight: 600;
    }
  }

  .mobile-pill-icon {
    font-size: 13px;
    opacity: 0.8;
  }

  .right-content {
    width: 100%;
    text-align: left;
    border-radius: var(--radius-surface);
    border: 1px solid var(--border);
    background: var(--surface);
    backdrop-filter: blur(18px);
    -webkit-backdrop-filter: blur(18px);
    box-shadow: var(--shadow-card);
    overflow: hidden;
  }
}
</style>
