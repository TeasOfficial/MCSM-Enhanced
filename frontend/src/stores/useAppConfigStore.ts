/* eslint-disable no-unused-vars */
import logo from "@/assets/logo.png";
import { getAllLayoutConfig } from "@/config/originLayoutConfig";
import { getCurrentLang, setLanguage } from "@/lang/i18n";
import type { FeedbackPosition, LoginLayout } from "@/types";
import { AppTheme, THEME_KEY } from "@/types/const";
import { createGlobalState, useLocalStorage, usePreferredDark } from "@vueuse/core";
import { message, notification, theme as antTheme } from "ant-design-vue";
import type { ThemeConfig } from "ant-design-vue/es/config-provider/context";
import { computed, onMounted, reactive, ref, watch } from "vue";
import { useLayoutConfigStore } from "./useLayoutConfig";

const SIDEBAR_POSITION_STORAGE_KEY = "MCSM_SIDEBAR_POSITION";
const PARTICLES_STORAGE_KEY = "MCSM_ANTIGRAVITY_PARTICLES";

const FONT_SANS =
  '"Google Sans", "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif';

export const useAppConfigStore = createGlobalState(() => {
  const isPreferredDark = usePreferredDark();
  const { getSettingsConfig } = useLayoutConfigStore();

  const themeToken = {
    fontFamily: FONT_SANS,
    fontSizeLG: 14,
    fontSizeSM: 12,
    fontSizeXL: 18,
    borderRadius: 14,
    borderRadiusLG: 22,
    borderRadiusSM: 10,
    colorPrimary: "#2563eb",
    colorInfo: "#2563eb",
    colorLink: "#2563eb",
    colorSuccess: "#10b981",
    colorWarning: "#d97706",
    colorError: "#ef4444",
    colorBgLayout: "#ffffff",
    colorBgContainer: "#ffffff",
    colorBgElevated: "#ffffff",
    colorBorder: "rgba(15, 23, 42, 0.08)",
    colorBorderSecondary: "rgba(15, 23, 42, 0.06)",
    colorText: "#111318",
    colorTextSecondary: "#525866",
    colorTextTertiary: "#8c93a3"
  };
  const theme: ThemeConfig = reactive({
    algorithm: antTheme.defaultAlgorithm,
    token: themeToken,
    components: {
      Button: {
        borderRadius: 999,
        borderRadiusLG: 999,
        borderRadiusSM: 999,
        controlHeight: 36
      },
      Modal: {
        borderRadiusLG: 24,
        borderRadiusSM: 24
      },
      Tag: {
        borderRadiusSM: 999
      }
    }
  });
  const appConfig = reactive({
    logoImage: logo as string,
    hasCustomLogo: false
  });

  const logoImage = computed(() => appConfig.logoImage);
  const hasCustomLogo = computed(() => appConfig.hasCustomLogo);

  const currentTheme = useLocalStorage<AppTheme>(THEME_KEY, AppTheme.LIGHT);
  const particlesEnabled = useLocalStorage<boolean>(PARTICLES_STORAGE_KEY, true);

  const isDarkTheme = computed(() => {
    if (currentTheme.value === AppTheme.DARK) return true;
    if (currentTheme.value === AppTheme.AUTO) return isPreferredDark.value;
    return false;
  });

  const hasBgImage = ref(false);

  const storedTheme = getAllLayoutConfig().find((page) => page.page === "__settings__")?.theme;

  /** Main app nav layout preference (kept for Settings persistence compatibility). */
  const sidebarPosition = ref<"left" | "right">(
    storedTheme?.sidebarPosition === "left" ? "left" : "right"
  );
  localStorage.setItem(SIDEBAR_POSITION_STORAGE_KEY, sidebarPosition.value);

  const loginLayout = ref<LoginLayout>(
    storedTheme?.loginLayout === "window" ? "window" : "page"
  );
  const feedbackPosition = ref<FeedbackPosition>(
    storedTheme?.feedbackPosition === "bottom-left" ||
      storedTheme?.feedbackPosition === "bottom-right" ||
      storedTheme?.feedbackPosition === "top-center"
      ? storedTheme.feedbackPosition
      : "bottom-right"
  );

  const applyFeedbackPosition = (position: FeedbackPosition) => {
    document.body.dataset.feedbackPosition = position;
    const placement =
      position === "bottom-left"
        ? "bottomLeft"
        : position === "bottom-right"
          ? "bottomRight"
          : "top";
    notification.config({ placement, maxCount: 4 });
  };

  /** Antigravity shell always uses the floating top capsule header (and bottom capsule nav on narrow screens). */
  const useSidebarLayout = computed(() => false);

  const setBackgroundImage = (url: string) => {
    const body = document.querySelector("body");
    if (body) {
      body.style.backgroundSize = "cover";
      body.style.backgroundPosition = "center";
      body.style.backgroundRepeat = "no-repeat";
      if (isDarkTheme.value) {
        body.style.backgroundImage = `linear-gradient(135deg, rgba(11,12,16,0.72), rgba(11,12,16,0.72) 100%), url(${url})`;
        body.classList.remove("app-light-extend-theme");
        body.classList.add("app-dark-extend-theme");
      } else {
        body.style.backgroundImage = `linear-gradient(135deg, rgba(255,255,255,0.45), rgba(241,244,249,0.5) 100%), url(${url})`;
        body.classList.remove("app-dark-extend-theme");
        body.classList.add("app-light-extend-theme");
      }

      hasBgImage.value = true;
    }
  };

  const setLight = () => {
    theme.algorithm = antTheme.defaultAlgorithm;
    theme.token!.colorPrimary = "#2563eb";
    theme.token!.colorInfo = "#2563eb";
    theme.token!.colorLink = "#2563eb";
    theme.token!.colorSuccess = "#10b981";
    theme.token!.colorWarning = "#d97706";
    theme.token!.colorError = "#ef4444";
    theme.token!.colorBgLayout = "#ffffff";
    theme.token!.colorBgContainer = "#ffffff";
    theme.token!.colorBgElevated = "#ffffff";
    theme.token!.colorBorder = "rgba(15, 23, 42, 0.08)";
    theme.token!.colorBorderSecondary = "rgba(15, 23, 42, 0.06)";
    theme.token!.colorText = "#111318";
    theme.token!.colorTextSecondary = "#525866";
    theme.token!.colorTextTertiary = "#8c93a3";
    document.body.classList.add("app-light-theme");
    document.body.classList.remove("app-dark-theme");
  };

  const setDark = () => {
    theme.algorithm = antTheme.darkAlgorithm;
    theme.token!.colorPrimary = "#60a5fa";
    theme.token!.colorInfo = "#60a5fa";
    theme.token!.colorLink = "#60a5fa";
    theme.token!.colorSuccess = "#34d399";
    theme.token!.colorWarning = "#fbbf24";
    theme.token!.colorError = "#f87171";
    theme.token!.colorBgLayout = "#0b0c10";
    theme.token!.colorBgContainer = "#14161e";
    theme.token!.colorBgElevated = "#14161e";
    theme.token!.colorBorder = "rgba(255, 255, 255, 0.09)";
    theme.token!.colorBorderSecondary = "rgba(255, 255, 255, 0.06)";
    theme.token!.colorText = "#f3f5f8";
    theme.token!.colorTextSecondary = "#9ca3b5";
    theme.token!.colorTextTertiary = "#646b7d";
    document.body.classList.add("app-dark-theme");
    document.body.classList.remove("app-light-theme");
  };

  const resetTheme = () => (currentTheme.value = AppTheme.LIGHT);

  const initAppTheme = async () => {
    if (
      isNaN(currentTheme.value) ||
      currentTheme.value < AppTheme.AUTO ||
      currentTheme.value > AppTheme.DARK
    ) {
      resetTheme();
    }
    const fn = {
      [AppTheme.AUTO]: () => (isPreferredDark.value ? setDark() : setLight()),
      [AppTheme.LIGHT]: () => setLight(),
      [AppTheme.DARK]: () => setDark()
    };
    fn[currentTheme.value]?.();

    const frontendSettings = await getSettingsConfig();
    if (frontendSettings?.theme?.backgroundImage)
      setBackgroundImage(frontendSettings.theme.backgroundImage);
    const pos = frontendSettings?.theme?.sidebarPosition;
    sidebarPosition.value = pos === "left" || pos === "right" ? pos : "right";
    localStorage.setItem(SIDEBAR_POSITION_STORAGE_KEY, sidebarPosition.value);
    loginLayout.value =
      frontendSettings?.theme?.loginLayout === "window" ? "window" : "page";
    const feedback = frontendSettings?.theme?.feedbackPosition;
    feedbackPosition.value =
      feedback === "bottom-left" || feedback === "bottom-right" || feedback === "top-center"
        ? feedback
        : "bottom-right";
    applyFeedbackPosition(feedbackPosition.value);
    message.config({ maxCount: 4 });
  };

  const setTheme = (t: AppTheme) => {
    currentTheme.value = t;
    initAppTheme();
  };

  const toggleLightDark = () => {
    setTheme(isDarkTheme.value ? AppTheme.LIGHT : AppTheme.DARK);
  };

  const toggleParticles = () => {
    particlesEnabled.value = !particlesEnabled.value;
  };

  const changeLanguage = (lang: string) => {
    setLanguage(lang);
  };

  const getCurrentLanguage = () => {
    return getCurrentLang() ?? "en_us";
  };

  const setLogoImage = (url: string) => {
    if (url) {
      appConfig.logoImage = url;
      appConfig.hasCustomLogo = true;
    } else {
      appConfig.logoImage = logo as string;
      appConfig.hasCustomLogo = false;
    }
  };

  watch(isPreferredDark, () => {
    if (currentTheme.value === AppTheme.AUTO) {
      initAppTheme();
    }
  });

  onMounted(async () => {
    try {
      const settingsConfig = await getSettingsConfig();
      if (settingsConfig?.theme?.logoImage) {
        setLogoImage(settingsConfig.theme.logoImage);
      }
    } catch (error) {
      console.error("Failed to load settings config:", error);
    }
  });

  return {
    appConfig,
    logoImage,
    hasCustomLogo,
    hasBgImage,
    feedbackPosition,
    loginLayout,
    sidebarPosition,
    useSidebarLayout,
    particlesEnabled,
    toggleParticles,
    toggleLightDark,
    setLogoImage,
    changeLanguage,
    getCurrentLanguage,
    isDarkTheme,
    initAppTheme,
    setTheme,
    setBackgroundImage,
    currentTheme,
    themeConfig: theme
  };
});
