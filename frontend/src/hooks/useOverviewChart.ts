import { useAppConfigStore } from "@/stores/useAppConfigStore";
import { resolveOverviewChartPalette, withAlpha } from "@/tools/overviewChartPalette";
import { graphic, init, type ECharts, type EChartsOption } from "echarts";
import { nextTick, onMounted, onUnmounted, ref, watch } from "vue";

function getActivePalette(isDark: boolean) {
  const reader =
    typeof window === "undefined" || typeof document === "undefined"
      ? { getPropertyValue: () => "" }
      : window.getComputedStyle(document.body);
  return resolveOverviewChartPalette(reader, isDark);
}

function useResponsiveChart(dom: string, kind: "overview" | "simple") {
  const chart = ref<ECharts>();
  const { isDarkTheme } = useAppConfigStore();
  let resizeObserver: ResizeObserver | undefined;
  let dataOption: EChartsOption | undefined;

  const getDefaultOption = (includeSeries = true) => {
    const palette = getActivePalette(isDarkTheme.value);
    return kind === "overview"
      ? {
          ...getChartDefaultOption(palette),
          series: includeSeries ? [getOverviewLineSeries(palette)] : []
        }
      : getSimpleChartDefaultOption(palette);
  };

  const getMergedOption = (option?: EChartsOption): EChartsOption => {
    const base = getDefaultOption();
    if (!option) return base;

    const baseXAxis = Array.isArray(base.xAxis) ? base.xAxis[0] : base.xAxis;
    const optionXAxis = Array.isArray(option.xAxis) ? option.xAxis[0] : option.xAxis;
    const baseYAxis = Array.isArray(base.yAxis) ? base.yAxis[0] : base.yAxis;
    const optionYAxis = Array.isArray(option.yAxis) ? option.yAxis[0] : option.yAxis;
    const baseSeries = (Array.isArray(base.series) ? base.series : []) as Record<string, unknown>[];
    const optionSeries = (Array.isArray(option.series) ? option.series : []) as Record<
      string,
      unknown
    >[];

    return {
      ...base,
      ...option,
      xAxis: {
        ...baseXAxis,
        ...optionXAxis
      },
      yAxis: {
        ...baseYAxis,
        ...optionYAxis
      },
      series: baseSeries.map((series, index) => ({
        ...series,
        ...(optionSeries[index] ?? {})
      }))
    } as EChartsOption;
  };

  const refreshTheme = () => {
    chart.value?.setOption(dataOption ? getMergedOption(dataOption) : getDefaultOption(false));
  };

  onMounted(async () => {
    await nextTick();
    const element = document.getElementById(dom);
    if (!element) return;

    chart.value = init(element);
    refreshTheme();
    requestAnimationFrame(() => chart.value?.resize());

    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(() => chart.value?.resize());
      resizeObserver.observe(element);
    }
  });

  watch(isDarkTheme, async () => {
    await nextTick();
    requestAnimationFrame(refreshTheme);
  });

  onUnmounted(() => {
    resizeObserver?.disconnect();
    resizeObserver = undefined;
    chart.value?.dispose();
    chart.value = undefined;
  });

  return {
    instance: chart,
    setOption: (option: EChartsOption) => {
      dataOption = option;
      chart.value?.setOption(getMergedOption(option));
    }
  };
}

export function useSimpleChart(dom: string) {
  return useResponsiveChart(dom, "simple");
}

export function useOverviewChart(dom: string) {
  return useResponsiveChart(dom, "overview");
}

function getChartDefaultOption(
  palette = resolveOverviewChartPalette({ getPropertyValue: () => "" }, false)
): EChartsOption {
  return {
    animationDuration: 260,
    animationDurationUpdate: 220,
    tooltip: {
      trigger: "axis",
      backgroundColor: palette.tooltipBackground,
      borderColor: withAlpha(palette.accent, 0.28),
      borderWidth: 1,
      padding: [7, 10],
      textStyle: {
        color: palette.tooltipText,
        fontSize: 12
      },
      axisPointer: {
        type: "line",
        lineStyle: {
          color: withAlpha(palette.accent, 0.55),
          width: 1,
          type: "dashed"
        }
      },
      formatter: (params: any) => {
        const p = Array.isArray(params) ? params[0] : params;
        const data = p.data;
        const val =
          typeof data === "object" && data !== null && !Array.isArray(data)
            ? (data as Record<string, unknown>).value ??
              (data as Record<string, unknown>).runningInstance
            : Array.isArray(p.value)
              ? p.value[1]
              : p.value;
        const xVal =
          typeof data === "object" && data !== null && !Array.isArray(data)
            ? (data as Record<string, unknown>).time
            : p.axisValue;
        const num = Number(val);
        const displayVal = Number.isInteger(num) ? num : num.toFixed(1);
        return `<span style="color:${palette.textMuted};font-size:11px">${xVal}</span><br/><span style="color:${palette.text};font-weight:600;font-size:13px">${displayVal}</span>`;
      }
    },
    grid: {
      show: false,
      borderWidth: 0,
      top: 10,
      bottom: 26,
      left: 32,
      right: 8
    },
    xAxis: {
      type: "category",
      show: true,
      axisLabel: {
        fontSize: 10,
        color: palette.textMuted,
        margin: 6
      },
      axisLine: {
        show: true,
        lineStyle: { color: withAlpha(palette.border, 0.5) }
      },
      axisTick: { show: false }
    },
    yAxis: {
      type: "value",
      min: 0,
      show: true,
      minInterval: 1,
      axisLabel: {
        formatter: "{value}",
        fontSize: 10,
        color: palette.textMuted,
        margin: 6
      },
      splitLine: {
        show: true,
        lineStyle: {
          color: withAlpha(palette.border, 0.22),
          type: "dashed",
          width: 1
        }
      },
      axisLine: { show: false },
      axisTick: { show: false }
    },
    series: []
  };
}

function getOverviewLineSeries(palette: ReturnType<typeof resolveOverviewChartPalette>) {
  return {
    type: "line" as const,
    smooth: 0.6,
    smoothMonotone: "x" as const,
    showSymbol: false,
    lineStyle: {
      color: palette.accent,
      width: 1.6,
      shadowColor: withAlpha(palette.accent, 0.22),
      shadowBlur: 5
    },
    areaStyle: {
      color: new graphic.LinearGradient(0, 0, 0, 1, [
        { offset: 0, color: withAlpha(palette.accent, 0.34) },
        { offset: 0.62, color: withAlpha(palette.accent, 0.09) },
        { offset: 1, color: withAlpha(palette.accent, 0) }
      ])
    }
  };
}

function getSimpleChartDefaultOption(
  palette = resolveOverviewChartPalette({ getPropertyValue: () => "" }, false)
): EChartsOption {
  return {
    animationDuration: 220,
    animationDurationUpdate: 180,
    tooltip: {
      trigger: "axis",
      backgroundColor: palette.tooltipBackground,
      borderColor: withAlpha(palette.accent, 0.28),
      borderWidth: 1,
      padding: [7, 10],
      textStyle: {
        color: palette.tooltipText,
        fontSize: 12
      },
      axisPointer: {
        type: "line",
        lineStyle: {
          color: withAlpha(palette.accent, 0.55),
          width: 1,
          type: "dashed"
        }
      },
      formatter: (params: any) => {
        const p = Array.isArray(params) ? params[0] : params;
        const data = p.data;
        const val =
          typeof data === "object" && data !== null && !Array.isArray(data)
            ? data.value
            : Array.isArray(p.value)
              ? p.value[1]
              : p.value;
        const xVal =
          typeof data === "object" && data !== null && !Array.isArray(data)
            ? data.time
            : p.axisValue;
        return `<span style="color:${palette.textMuted};font-size:11px">#${xVal}</span><br/><span style="color:${palette.text};font-weight:600;font-size:13px">${Number(val).toFixed(1)}<span style="font-size:11px;font-weight:400;margin-left:1px">%</span></span>`;
      }
    },
    grid: {
      show: false,
      borderWidth: 0,
      top: 6,
      bottom: 4,
      left: 32,
      right: 6
    },
    xAxis: { type: "category", show: false },
    yAxis: {
      type: "value",
      min: 0,
      max: 100,
      show: true,
      interval: 50,
      axisLabel: {
        formatter: "{value}%",
        fontSize: 10,
        color: palette.textMuted,
        margin: 6
      },
      splitLine: {
        show: true,
        lineStyle: {
          color: withAlpha(palette.border, 0.22),
          type: "dashed",
          width: 1
        }
      },
      axisLine: { show: false },
      axisTick: { show: false }
    },
    series: [
      {
        type: "line",
        smooth: 0.6,
        smoothMonotone: "x",
        showSymbol: false,
        lineStyle: {
          color: palette.accent,
          width: 1.6,
          shadowColor: withAlpha(palette.accent, 0.22),
          shadowBlur: 5
        },
        areaStyle: {
          color: new graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: withAlpha(palette.accent, 0.3) },
            { offset: 0.62, color: withAlpha(palette.accent, 0.08) },
            { offset: 1, color: withAlpha(palette.accent, 0) }
          ])
        }
      }
    ]
  };
}
