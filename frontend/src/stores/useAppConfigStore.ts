/* eslint-disable no-unused-vars */
import logo from "@/assets/logo.png";
import { getAllLayoutConfig } from "@/config/originLayoutConfig";
import { getCurrentLang, setLanguage } from "@/lang/i18n";
import type { FeedbackPosition, LoginLayout } from "@/types";
import { AppTheme, THEME_KEY } from "@/types/const";
import { createGlobalState, useBreakpoints, useLocalStorage, usePreferredDark } from "@vueuse/core";
import { message, notification, theme as antTheme } from "ant-design-vue";
import type { ThemeConfig } from "ant-design-vue/es/config-provider/context";
import { computed, onMounted, reactive, ref, watch } from "vue";
import { useLayoutConfigStore } from "./useLayoutConfig";

const SIDEBAR_POSITION_STORAGE_KEY = "MCSM_SIDEBAR_POSITION";

export const useAppConfigStore = createGlobalState(() => {
  const isPreferredDark = usePreferredDark();
  const { getSettingsConfig } = useLayoutConfigStore();

  const themeToken = {
    fontSizeLG: 14,
    fontSizeSM: 12,
    fontSizeXL: 18,
    borderRadius: 6,
    colorPrimary: "#2563eb",
    colorInfo: "#2563eb",
    colorLink: "#2563eb",
    colorBgLayout: "#f4f6f8",
    colorBgContainer: "#ffffff",
    colorBorder: "#e2e8f0",
    colorBorderSecondary: "#edf1f5"
  };
  const theme: ThemeConfig = reactive({
    algorithm: antTheme.defaultAlgorithm,
    token: themeToken
  });
  const appConfig = reactive({
    logoImage: logo as string
  });

  const logoImage = computed(() => appConfig.logoImage);

  const currentTheme = useLocalStorage<AppTheme>(THEME_KEY, AppTheme.LIGHT);

  const isDarkTheme = computed(() => {
    if (currentTheme.value === AppTheme.DARK) return true;
    if (currentTheme.value === AppTheme.AUTO) return isPreferredDark.value;
    return false;
  });

  const hasBgImage = ref(false);

  const storedTheme = getAllLayoutConfig().find((page) => page.page === "__settings__")?.theme;

  /** Main app nav layout: "left" = sidebar, "right" = top header only. Filled by initAppTheme(). */
  const sidebarPosition = ref<"left" | "right">(
    storedTheme?.sidebarPosition === "right" ? "right" : "left"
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

  /** Whether to show the left sidebar; when false, only top header (AppHeader) is used. */
  const breakpoints = useBreakpoints({ sidebar: 1400 });
  const isWideEnoughForSidebar = breakpoints.greaterOrEqual("sidebar");
  const useSidebarLayout = computed(
    () => sidebarPosition.value === "left" && isWideEnoughForSidebar.value
  );

  const setBackgroundImage = (url: string) => {
    const body = document.querySelector("body");
    if (body) {
      body.style.backgroundSize = "cover";
      body.style.backgroundPosition = "center";
      body.style.backgroundRepeat = "no-repeat";
      if (isDarkTheme.value) {
        body.style.backgroundImage = `linear-gradient(135deg, rgba(0,0,0,0.65), rgba(0,0,0,0.65) 100%), url(${url})`;
        body.classList.remove("app-light-extend-theme");
        body.classList.add("app-dark-extend-theme");
      } else {
        body.style.backgroundImage = `linear-gradient(135deg, rgba(220,220,220,0.3), rgba(53,53,53,0.3) 100%), url(${url})`;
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
    theme.token!.colorBgLayout = "#f4f6f8";
    theme.token!.colorBgContainer = "#ffffff";
    theme.token!.colorBorder = "#e2e8f0";
    theme.token!.colorBorderSecondary = "#edf1f5";
    document.body.classList.add("app-light-theme");
    document.body.classList.remove("app-dark-theme");
  };

  const setDark = () => {
    theme.algorithm = antTheme.darkAlgorithm;
    theme.token!.colorPrimary = "#3b82f6";
    theme.token!.colorInfo = "#3b82f6";
    theme.token!.colorLink = "#60a5fa";
    theme.token!.colorBgLayout = "#0f172a";
    theme.token!.colorBgContainer = "#182235";
    theme.token!.colorBorder = "#334155";
    theme.token!.colorBorderSecondary = "#243147";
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
    sidebarPosition.value = pos === "left" || pos === "right" ? pos : "left";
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

  const changeLanguage = (lang: string) => {
    setLanguage(lang);
  };

  const getCurrentLanguage = () => {
    return getCurrentLang() ?? "en_us";
  };

  const setLogoImage = (url: string) => {
    if (url) {
      appConfig.logoImage = url;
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
    hasBgImage,
    feedbackPosition,
    loginLayout,
    sidebarPosition,
    useSidebarLayout,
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
