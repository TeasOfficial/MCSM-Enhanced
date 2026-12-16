<script setup lang="ts">
import CopyButton from "@/components/CopyButton.vue";
import { PERMISSION_MAP } from "@/config/const";
import { t } from "@/lang/i18n";
import { bind2FA, confirm2FA, setUserApiKey, updatePassword } from "@/services/apis/user";
import { useAppStateStore } from "@/stores/useAppStateStore";
import { useAppToolsStore } from "@/stores/useAppToolsStore";
import { reportErrorMsg } from "@/tools/validator";
import { CloseOutlined } from "@ant-design/icons-vue";
import { message } from "ant-design-vue";
import { computed, onMounted, onUnmounted, reactive } from "vue";

const { state, updateUserInfo, generatedApiKey } = useAppStateStore();
const { state: tools } = useAppToolsStore();

const { execute: executeSetUserApiKey, isLoading: setUserApiKeyLoading } = setUserApiKey();
const { execute: executeUpdatePassword, isLoading: updatePasswordLoading } = updatePassword();
const { execute: executeBind2FA, isLoading: bind2FALoading } = bind2FA();
const { execute: executeConfirm2FA, isLoading: confirm2FALoading } = confirm2FA();

const formState = reactive({
  resetPassword: false,
  TOTPCode: "",
  password1: "",
  password2: "",
  qrcode: ""
});

const resetTransientState = () => {
  formState.resetPassword = false;
  formState.password1 = "";
  formState.password2 = "";
  formState.TOTPCode = "";
  formState.qrcode = "";
};

const closeDrawer = () => {
  tools.showUserInfoDialog = false;
  resetTransientState();
};

const onKeyDown = (event: KeyboardEvent) => {
  if (tools.showUserInfoDialog && event.key === "Escape") {
    closeDrawer();
  }
};

onMounted(() => {
  document.addEventListener("keydown", onKeyDown);
});

onUnmounted(() => {
  document.removeEventListener("keydown", onKeyDown);
});

const userInitials = computed(() => {
  const name = state.userInfo?.userName?.trim() || "U";
  return name.slice(0, 2).toUpperCase();
});

const shortId = (id?: string) => {
  if (!id) return "--";
  return id.length > 14 ? `${id.slice(0, 8)}…${id.slice(-4)}` : id;
};

const copyUuid = async (uuid?: string) => {
  if (!uuid) return;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(uuid);
    }
    message.success(t("TXT_CODE_b858d78a"));
  } catch {
    // clipboard unavailable
  }
};

const handleGenerateApiKey = async (enable: boolean) => {
  try {
    const newKey = await executeSetUserApiKey({
      data: {
        enable
      },
      forceRequest: true,
      errorAlert: true
    });

    updateUserInfo();
    generatedApiKey.value = enable ? newKey.value : undefined;
    return message.success(t("TXT_CODE_d3de39b4"));
  } catch (error: any) {
    return reportErrorMsg(error.message);
  }
};

const handleChangePassword = async () => {
  if (formState.password1 !== formState.password2) return reportErrorMsg(t("TXT_CODE_d51f5d6"));
  if (formState.password1.length < 9 || formState.password1.length > 36) {
    return reportErrorMsg(t("TXT_CODE_cc5a3aea"));
  }
  try {
    await executeUpdatePassword({
      data: {
        passWord: formState.password1
      }
    });
    message.success(t("TXT_CODE_d3de39b4"));
    setTimeout(() => {
      window.location.reload();
    }, 600);
  } catch (error: any) {
    return reportErrorMsg(error.message);
  }
};

const handleBind2FA = async () => {
  try {
    const qrcode = await executeBind2FA({
      data: {}
    });
    if (qrcode.value) {
      formState.qrcode = String(qrcode.value);
      await updateUserInfo();
    }
  } catch (error: any) {
    return reportErrorMsg(error.message);
  }
};

const confirm2FACode = async () => {
  const TOTPCode = formState.TOTPCode;
  try {
    await executeConfirm2FA({
      data: {
        enable: true,
        TOTPCode
      }
    });
  } catch {
    return message.error(t("TXT_CODE_3d68e43b"));
  }
  message.success(t("TXT_CODE_d3de39b4"));
  await updateUserInfo();
  formState.TOTPCode = "";
  formState.qrcode = "";
};

const disable2FACode = async () => {
  try {
    await executeConfirm2FA({
      data: {
        enable: false,
        TOTPCode: "000000"
      }
    });
    message.success(t("TXT_CODE_d3de39b4"));
    await updateUserInfo();
    formState.qrcode = "";
  } catch (error: any) {
    return reportErrorMsg(error.message);
  }
};
</script>

<template>
  <Teleport to="body">
    <Transition name="ag-drawer-fade">
      <div v-if="tools.showUserInfoDialog" class="ag-acct-backdrop" @click.self="closeDrawer">
        <aside
          class="ag-acct-drawer"
          role="dialog"
          aria-modal="true"
          :aria-label="t('TXT_CODE_9bb2f08b')"
        >
          <!-- Sticky Header -->
          <header class="ag-acct-head">
            <div class="ag-acct-identity">
              <div class="ag-acct-avatar">{{ userInitials }}</div>
              <div class="ag-acct-title-group">
                <div class="ag-acct-name-row">
                  <h2 class="ag-acct-name">{{ state.userInfo?.userName || "--" }}</h2>
                  <span class="ag-acct-role">
                    {{ PERMISSION_MAP[String(state.userInfo?.permission)] || "--" }}
                  </span>
                </div>
                <span class="ag-acct-sub">{{ t("TXT_CODE_9bb2f08b") }}</span>
              </div>
            </div>

            <button
              type="button"
              class="ag-acct-close"
              aria-label="Close"
              @click="closeDrawer"
            >
              <CloseOutlined />
            </button>
          </header>

          <!-- Scrollable Body -->
          <div class="ag-acct-body">
            <!-- Section 1: Account Specs -->
            <section class="ag-acct-section">
              <dl class="ag-acct-specs">
                <div class="ag-acct-spec-row">
                  <dt>{{ t("TXT_CODE_c5c56801") }}</dt>
                  <dd class="ag-mono">{{ state.userInfo?.registerTime || "--" }}</dd>
                </div>
                <div class="ag-acct-spec-row">
                  <dt>{{ t("TXT_CODE_d7ee9ba") }}</dt>
                  <dd class="ag-mono">{{ state.userInfo?.loginTime || "--" }}</dd>
                </div>
              </dl>

              <button
                type="button"
                class="ag-acct-id-row"
                :title="state.userInfo?.uuid"
                @click="copyUuid(state.userInfo?.uuid)"
              >
                <span class="ag-acct-id-k">{{ t("TXT_CODE_1d9d0746") }}</span>
                <span class="ag-acct-id-v">{{ shortId(state.userInfo?.uuid) }}</span>
              </button>
            </section>

            <!-- Section 2: Password -->
            <section class="ag-acct-section">
              <div class="ag-acct-sec-head">
                <span class="ag-acct-sec-title">{{ t("TXT_CODE_551b0348") }}</span>
                <a-button
                  v-if="!formState.resetPassword"
                  size="small"
                  danger
                  @click="formState.resetPassword = true"
                >
                  {{ t("TXT_CODE_50d471b2") }}
                </a-button>
              </div>

              <div v-if="formState.resetPassword" class="ag-acct-expand">
                <a-input-password
                  v-model:value="formState.password1"
                  :placeholder="t('TXT_CODE_4f6c39d3')"
                />
                <a-input-password
                  v-model:value="formState.password2"
                  :placeholder="t('TXT_CODE_37924654')"
                  @keyup.enter="handleChangePassword"
                />
                <div class="ag-acct-btn-row">
                  <a-button
                    @click="
                      formState.resetPassword = false;
                      formState.password1 = '';
                      formState.password2 = '';
                    "
                  >
                    {{ t("TXT_CODE_a0451c97") }}
                  </a-button>
                  <a-button
                    type="primary"
                    :loading="updatePasswordLoading"
                    @click="handleChangePassword"
                  >
                    {{ t("TXT_CODE_d507abff") }}
                  </a-button>
                </div>
              </div>
            </section>

            <!-- Section 3: 2FA -->
            <section class="ag-acct-section">
              <div class="ag-acct-sec-head">
                <span class="ag-acct-sec-title">{{ t("TXT_CODE_61eae8a6") }}</span>
                <div v-if="!formState.qrcode" class="ag-acct-inline-actions">
                  <a-button size="small" :loading="bind2FALoading" @click="handleBind2FA">
                    {{ state.userInfo?.open2FA ? t("TXT_CODE_85a33a84") : t("TXT_CODE_a492ae63") }}
                  </a-button>
                  <a-button
                    v-if="state.userInfo?.open2FA"
                    size="small"
                    danger
                    :loading="confirm2FALoading"
                    @click="disable2FACode"
                  >
                    {{ t("TXT_CODE_edd64e4d") }}
                  </a-button>
                </div>
              </div>

              <div v-if="formState.qrcode" class="ag-acct-expand">
                <ol class="ag-acct-steps">
                  <li>{{ t("TXT_CODE_cc561947") }}</li>
                  <li>{{ t("TXT_CODE_fffce4a8") }}</li>
                  <li>{{ t("TXT_CODE_af2a6972") }}</li>
                </ol>
                <div class="ag-acct-qr-wrap">
                  <img :src="formState.qrcode" alt="2FA QR Code" class="ag-acct-qr" />
                </div>
                <a-input
                  v-model:value="formState.TOTPCode"
                  :placeholder="t('TXT_CODE_7ac8b1d3')"
                  @keyup.enter="confirm2FACode"
                />
                <div class="ag-acct-btn-row">
                  <a-button
                    @click="
                      formState.qrcode = '';
                      formState.TOTPCode = '';
                    "
                  >
                    {{ t("TXT_CODE_a0451c97") }}
                  </a-button>
                  <a-button type="primary" :loading="confirm2FALoading" @click="confirm2FACode">
                    {{ t("TXT_CODE_b0a18c20") }}
                  </a-button>
                </div>
              </div>
            </section>

            <!-- Section 4: API Key -->
            <section class="ag-acct-section">
              <div class="ag-acct-sec-head">
                <span class="ag-acct-sec-title">API KEY</span>
              </div>
              <p class="ag-acct-desc">{{ t("TXT_CODE_b2dbf778") }}</p>

              <div v-if="generatedApiKey" class="ag-acct-key-box">
                <code class="ag-acct-key-val">{{ generatedApiKey }}</code>
                <CopyButton size="small" type="text" :value="generatedApiKey" />
              </div>
              <div v-else-if="state.userInfo?.apiKey" class="ag-acct-key-box is-muted">
                <span>{{ t("TXT_CODE_1e7b57ae") }}</span>
              </div>
              <div v-else class="ag-acct-key-box is-muted">
                <span>{{ t("TXT_CODE_d7dbc7c2") }}</span>
              </div>

              <div class="ag-acct-inline-actions">
                <a-button
                  :loading="setUserApiKeyLoading"
                  @click="handleGenerateApiKey(true)"
                >
                  {{ t("TXT_CODE_d51cd7ae") }}
                </a-button>
                <a-popconfirm
                  v-if="generatedApiKey || state.userInfo?.apiKey"
                  :title="t('TXT_CODE_6819de18')"
                  @confirm="handleGenerateApiKey(false)"
                >
                  <a-button danger>{{ t("TXT_CODE_718c9310") }}</a-button>
                </a-popconfirm>
              </div>
            </section>
          </div>
        </aside>
      </div>
    </Transition>
  </Teleport>
</template>

<style lang="scss" scoped>
.ag-acct-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1050;
  padding: 16px;
  background: rgba(11, 12, 16, 0.44);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  display: flex;
  justify-content: flex-end;
}

.ag-acct-drawer {
  width: min(440px, calc(100vw - 32px));
  height: 100%;
  background: var(--surface-solid);
  border: 1px solid var(--border);
  border-radius: var(--radius-surface);
  box-shadow: 0 28px 80px rgba(0, 0, 0, 0.34);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  text-align: left;
}

.ag-acct-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 20px 22px;
  border-bottom: 1px solid var(--border);
  flex-shrink: 0;
}

.ag-acct-identity {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.ag-acct-avatar {
  width: 40px;
  height: 40px;
  border-radius: var(--radius-pill);
  background: var(--pill-bg);
  color: var(--pill-txt);
  display: inline-grid;
  place-items: center;
  font-family: var(--font-mono);
  font-size: 13px;
  font-weight: 650;
  flex-shrink: 0;
}

.ag-acct-title-group {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.ag-acct-name-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.ag-acct-name {
  margin: 0;
  font-size: 17px;
  font-weight: 600;
  letter-spacing: -0.02em;
  color: var(--text);
  line-height: 1.25;
}

.ag-acct-role {
  padding: 2px 9px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border);
  background: var(--surface-soft);
  color: var(--text-2);
  font-size: 11px;
  font-weight: 550;
}

.ag-acct-sub {
  font-size: 12px;
  color: var(--text-3);
}

.ag-acct-close {
  width: 32px;
  height: 32px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border);
  background: var(--surface-soft);
  color: var(--text-2);
  display: inline-grid;
  place-items: center;
  cursor: pointer;
  flex-shrink: 0;
  transition: all 0.15s ease;

  &:hover {
    border-color: var(--border-hover);
    color: var(--text);
  }
}

.ag-acct-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 20px 22px;
  display: flex;
  flex-direction: column;
  gap: 20px;
  scrollbar-width: thin;
  scrollbar-color: var(--border-hover) transparent;

  &::-webkit-scrollbar {
    width: 5px;
  }

  &::-webkit-scrollbar-track {
    background: transparent;
  }

  &::-webkit-scrollbar-thumb {
    border-radius: 999px;
    background: var(--border-hover);
  }
}

.ag-acct-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-bottom: 18px;
  border-bottom: 1px solid var(--border);

  &:last-child {
    padding-bottom: 0;
    border-bottom: none;
  }
}

.ag-acct-specs {
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.ag-acct-spec-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  font-size: 13px;

  dt {
    margin: 0;
    color: var(--text-3);
  }

  dd {
    margin: 0;
    color: var(--text);
    text-align: right;
  }
}

.ag-mono {
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
}

.ag-acct-id-row {
  width: calc(100% + 12px);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px;
  margin: 2px -6px 0;
  border: none;
  border-radius: 10px;
  background: transparent;
  font-family: inherit;
  cursor: pointer;
  transition: background-color 0.14s ease;

  &:hover {
    background: var(--surface-soft);
  }
}

.ag-acct-id-k {
  font-size: 13px;
  color: var(--text-3);
}

.ag-acct-id-v {
  font-family: var(--font-mono);
  font-size: 12.5px;
  color: var(--text-2);
}

.ag-acct-sec-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.ag-acct-sec-title {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--text);
}

.ag-acct-inline-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.ag-acct-expand {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-top: 4px;
}

.ag-acct-btn-row {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

.ag-acct-steps {
  margin: 0;
  padding-left: 18px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12.5px;
  color: var(--text-2);
  line-height: 1.5;
}

.ag-acct-qr-wrap {
  display: flex;
  justify-content: center;
  padding: 6px 0;
}

.ag-acct-qr {
  height: 168px;
  width: 168px;
  padding: 10px;
  background: #ffffff;
  border-radius: 14px;
}

.ag-acct-desc {
  margin: 0;
  font-size: 12.5px;
  color: var(--text-3);
  line-height: 1.55;
}

.ag-acct-key-box {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 12px;
  border: 1px solid var(--border);
  background: var(--surface-soft);
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--text);

  &.is-muted {
    color: var(--text-3);
    font-family: var(--font-sans);
  }
}

.ag-acct-key-val {
  min-width: 0;
  overflow-wrap: anywhere;
  font-family: inherit;
}

.ag-drawer-fade-enter-active,
.ag-drawer-fade-leave-active {
  transition: opacity 0.2s ease;

  .ag-acct-drawer {
    transition: transform 0.24s var(--motion-ease), opacity 0.2s ease;
  }
}

.ag-drawer-fade-enter-from,
.ag-drawer-fade-leave-to {
  opacity: 0;

  .ag-acct-drawer {
    transform: translateX(24px);
    opacity: 0;
  }
}
</style>
