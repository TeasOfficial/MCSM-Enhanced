<script setup lang="ts">
import CardPanel from "@/components/CardPanel.vue";
import { useAppRouters } from "@/hooks/useAppRouters";
import {
  getInitLanguage,
  initInstallPageFlow,
  setLanguage,
  SUPPORTED_LANGS,
  t,
  toStandardLang
} from "@/lang/i18n";
import { panelInstall } from "@/services/apis";
import { useAppStateStore } from "@/stores/useAppStateStore";
import { reportErrorMsg } from "@/tools/validator";
import { ArrowRightOutlined } from "@ant-design/icons-vue";
import type { FormInstance } from "ant-design-vue";
import { reactive, ref } from "vue";

const skeletons = [
  { span: 6, rows: 4 },
  { span: 6, rows: 4 },
  { span: 6, rows: 4 },
  { span: 6, rows: 4 },
  { span: 24, rows: 9 },
  { span: 8, rows: 6 },
  { span: 16, rows: 6 },
  { span: 8, rows: 6 },
  { span: 16, rows: 6 }
];

const { updateUserInfo, updatePanelStatus, state: appState } = useAppStateStore();

const step = ref(0);
const { toPage } = useAppRouters();
const formRef = ref<FormInstance>();
const formData = reactive({
  username: "",
  password: "",
  language: getInitLanguage()
});

const { execute: createAdminUser } = panelInstall();
const installLoading = ref(false);
const createUser = async () => {
  try {
    installLoading.value = true;
    await formRef.value?.validate();
    await createAdminUser({
      data: formData
    });
    await updatePanelStatus();
    await updateUserInfo();
    step.value++;
  } catch (err: any) {
    err.errorFields?.forEach((field: any) => {
      field?.errors?.forEach((error: any) => {
        reportErrorMsg(error);
      });
    });
  } finally {
    installLoading.value = false;
  }
};

const setLang = (lang: string) => {
  lang = toStandardLang(lang);
  initInstallPageFlow(lang);
  setLanguage(formData.language, false);
};

const toOverview = () => {
  toPage({
    path: "/",
    query: {
      from_install: 1
    }
  }).then(() => window.location.reload());
};
</script>

<template>
  <a-row :gutter="[24, 24]">
    <a-col v-for="i in skeletons" :key="i.span + i.rows" :span="i.span">
      <CardPanel :full-height="false">
        <template #body>
          <a-skeleton :paragraph="{ rows: i.rows }" />
        </template>
      </CardPanel>
    </a-col>
  </a-row>
  <div v-if="step === 0" class="install-page-container">
    <CardPanel :full-height="false" class="install-panel language-select-panel">
      <template #body>
        <a-typography style="text-align: center; margin-bottom: 40px">
          <a-typography-title :level="2" style="margin-bottom: 8px"> Language </a-typography-title>
          <a-typography-text type="secondary"> Choose your preferred language </a-typography-text>
        </a-typography>

        <div class="language-grid">
          <div
            v-for="lang in SUPPORTED_LANGS"
            :key="lang.value"
            class="language-card"
            :class="{ 'language-card-active': formData.language === lang.value }"
            @click="
              () => {
                formData.language = lang.value;
                setLang(formData.language);
              }
            "
          >
            <div class="language-card-inner language-label">
              {{ lang.label }}
            </div>
          </div>
        </div>

        <div class="text-center mt-35 mb-5">
          <a-button
            type="primary"
            size="large"
            style="min-width: 160px; height: 48px; font-size: 16px"
            @click="
              () => {
                setLang(formData.language);
                step++;
              }
            "
          >
            {{ t("TXT_CODE_5e9022f8") }}
            <ArrowRightOutlined />
          </a-button>
        </div>
      </template>
    </CardPanel>
  </div>
  <div v-if="step === 1" class="install-page-container" style="text-align: center">
    <CardPanel :full-height="false" class="install-panel">
      <template #body>
        <a-typography>
          <a-typography-title :level="3">
            {{ t("TXT_CODE_00000001") }}
          </a-typography-title>
          <a-typography-paragraph>
            <a-typography-text>
              {{ t("TXT_CODE_81d7e7c5") }}
            </a-typography-text>
          </a-typography-paragraph>
        </a-typography>
        <a-button
          v-if="appState.isInstall"
          disabled
          class="mt-45 mb-45"
          type="primary"
          size="large"
        >
          {{ t("TXT_CODE_3371000d") }}
        </a-button>
        <a-button
          v-else
          class="mt-45 mb-45"
          type="primary"
          size="large"
          style="min-width: 160px; height: 48px; font-size: 16px"
          @click="step = 2"
        >
          {{ t("TXT_CODE_351aaf7") }}
        </a-button>
      </template>
    </CardPanel>
  </div>
  <div v-if="step === 2" class="install-page-container">
    <CardPanel :full-height="false" class="install-panel">
      <template #body>
        <a-typography>
          <a-typography-title :level="3">
            {{ t("TXT_CODE_f880b5ad") }}
          </a-typography-title>
          <a-typography-paragraph>
            <a-typography-text>
              {{ t("TXT_CODE_3a056dc8") }}
            </a-typography-text>
          </a-typography-paragraph>
        </a-typography>
        <a-form ref="formRef" :model="formData" :label-col="{ span: 4 }" autocomplete="off">
          <a-form-item
            name="username"
            :rules="[{ required: true, message: t('TXT_CODE_2695488c') }]"
          >
            <a-input
              v-model:value="formData.username"
              autocomplete="off"
              :placeholder="t('TXT_CODE_eb9fcdad')"
            />
          </a-form-item>

          <a-form-item
            name="password"
            :rules="[
              {
                required: true,
                pattern: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{9,36}$/,
                message: t('TXT_CODE_ad533c70')
              }
            ]"
          >
            <a-input-password
              v-model:value="formData.password"
              autocomplete="off"
              :placeholder="t('TXT_CODE_551b0348')"
            />
          </a-form-item>

          <a-form-item :wrapper-col="{ span: 16 }">
            <a-button :loading="installLoading" type="primary" @click="createUser">
              {{ t("TXT_CODE_11d5caea") }}
            </a-button>
          </a-form-item>
        </a-form>
      </template>
    </CardPanel>
  </div>
  <div v-if="step === 3" class="install-page-container" style="text-align: center">
    <CardPanel :full-height="false" class="install-panel">
      <template #body>
        <a-result
          class="p-10"
          status="success"
          :title="t('TXT_CODE_97be50a8')"
          :sub-title="t('TXT_CODE_5a455c84')"
        >
          <template #extra>
            <a-button key="console" type="primary" @click="toOverview">
              {{ t("TXT_CODE_637d8b7c") }}
            </a-button>
          </template>
        </a-result>
      </template>
    </CardPanel>
  </div>
</template>

<style lang="scss" scoped>
.install-page-container {
  position: fixed;
  left: 0px;
  right: 0px;
  bottom: 0px;
  top: 0px;
  background-color: var(--login-overlay-bg);
  display: flex;
  justify-content: center;
  align-items: center;
  backdrop-filter: none;
  z-index: 200;
  transition: all 0.8s;

  .install-panel {
    transition: border-color 0.2s ease;
    max-width: 480px;
    width: 100%;
    background-color: var(--login-panel-bg);
    backdrop-filter: none;
    padding: 40px;
    max-height: 100%;
  }

  .language-select-panel {
    max-width: 640px;
  }

  :deep(.card-panel-content) {
    overflow: auto !important;
  }
}

.language-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
  padding: 0 20px;

  @media (max-width: 576px) {
    grid-template-columns: 1fr;
    padding: 0 10px;
  }
}

.language-card {
  display: flex;
  justify-content: center;
  align-items: center;
  position: relative;
  padding: 16px 10px;
  border-radius: 8px;
  border: 1px solid var(--border-color);
  background: var(--surface-muted);
  cursor: pointer;
  transition:
    border-color 0.2s ease,
    background-color 0.2s ease,
    color 0.2s ease;
  user-select: none;
  overflow: hidden;

  &::before {
    display: none;
  }

  &:hover {
    border-color: var(--border-strong);
    background: var(--surface-hover);
  }
}

.language-card-active {
  border-color: var(--accent-color) !important;
  background: var(--accent-soft);

  &::before {
    display: none;
  }

  .language-check {
    background: var(--accent-color);
    border-color: var(--accent-color);
  }

  .check-icon {
    opacity: 1;
    transform: scale(1);
  }

  .language-label {
    text-align: center;
    color: var(--accent-color);
  }
}

.language-card-inner {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 12px;
}

.language-check {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  border: 0 solid var(--border-color);
  background-color: var(--surface-muted);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  transition: all 0.3s ease;
}

.check-icon {
  color: white;
  font-size: 12px;
  font-weight: bold;
  opacity: 0;
  transform: scale(0);
  transition: all 0.3s cubic-bezier(0.68, -0.55, 0.265, 1.55);
}

.language-label {
  font-size: 15px;
  font-weight: 500;
  color: var(--text-color);
  transition: color 0.2s ease;
}

.final-btn {
  padding: 10px 12px;
  border: 1px solid var(--border-color);
  background-color: var(--surface-muted);

  cursor: pointer;
  user-select: none;
  transition: all 0.4s;
  border-radius: 6px;

  &:hover {
    border: 1px solid var(--border-strong);
    box-shadow: none;
  }
}

@keyframes scaleAnimation {
  0% {
    transform: scale(1);
  }
  20% {
    transform: scale(0.9);
    opacity: 1;
  }
  100% {
    transform: scale(1.6);
    opacity: 0;
  }
}
</style>
