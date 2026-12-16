<script setup lang="ts">
import { t } from "@/lang/i18n";
import {
  INSTANCE_PERMISSION_ALL,
  normalizeInstancePermissions,
  type InstancePermission
} from "@/types/user";
import { computed, ref, watch } from "vue";

const props = defineProps<{
  open: boolean;
  permissions?: InstancePermission[];
  title?: string;
}>();

const emit = defineEmits<{
  "update:open": [value: boolean];
  save: [value: InstancePermission[]];
}>();

const permissionItems: Array<{ value: InstancePermission; label: string }> = [
  { value: "start", label: t("TXT_CODE_57245e94") },
  { value: "stop", label: t("TXT_CODE_b1dedda3") },
  { value: "restart", label: t("TXT_CODE_47dcfa5") },
  { value: "kill", label: t("TXT_CODE_7b67813a") },
  { value: "update", label: t("TXT_CODE_40ca4f2") },
  { value: "terminal", label: t("TXT_CODE_4ccdd3a0") },
  { value: "files", label: t("TXT_CODE_ae533703") },
  { value: "config", label: t("TXT_CODE_d07742fe") },
  { value: "schedule", label: t("TXT_CODE_b7d026f8") },
  { value: "mods", label: t("TXT_CODE_MOD_MANAGER") }
];

const draft = ref<InstancePermission[]>([]);

watch(
  () => [props.open, props.permissions] as const,
  ([open, permissions]) => {
    if (open) draft.value = normalizeInstancePermissions(permissions);
  },
  { immediate: true }
);

const selectedSet = computed(() => new Set(draft.value));

const togglePermission = (permission: InstancePermission, checked: boolean) => {
  const next = new Set(draft.value);
  if (checked) next.add(permission);
  else next.delete(permission);
  draft.value = INSTANCE_PERMISSION_ALL.filter((item) => next.has(item));
};

const setFullAccess = () => {
  draft.value = [...INSTANCE_PERMISSION_ALL];
};

const setViewOnly = () => {
  draft.value = [];
};

const save = () => {
  emit("save", [...draft.value]);
  emit("update:open", false);
};
</script>

<template>
  <a-modal
    :open="open"
    :title="title || t('TXT_CODE_16853efe')"
    :ok-text="t('TXT_CODE_abfe9512')"
    :cancel-text="t('TXT_CODE_a0451c97')"
    width="680px"
    @ok="save"
    @cancel="emit('update:open', false)"
  >
    <p class="permission-description">{{ t("TXT_CODE_INSTANCE_PERMISSION_DESC") }}</p>

    <div class="permission-presets">
      <a-button @click="setFullAccess">
        {{ t("TXT_CODE_INSTANCE_PERMISSION_FULL") }}
      </a-button>
      <a-button @click="setViewOnly">
        {{ t("TXT_CODE_INSTANCE_PERMISSION_VIEW_ONLY") }}
      </a-button>
      <span class="permission-count">{{ draft.length }} / {{ INSTANCE_PERMISSION_ALL.length }}</span>
    </div>

    <div class="permission-grid">
      <label v-for="item in permissionItems" :key="item.value" class="permission-item">
        <a-checkbox
          :checked="selectedSet.has(item.value)"
          @change="(event: any) => togglePermission(item.value, event.target.checked)"
        />
        <span>{{ item.label }}</span>
      </label>
    </div>
  </a-modal>
</template>

<style lang="scss" scoped>
.permission-description {
  margin: 0 0 16px;
  color: var(--text-3);
  font-size: 13px;
  line-height: 1.55;
}

.permission-presets {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 16px;
}

.permission-count {
  margin-left: auto;
  color: var(--text-3);
  font-family: var(--font-mono);
  font-size: 12px;
}

.permission-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.permission-item {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 44px;
  padding: 10px 12px;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--surface-soft);
  color: var(--text);
  font-size: 13px;
  cursor: pointer;
}

@media (max-width: 620px) {
  .permission-grid {
    grid-template-columns: 1fr;
  }
}
</style>
