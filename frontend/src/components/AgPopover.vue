<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";

const props = withDefaults(
  defineProps<{
    align?: "left" | "right";
    minWidth?: string;
    disabled?: boolean;
  }>(),
  {
    align: "left",
    minWidth: "220px",
    disabled: false
  }
);

const open = ref(false);
const rootRef = ref<HTMLElement | null>(null);

const toggle = (event?: MouseEvent) => {
  event?.stopPropagation();
  if (props.disabled) return;
  open.value = !open.value;
};

const close = () => {
  open.value = false;
};

const onDocumentClick = (event: MouseEvent) => {
  if (!open.value) return;
  const target = event.target as Node | null;
  if (rootRef.value && target && !rootRef.value.contains(target)) {
    open.value = false;
  }
};

const onKeyDown = (event: KeyboardEvent) => {
  if (open.value && event.key === "Escape") {
    open.value = false;
  }
};

onMounted(() => {
  document.addEventListener("click", onDocumentClick);
  document.addEventListener("keydown", onKeyDown);
});

onUnmounted(() => {
  document.removeEventListener("click", onDocumentClick);
  document.removeEventListener("keydown", onKeyDown);
});

defineExpose({ open, close, toggle });
</script>

<template>
  <div ref="rootRef" class="ag-popover-root">
    <div class="ag-popover-trigger" @click="toggle">
      <slot name="trigger" :open="open" />
    </div>
    <Transition name="ag-pop">
      <div
        v-if="open"
        class="ag-popover-panel"
        :class="`align-${align}`"
        :style="{ minWidth }"
        @click.stop
      >
        <slot :close="close" />
      </div>
    </Transition>
  </div>
</template>

<style lang="scss" scoped>
.ag-popover-root {
  position: relative;
  display: inline-flex;
  align-items: center;
}

.ag-popover-trigger {
  display: inline-flex;
  align-items: center;
}

.ag-popover-panel {
  position: absolute;
  top: calc(100% + 8px);
  z-index: 80;
  padding: 6px;
  border-radius: 20px;
  background: var(--surface-solid);
  border: 1px solid var(--border);
  box-shadow: var(--shadow-lift);
  color: var(--text);
  text-align: left;

  &.align-left {
    left: 0;
  }

  &.align-right {
    right: 0;
  }
}

.ag-pop-enter-active,
.ag-pop-leave-active {
  transition:
    opacity 160ms var(--motion-ease),
    transform 160ms var(--motion-ease);
}

.ag-pop-enter-from,
.ag-pop-leave-to {
  opacity: 0;
  transform: translateY(-4px) scale(0.98);
}
</style>
