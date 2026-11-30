<script setup lang="ts">
import { PERMISSION_MAP } from "@/config/const";
import { useAppRouters } from "@/hooks/useAppRouters";
import { t } from "@/lang/i18n";
import {
  addUser as addUserApi,
  deleteUser as deleteUserApi,
  editUserInfo,
  getUserInfo,
  ssoUnbind as ssoUnbindApi
} from "@/services/apis";
import { useAppStateStore } from "@/stores/useAppStateStore";
import { reportErrorMsg } from "@/tools/validator";
import type { LayoutCard } from "@/types/index";
import type { BaseUserInfo, EditUserInfo } from "@/types/user";
import { message, Modal } from "ant-design-vue";
import _, { throttle } from "lodash";
import { computed, onMounted, onUnmounted, ref } from "vue";
import { PASSWORD_REGEX } from "../tools/validator";

defineProps<{
  card: LayoutCard;
}>();

interface dataType {
  total: number;
  pageSize: number;
  page: number;
  maxPage: number;
  data: BaseUserInfo[];
}

const { execute, isLoading: getUserInfoLoading } = getUserInfo();
const { toPage } = useAppRouters();
const { state: appState } = useAppStateStore();

const operationForm = ref({
  name: "",
  currentPage: 1,
  pageSize: 20
});

const total = ref(0);
const data = ref<dataType>();
const dataSource = computed(() => data?.value?.data ?? []);
const selectedUsers = ref<string[]>([]);
const currentRole = ref("");

const allSelected = computed(
  () =>
    dataSource.value.length > 0 &&
    dataSource.value.every((u) => selectedUsers.value.includes(u.uuid))
);

const toggleSelectAll = () => {
  if (allSelected.value) {
    selectedUsers.value = [];
  } else {
    selectedUsers.value = dataSource.value.map((u) => u.uuid);
  }
};

const toggleSelectUser = (uuid: string) => {
  const idx = selectedUsers.value.indexOf(uuid);
  if (idx >= 0) {
    selectedUsers.value.splice(idx, 1);
  } else {
    selectedUsers.value.push(uuid);
  }
};

const isSelected = (uuid: string) => selectedUsers.value.includes(uuid);

const roleLabel = (perm: number | string) =>
  PERMISSION_MAP[String(perm) as "1" | "10" | "-1"] || String(perm);

const roleTone = (perm: number | string) => {
  const n = Number(perm);
  if (n === 10) return "admin";
  if (n === -1) return "banned";
  return "user";
};

const userInitials = (name: string) => (name?.trim().slice(0, 2) || "U").toUpperCase();

const copyUuid = async (uuid: string) => {
  try {
    await navigator.clipboard.writeText(uuid);
    message.success(t("TXT_CODE_b814e2e6"));
  } catch {
    // clipboard unavailable
  }
};

const handleToUserResources = (user: BaseUserInfo) => {
  toPage({
    path: "/users/resources",
    query: {
      uuid: user.uuid
    }
  });
};

const handlePageChange = (page: number, pageSize: number) => {
  operationForm.value.currentPage = page;
  operationForm.value.pageSize = pageSize;
  fetchData();
};

const fetchData = async () => {
  if (operationForm.value.currentPage < 1) {
    operationForm.value.currentPage = 1;
  }
  data.value?.pageSize && (data.value.pageSize = 0);
  const res = await execute({
    params: {
      userName: operationForm.value.name,
      page: operationForm.value.currentPage,
      page_size: operationForm.value.pageSize,
      role: currentRole.value
    }
  });
  data.value = res.value;
  total.value = res.value?.total ?? 0;
};

const reload = throttle(() => {
  fetchData();
}, 600);

const deleteUser = async (userList: string[]) => {
  try {
    const { execute } = deleteUserApi();
    await execute({
      data: userList
    });
    selectedUsers.value = selectedUsers.value.filter((id) => !userList.includes(id));
    message.success(t("TXT_CODE_28190dbc"));
    await fetchData();
  } catch (error: any) {
    reportErrorMsg(error.message);
  }
};

const handleDeleteUser = async (user: BaseUserInfo) => {
  await deleteUser([user.uuid]);
};

const handleBatchDelete = async () => {
  if (selectedUsers.value.length === 0) {
    return message.warn(t("TXT_CODE_d78ad17a"));
  }
  Modal.confirm({
    title: t("TXT_CODE_ecbd7449"),
    okType: "danger",
    onOk: () => deleteUser([...selectedUsers.value]),
    maskClosable: true
  });
};

const handleSsoUnbind = async (user: BaseUserInfo) => {
  try {
    const { execute } = ssoUnbindApi();
    await execute({ data: { uuid: user.uuid } });
    message.success(t("TXT_CODE_SSO_UNBIND_SUCCESS"));
    await fetchData();
  } catch (error: any) {
    reportErrorMsg(error.message);
  }
};

const showSsoUnbindConfirm = (user: BaseUserInfo) => {
  Modal.confirm({
    title: t("TXT_CODE_SSO_UNBIND_CONFIRM", { userName: user.userName } as any),
    okType: "danger",
    onOk: () => handleSsoUnbind(user),
    maskClosable: true
  });
};

const showDeleteConfirm = (user: BaseUserInfo) => {
  Modal.confirm({
    title: () => t("TXT_CODE_e99ab99a", { userName: user.userName } as any),
    okType: "danger",
    onOk: () => handleDeleteUser(user),
    maskClosable: true
  });
};

const formDataOrigin: EditUserInfo = {
  uuid: "",
  userName: "",
  passWord: "",
  loginTime: "",
  registerTime: "",
  instances: [],
  permission: 1,
  apiKey: "",
  isInit: false,
  secret: "",
  open2FA: false,
  ssoSub: "",
  ssoBound: false
};

const isAddMode = ref(true);
const formData = ref<EditUserInfo>(_.cloneDeep(formDataOrigin));
const formErrors = ref<{ userName?: string; passWord?: string }>({});

const validateForm = (): boolean => {
  const errs: { userName?: string; passWord?: string } = {};
  const name = (formData.value.userName || "").trim();
  if (!name) {
    errs.userName = t("TXT_CODE_2695488c");
  } else if (name.length < 3 || name.length > 20) {
    errs.userName = t("TXT_CODE_3f477ec");
  }
  const pw = formData.value.passWord || "";
  if (isAddMode.value) {
    if (!pw || pw.length < 9 || pw.length > 36 || !PASSWORD_REGEX.test(pw)) {
      errs.passWord = t("TXT_CODE_6032f5a3");
    }
  } else if (pw && (pw.length < 9 || pw.length > 36 || !PASSWORD_REGEX.test(pw))) {
    errs.passWord = t("TXT_CODE_6032f5a3");
  }
  formErrors.value = errs;
  return Object.keys(errs).length === 0;
};

const userDialog = ref({
  status: false,
  title: t("TXT_CODE_e83ffa03"),
  confirmBtnLoading: false,
  show: () => {
    formErrors.value = {};
    userDialog.value.status = true;
  },
  close: () => {
    if (userDialog.value.confirmBtnLoading) return;
    userDialog.value.status = false;
  },
  resolve: async () => {
    if (!validateForm()) return;
    try {
      userDialog.value.confirmBtnLoading = true;
      if (isAddMode.value) {
        await addUserApi().execute({
          data: {
            username: formData.value.userName.trim(),
            password: formData.value.passWord!,
            permission: formData.value.permission
          }
        });
        message.success(t("TXT_CODE_c855fc29"));
      } else {
        await editUserInfo().execute({
          data: {
            config: formData.value,
            uuid: formData.value.uuid
          }
        });
        message.success(t("TXT_CODE_27efac3b"));
      }
      userDialog.value.status = false;
      formData.value = _.cloneDeep(formDataOrigin);
    } catch (error: any) {
      return reportErrorMsg(error.message);
    } finally {
      fetchData();
      userDialog.value.confirmBtnLoading = false;
    }
  }
});

const handleAddUser = async () => {
  userDialog.value.title = t("TXT_CODE_e83ffa03");
  formData.value = _.cloneDeep(formDataOrigin);
  isAddMode.value = true;
  userDialog.value.show();
};

const handleEditUser = (user: BaseUserInfo) => {
  userDialog.value.title = t("TXT_CODE_79f9a172");
  formData.value = _.cloneDeep(user);
  isAddMode.value = false;
  userDialog.value.show();
};

const search = throttle(async () => {
  operationForm.value.currentPage = 1;
  await fetchData();
}, 600);

const onKeyDown = (e: KeyboardEvent) => {
  if (e.key === "Escape" && userDialog.value.status) {
    userDialog.value.close();
  }
};

onMounted(() => {
  document.addEventListener("keydown", onKeyDown);
  fetchData();
});

onUnmounted(() => {
  document.removeEventListener("keydown", onKeyDown);
});
</script>

<template>
  <!-- Antigravity Floating Right-Side Inspector Panel (Add / Edit User) -->
  <Teleport to="body">
    <Transition name="ag-drawer-fade">
      <div v-if="userDialog.status" class="ag-drawer-mask" @click.self="userDialog.close()">
        <div class="ag-drawer-panel" role="dialog" aria-modal="true">
          <div class="ag-drawer-head">
            <div>
              <h2>{{ userDialog.title }}</h2>
              <p v-if="!isAddMode && formData.uuid" class="ag-drawer-sub">{{ formData.uuid }}</p>
            </div>
            <button
              type="button"
              class="ag-drawer-close"
              aria-label="Close"
              @click="userDialog.close()"
            >
              ✕
            </button>
          </div>

          <form class="ag-drawer-body" @submit.prevent="userDialog.resolve()">
            <div class="ag-field">
              <label class="ag-field-label">{{ t("TXT_CODE_511aea70") }}</label>
              <p class="ag-field-hint">{{ t("TXT_CODE_21b8b71a") }}</p>
              <div class="ag-role-pills">
                <button
                  v-for="(item, key) in PERMISSION_MAP"
                  :key="key"
                  type="button"
                  class="ag-role-pill"
                  :class="{ active: Number(formData.permission) === Number(key) }"
                  @click="formData.permission = Number(key)"
                >
                  {{ item }}
                </button>
              </div>
            </div>

            <div class="ag-field">
              <label class="ag-field-label" for="ag-user-name">{{ t("TXT_CODE_eb9fcdad") }}</label>
              <p class="ag-field-hint">{{ t("TXT_CODE_1987587b") }}</p>
              <input
                id="ag-user-name"
                v-model="formData.userName"
                type="text"
                class="ag-field-input"
                :class="{ 'is-error': formErrors.userName }"
                :placeholder="t('TXT_CODE_4ea93630')"
                @input="formErrors.userName = undefined"
              />
              <span v-if="formErrors.userName" class="ag-field-err">{{ formErrors.userName }}</span>
            </div>

            <div class="ag-field">
              <label class="ag-field-label" for="ag-user-pw">{{ t("TXT_CODE_551b0348") }}</label>
              <p class="ag-field-hint">
                {{ !isAddMode ? t("TXT_CODE_af1f921d") : t("TXT_CODE_1f2062c7") }}
              </p>
              <input
                id="ag-user-pw"
                v-model="formData.passWord"
                type="text"
                class="ag-field-input"
                :class="{ 'is-error': formErrors.passWord }"
                :placeholder="t('TXT_CODE_4ea93630')"
                autocomplete="new-password"
                @input="formErrors.passWord = undefined"
              />
              <span v-if="formErrors.passWord" class="ag-field-err">{{ formErrors.passWord }}</span>
            </div>

            <div v-if="!isAddMode" class="ag-field">
              <label class="ag-field-label">APIKEY</label>
              <div class="ag-readonly-chip">
                {{ formData.apiKey ? t("TXT_CODE_2f56b56e") : t("TXT_CODE_6c274bdc") }}
              </div>
            </div>

            <div v-if="isAddMode" class="ag-field-note">
              <strong>{{ t("TXT_CODE_ef0ce2e") }}</strong>
              <p>
                {{ t("TXT_CODE_9e9d3767") }}
                <a href="https://docs.mcsmanager.com/" target="_blank" rel="noopener noreferrer">
                  {{ t("TXT_CODE_b01f8383") }}
                </a>
              </p>
            </div>
          </form>

          <div class="ag-drawer-foot">
            <button type="button" class="ag-pill-btn" @click="userDialog.close()">
              {{ t("TXT_CODE_a0451c97") }}
            </button>
            <button
              type="button"
              class="ag-cta-btn"
              :disabled="userDialog.confirmBtnLoading"
              @click="userDialog.resolve()"
            >
              {{ t("TXT_CODE_d507abff") }}
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>

  <div class="ag-users-page">
    <section class="ag-users-hero">
      <div class="ag-users-title-wrap">
        <h1 class="ag-users-title">{{ card.title }}</h1>
        <span class="ag-users-count">{{ total }}</span>
      </div>
      <div class="ag-users-actions">
        <button
          type="button"
          class="ag-pill-btn"
          :disabled="getUserInfoLoading"
          @click="reload"
        >
          {{ t("TXT_CODE_b76d94e0") }}
        </button>
        <button
          v-if="selectedUsers.length > 0"
          type="button"
          class="ag-pill-btn danger"
          @click="handleBatchDelete()"
        >
          {{ t("TXT_CODE_ecbd7449") }} ({{ selectedUsers.length }})
        </button>
        <button type="button" class="ag-cta-btn" @click="handleAddUser">
          + {{ t("TXT_CODE_e83ffa03") }}
        </button>
      </div>
    </section>

    <section class="ag-users-toolbar">
      <div class="ag-users-search">
        <svg
          class="ag-users-search-icon"
          width="15"
          height="15"
          viewBox="0 0 16 16"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="7.2" cy="7.2" r="4.8" stroke="currentColor" stroke-width="1.5" />
          <path
            d="M10.9 10.9L13.8 13.8"
            stroke="currentColor"
            stroke-width="1.5"
            stroke-linecap="round"
          />
        </svg>
        <input
          v-model.trim="operationForm.name"
          type="text"
          :placeholder="t('TXT_CODE_2471b9c')"
          @input="search()"
        />
      </div>

      <div class="ag-users-filters">
        <button
          type="button"
          class="ag-pill-btn"
          :class="{ active: currentRole === '' }"
          @click="
            currentRole = '';
            search();
          "
        >
          {{ t("TXT_CODE_c48f6f64") }}
        </button>
        <button
          v-for="(p, i) in PERMISSION_MAP"
          :key="i"
          type="button"
          class="ag-pill-btn"
          :class="{ active: currentRole === String(i) }"
          @click="
            currentRole = String(i);
            search();
          "
        >
          {{ p }}
        </button>
      </div>
    </section>

    <!-- Weightless Floating User List (zero AntD table chrome) -->
    <section class="ag-user-list-surface">
      <div v-if="dataSource.length > 0" class="ag-user-list-head">
        <label class="ag-check-wrap" :title="t('TXT_CODE_f466d7a')">
          <input type="checkbox" :checked="allSelected" @change="toggleSelectAll" />
          <span class="ag-check-box" />
        </label>
        <span class="ag-col-user">{{ t("TXT_CODE_eb9fcdad") }}</span>
        <span class="ag-col-meta">{{ t("TXT_CODE_d7ee9ba") }} · {{ t("TXT_CODE_c5c56801") }}</span>
        <span class="ag-col-actions">{{ t("TXT_CODE_fe731dfc") }}</span>
      </div>

      <div v-if="getUserInfoLoading && dataSource.length === 0" class="ag-user-empty">
        <Loading />
      </div>

      <div v-else-if="dataSource.length === 0" class="ag-user-empty">
        {{ t("TXT_CODE_6c274bdc") }}
      </div>

      <div v-else class="ag-user-rows">
        <div
          v-for="record in dataSource"
          :key="record.uuid"
          class="ag-user-row"
          :class="{ 'is-selected': isSelected(record.uuid) }"
        >
          <label class="ag-check-wrap">
            <input
              type="checkbox"
              :checked="isSelected(record.uuid)"
              @change="toggleSelectUser(record.uuid)"
            />
            <span class="ag-check-box" />
          </label>

          <div class="ag-user-identity">
            <span class="ag-user-avatar" :class="`tone-${roleTone(record.permission)}`">
              {{ userInitials(record.userName) }}
            </span>
            <div class="ag-user-main">
              <div class="ag-user-name-line">
                <span class="ag-user-name">{{ record.userName }}</span>
                <span class="ag-role-badge" :class="`tone-${roleTone(record.permission)}`">
                  {{ roleLabel(record.permission) }}
                </span>
                <span
                  v-if="appState.settings?.ssoEnabled && record.ssoBound"
                  class="ag-role-badge tone-sso"
                >
                  SSO
                </span>
              </div>
              <button
                type="button"
                class="ag-uuid-chip"
                :title="record.uuid"
                @click="copyUuid(record.uuid)"
              >
                {{ record.uuid.slice(0, 8) }}…{{ record.uuid.slice(-4) }}
              </button>
            </div>
          </div>

          <div class="ag-user-times">
            <div>
              <span class="ag-time-k">{{ t("TXT_CODE_d7ee9ba") }}</span>
              <span class="ag-time-v">{{ record.loginTime || "—" }}</span>
            </div>
            <div>
              <span class="ag-time-k">{{ t("TXT_CODE_c5c56801") }}</span>
              <span class="ag-time-v">{{ record.registerTime || "—" }}</span>
            </div>
          </div>

          <div class="ag-user-row-actions">
            <button
              type="button"
              class="ag-row-pill"
              @click="handleToUserResources(record)"
            >
              {{ t("TXT_CODE_4d934e3a") }}
            </button>
            <button type="button" class="ag-row-pill" @click="handleEditUser(record)">
              {{ t("TXT_CODE_236f70aa") }}
            </button>
            <button
              v-if="appState.settings?.ssoEnabled && record.ssoBound"
              type="button"
              class="ag-row-pill"
              @click="showSsoUnbindConfirm(record)"
            >
              {{ t("TXT_CODE_SSO_UNBIND") }}
            </button>
            <button
              type="button"
              class="ag-row-icon-btn danger"
              :title="t('TXT_CODE_ecbd7449')"
              :aria-label="t('TXT_CODE_ecbd7449')"
              @click="showDeleteConfirm(record)"
            >
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path
                  d="M3 4.5H13M6.2 4.5V3.3C6.2 2.86 6.56 2.5 7 2.5H9C9.44 2.5 9.8 2.86 9.8 3.3V4.5M4.5 4.5L5.1 12.6C5.14 13.1 5.56 13.5 6.06 13.5H9.94C10.44 13.5 10.86 13.1 10.9 12.6L11.5 4.5"
                  stroke="currentColor"
                  stroke-width="1.4"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </section>

    <div v-if="total > operationForm.pageSize" class="ag-users-pagination">
      <a-pagination
        :current="operationForm.currentPage"
        :page-size="operationForm.pageSize"
        :total="total"
        show-size-changer
        @change="handlePageChange"
      />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.ag-users-page {
  padding-top: 14px;
  padding-bottom: 40px;
  text-align: left;
}

.ag-users-hero {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  margin-bottom: 22px;
}

.ag-users-title-wrap {
  display: flex;
  align-items: baseline;
  gap: 12px;
}

.ag-users-title {
  margin: 0;
  color: var(--text);
  font-size: 35px;
  font-weight: 550;
  letter-spacing: -0.04em;
  line-height: 1.1;
}

.ag-users-count {
  padding: 3px 10px;
  border-radius: var(--radius-pill);
  background: var(--surface-soft);
  color: var(--text-2);
  font-family: var(--font-mono);
  font-size: 12.5px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.ag-users-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.ag-users-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 20px;
}

.ag-users-search {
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

.ag-users-search-icon {
  color: var(--text-3);
  flex-shrink: 0;
}

.ag-users-filters {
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
  white-space: nowrap;
  transition: all 0.15s ease;

  &:hover:not(:disabled) {
    border-color: var(--border-hover);
    color: var(--text);
  }

  &.active {
    background: var(--pill-bg);
    border-color: var(--pill-bg);
    color: var(--pill-txt);
    font-weight: 600;
  }

  &.danger {
    color: var(--danger);
    border-color: color-mix(in srgb, var(--danger) 35%, transparent);

    &:hover {
      background: color-mix(in srgb, var(--danger) 10%, transparent);
    }
  }
}

.ag-cta-btn {
  padding: 8px 18px;
  border: none;
  border-radius: var(--radius-pill);
  background: var(--pill-bg);
  color: var(--pill-txt);
  font-family: inherit;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition:
    transform 0.16s var(--motion-ease),
    opacity 0.16s ease;

  &:hover:not(:disabled) {
    transform: translateY(-1px);
    opacity: 0.9;
  }

  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
}

/* ===== WEIGHTLESS USER LIST SURFACE ===== */
.ag-user-list-surface {
  border-radius: var(--radius-surface);
  border: 1px solid var(--border);
  background: var(--surface);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  box-shadow: var(--shadow-card);
  overflow: hidden;
}

.ag-user-list-head {
  display: grid;
  grid-template-columns: 28px minmax(220px, 1.4fr) minmax(220px, 1.2fr) auto;
  align-items: center;
  gap: 16px;
  padding: 12px 22px;
  border-bottom: 1px solid var(--border);
  color: var(--text-3);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.ag-col-actions {
  text-align: right;
  min-width: 180px;
}

.ag-user-rows {
  display: flex;
  flex-direction: column;
}

.ag-user-row {
  display: grid;
  grid-template-columns: 28px minmax(220px, 1.4fr) minmax(220px, 1.2fr) auto;
  align-items: center;
  gap: 16px;
  padding: 16px 22px;
  border-bottom: 1px solid var(--border);
  transition: background-color 0.16s ease;

  &:last-child {
    border-bottom: none;
  }

  &:hover {
    background: var(--surface-soft);
  }

  &.is-selected {
    background: color-mix(in srgb, var(--blue) 6%, transparent);
  }
}

/* Custom minimalist checkbox */
.ag-check-wrap {
  position: relative;
  display: inline-grid;
  place-items: center;
  width: 20px;
  height: 20px;
  cursor: pointer;

  input {
    position: absolute;
    opacity: 0;
    width: 0;
    height: 0;
  }
}

.ag-check-box {
  width: 17px;
  height: 17px;
  border-radius: 6px;
  border: 1.5px solid var(--border-hover);
  background: transparent;
  display: grid;
  place-items: center;
  transition: all 0.14s ease;

  &::after {
    content: "";
    width: 4px;
    height: 8px;
    border-right: 1.8px solid var(--pill-txt);
    border-bottom: 1.8px solid var(--pill-txt);
    transform: rotate(40deg) scale(0);
    margin-top: -2px;
    transition: transform 0.12s ease;
  }
}

.ag-check-wrap input:checked + .ag-check-box {
  background: var(--pill-bg);
  border-color: var(--pill-bg);

  &::after {
    transform: rotate(40deg) scale(1);
  }
}

.ag-user-identity {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.ag-user-avatar {
  width: 36px;
  height: 36px;
  border-radius: 999px;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  font-family: var(--font-mono);
  font-size: 12px;
  font-weight: 700;
  background: var(--surface-soft);
  color: var(--text);

  &.tone-admin {
    background: var(--pill-bg);
    color: var(--pill-txt);
  }

  &.tone-banned {
    background: color-mix(in srgb, var(--danger) 14%, transparent);
    color: var(--danger);
  }
}

.ag-user-main {
  min-width: 0;
}

.ag-user-name-line {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.ag-user-name {
  font-size: 15px;
  font-weight: 600;
  color: var(--text);
  letter-spacing: -0.01em;
}

.ag-role-badge {
  padding: 2px 9px;
  border-radius: var(--radius-pill);
  font-size: 11px;
  font-weight: 600;
  background: var(--surface-soft);
  color: var(--text-2);

  &.tone-admin {
    background: var(--pill-bg);
    color: var(--pill-txt);
  }

  &.tone-banned {
    background: color-mix(in srgb, var(--danger) 14%, transparent);
    color: var(--danger);
  }

  &.tone-sso {
    background: color-mix(in srgb, var(--ok) 14%, transparent);
    color: var(--ok);
  }
}

.ag-uuid-chip {
  margin-top: 3px;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--text-3);
  font-family: var(--font-mono);
  font-size: 11.5px;
  cursor: pointer;
  transition: color 0.14s ease;

  &:hover {
    color: var(--text);
  }
}

.ag-user-times {
  display: flex;
  flex-direction: column;
  gap: 3px;
  font-size: 12px;

  > div {
    display: flex;
    align-items: center;
    gap: 8px;
  }
}

.ag-time-k {
  color: var(--text-3);
  font-size: 11px;
  min-width: 56px;
}

.ag-time-v {
  color: var(--text-2);
  font-family: var(--font-mono);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.ag-user-row-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
  flex-wrap: wrap;
}

.ag-row-pill {
  padding: 6px 13px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border);
  background: var(--surface-solid);
  color: var(--text-2);
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s ease;

  &:hover {
    border-color: var(--border-hover);
    background: var(--pill-bg);
    color: var(--pill-txt);
  }
}

.ag-row-icon-btn {
  width: 30px;
  height: 30px;
  border-radius: var(--radius-pill);
  border: none;
  background: transparent;
  color: var(--text-3);
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: all 0.14s ease;

  &:hover {
    background: var(--surface-soft);
    color: var(--text);
  }

  &.danger:hover {
    background: color-mix(in srgb, var(--danger) 12%, transparent);
    color: var(--danger);
  }
}

.ag-user-empty {
  padding: 48px 20px;
  text-align: center;
  color: var(--text-3);
  font-size: 13.5px;
}

.ag-users-pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 20px;
}

@media (max-width: 900px) {
  .ag-user-list-head {
    display: none;
  }

  .ag-user-row {
    grid-template-columns: 24px 1fr;
    gap: 10px 12px;
  }

  .ag-user-times,
  .ag-user-row-actions {
    grid-column: 2;
    justify-content: flex-start;
  }
}

@media (max-width: 700px) {
  .ag-users-title {
    font-size: 28px;
  }

  .ag-users-search {
    min-width: 0;
    flex: 1 1 100%;
  }
}
</style>

<style lang="scss">
/* ===== ANTIGRAVITY RIGHT-SIDE FLOATING INSPECTOR DRAWER ===== */
.ag-drawer-mask {
  position: fixed;
  inset: 0;
  z-index: 1000;
  padding: 14px;
  display: flex;
  justify-content: flex-end;
  background: rgba(9, 11, 16, 0.28);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
}

.ag-drawer-panel {
  width: 460px;
  max-width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  background: var(--surface-solid);
  border: 1px solid var(--border);
  border-radius: var(--radius-panel);
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.24);
  color: var(--text);
  overflow: hidden;
}

.ag-drawer-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 24px 24px 16px;

  h2 {
    margin: 0;
    font-size: 20px;
    font-weight: 600;
    letter-spacing: -0.02em;
    color: var(--text);
  }
}

.ag-drawer-sub {
  margin: 4px 0 0;
  font-family: var(--font-mono);
  font-size: 11.5px;
  color: var(--text-3);
}

.ag-drawer-close {
  width: 32px;
  height: 32px;
  border-radius: 999px;
  border: none;
  background: var(--surface-soft);
  color: var(--text-2);
  display: grid;
  place-items: center;
  cursor: pointer;
  flex-shrink: 0;
  transition: all 0.14s ease;

  &:hover {
    background: var(--pill-bg);
    color: var(--pill-txt);
  }
}

.ag-drawer-body {
  flex: 1;
  overflow-y: auto;
  padding: 8px 24px 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.ag-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.ag-field-label {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--text);
}

.ag-field-hint {
  margin: 0;
  font-size: 12px;
  color: var(--text-3);
  line-height: 1.5;
}

.ag-role-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 2px;
}

.ag-role-pill {
  padding: 8px 16px;
  border-radius: 999px;
  border: 1px solid var(--border);
  background: var(--surface-soft);
  color: var(--text-2);
  font-family: inherit;
  font-size: 13px;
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

.ag-field-input {
  width: 100%;
  padding: 11px 16px;
  border-radius: 14px;
  border: 1px solid var(--border);
  background: var(--surface-soft);
  color: var(--text);
  font-family: inherit;
  font-size: 14px;
  outline: none;
  transition:
    border-color 0.16s ease,
    background-color 0.16s ease,
    box-shadow 0.16s ease;

  &::placeholder {
    color: var(--text-3);
  }

  &:focus {
    border-color: var(--border-hover);
    background: var(--surface-solid);
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--text) 8%, transparent);
  }

  &.is-error {
    border-color: var(--danger);
  }
}

.ag-field-err {
  font-size: 12px;
  color: var(--danger);
}

.ag-readonly-chip {
  padding: 10px 14px;
  border-radius: 14px;
  background: var(--surface-soft);
  color: var(--text-2);
  font-size: 13px;
}

.ag-field-note {
  padding: 14px 16px;
  border-radius: 16px;
  background: var(--surface-soft);
  font-size: 12.5px;
  color: var(--text-2);
  line-height: 1.6;

  strong {
    display: block;
    color: var(--text);
    margin-bottom: 4px;
  }

  p {
    margin: 0;
  }

  a {
    color: var(--blue);
    text-decoration: none;
  }
}

.ag-drawer-foot {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  padding: 16px 24px;
  border-top: 1px solid var(--border);
}

.ag-drawer-fade-enter-active,
.ag-drawer-fade-leave-active {
  transition: opacity 200ms ease;

  .ag-drawer-panel {
    transition: transform 240ms var(--motion-ease);
  }
}

.ag-drawer-fade-enter-from,
.ag-drawer-fade-leave-to {
  opacity: 0;

  .ag-drawer-panel {
    transform: translateX(28px);
  }
}
</style>
