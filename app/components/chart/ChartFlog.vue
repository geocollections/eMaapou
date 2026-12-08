<script setup lang="ts">
import type { ECElementEvent } from "echarts";
import type { CustomSeriesOption, LineSeriesOption } from "echarts/charts";
import type {
  AxisPointerComponentOption,
  DataZoomComponentOption,
  GridComponentOption,
  TitleComponentOption,
  TooltipComponentOption,
} from "echarts/components";
import type { ComposeOption } from "echarts/core";
import type {
  XAXisComponentOption,
  YAXisComponentOption,
} from "echarts/types/dist/echarts.js";
import type { TitleOption } from "echarts/types/dist/shared.js";
import type { Renderer } from "~/types/enums";
import type { IFlogMethod, IFlogParameter } from "~/utils/flogParameters";
import { CustomChart, LineChart } from "echarts/charts";
import {
  AxisPointerComponent,
  DataZoomComponent,
  GridComponent,
  LegendComponent,
  TitleComponent,
  ToolboxComponent,
  TooltipComponent,
} from "echarts/components";
import { use } from "echarts/core";
import { CanvasRenderer, SVGRenderer } from "echarts/renderers";
import differenceBy from "lodash/differenceBy";
import groupBy from "lodash/groupBy";
import orderBy from "lodash/orderBy";
import ScientificChart from "vue-echarts";

type ECOption = ComposeOption<
  | GridComponentOption
  | LineSeriesOption
  | CustomSeriesOption
  | TitleComponentOption
  | TooltipComponentOption
  | DataZoomComponentOption
  | AxisPointerComponentOption
>;
interface GroupedParameter {
  id: number;
  value: number;
  name: string;
  count: number;
  methods: any[];
}
const props = withDefaults(defineProps<{
  title: string;
  minDepth: number;
  maxDepth: number;
  parameters: IFlogMethod[];
  analyses?: any[];
  samples?: any[];
  taxa?: any[];
  reverse?: boolean;
  depthGuides?: boolean;
  initialParameterCount?: number;
}>(), {
  analyses: () => [],
  samples: () => [],
  taxa: () => [],
  reverse: false,
});

use([
  CanvasRenderer,
  SVGRenderer,
  CustomChart,
  LineChart,
  GridComponent,
  TitleComponent,
  TooltipComponent,
  DataZoomComponent,
  AxisPointerComponent,
  ToolboxComponent,
  LegendComponent,
]);

interface ChartComponents {
  grid: GridComponentOption;
  xAxis: XAXisComponentOption;
  yAxis: YAXisComponentOption;
  series: LineSeriesOption[];
}

const { $translate } = useNuxtApp();
const colors = usePortalColors();
const { t } = useI18n();
const localeRoute = useLocaleRoute();
const state = reactive({
  currentMinDepth: props.minDepth,
  currentMaxDepth: props.maxDepth,
  selectedParameters: [] as IFlogParameter[],
  parameterChartWidth: 150,
  parameterChartPadding: 50,
  parameterModulePadding: 40,
  sampleChartWidth: 100,
  sampleChartPaddingLeft: 100,
  initialHeight: 618,
  currentHeight: 618,
  totalWidth: 0,
  scale: Number.parseFloat(
    (((props.maxDepth - props.minDepth) * 1000) / px2mm(618)).toFixed(0),
  ),
  currentScale: Number.parseFloat(
    (((props.maxDepth - props.minDepth) * 1000) / px2mm(618)).toFixed(0),
  ),
  option: {},
  nextGridIndex: 4,
  replace: true,
});

const { renderer, ppi } = storeToRefs(useSettings());
const containerFlogChart = ref<HTMLElement>();
const flogChart = ref<typeof ScientificChart>();

const initOptions = computed(() => {
  return {
    renderer: renderer.value,
  };
});
const updateOptions = computed(() => {
  if (state.replace) {
    return {
      notMerge: false,
      replaceMerge: ["xAxis", "yAxis", "series", "grid"],
    };
  }
  return {
    notMerge: false,
  };
});
const titleSubtext = computed(() => {
  return t("flogChart.titleSubtext", {
    scale: state.currentScale,
    minDepth: state.currentMaxDepth.toFixed(2),
    maxDepth: state.currentMinDepth.toFixed(2),
  });
});
const plotTop = props.depthGuides ? 140 : 100;
const plotBottom = 100;
const chartTitle = computed((): TitleOption => {
  return {
    id: "main-title",
    text: props.title,
    left: 60,
    subtext: titleSubtext.value,
  };
});
const methods = computed(() => {
  return props.parameters.reduce((prev, method) => {
    prev[method.value] = method;
    return prev;
  }, {} as { [K: string]: IFlogMethod });
});
const selectedParametersGrouped = computed(() => {
  return groupParameters(state.selectedParameters);
});
function calculateScale(
  maxDepth: number,
  minDepth: number,
  chartHeight: number,
) {
  return ((maxDepth - minDepth) * 1000) / px2mm(chartHeight);
}
function calculateTotalWidth() {
  const parameterModuleWidth
    = selectedParametersGrouped.value.length
      * (state.parameterChartWidth + state.parameterChartPadding)
      + state.parameterModulePadding;

  const totalWidth
    = state.sampleChartWidth
      + state.sampleChartPaddingLeft
      + parameterModuleWidth;

  if (containerFlogChart.value) {
    return containerFlogChart.value.clientWidth
      && containerFlogChart.value.clientWidth > totalWidth
      ? containerFlogChart.value.clientWidth
      : totalWidth;
  }

  return totalWidth;
}
function scaleChartHeight() {
  return (
    mm2px(
      (state.currentMaxDepth - state.currentMinDepth) * 1000 * (1 / state.scale),
    )
    * (ppi.value / 96)
  );
}
const router = useRouter();

function handleClick(params: ECElementEvent): any {
  if (params.seriesId === "samples-series") {
    const sampleId = Array.isArray(params.data)
      ? params.data[3] as string
      : undefined;
    if (sampleId === undefined) {
      return;
    }
    if (sampleId) {
      const sampleRoute = localeRoute({
        name: "sample-id",
        params: { id: sampleId },
      });
      if (!sampleRoute)
        return;
      window.open(
        router.resolve(
          sampleRoute,
        ).href,
        "_blank",
        "height=800,width=800",
      );
    }
  }
}
function handleDataZoom() {
  const datazoom = flogChart.value?.getOption().dataZoom[0];
  state.currentMinDepth = datazoom.startValue;
  state.currentMaxDepth = datazoom.endValue;
  state.currentScale = calculateScale(
    state.currentMaxDepth,
    state.currentMinDepth,
    state.currentHeight,
  );

  state.replace = false;
  state.option = {
    title: {
      id: chartTitle.value.id,
      subtext: chartTitle.value.subtext,
    },
  };
}
function groupParameters(parameters: any[]): GroupedParameter[] {
  const grouped = groupBy(parameters, "value");
  return orderBy(
    Object.entries(grouped).map(([paramId, params]) => {
      return {
        id: params[0].id,
        value: Number.parseInt(paramId),
        name: params[0].name,
        count: params[0].count,
        methods: grouped[paramId]!.map(p => p.methodValue),
      };
    }),
    ["id"],
    ["asc"],
  );
}
function handleRenderSwitch(newRenderer: Renderer) {
  renderer.value = newRenderer;
  state.replace = true;
  state.option = flogChart.value?.getOption();
}
function handlePpiChange(newPpi: number) {
  ppi.value = newPpi;
  state.currentScale = state.scale;
  state.currentHeight = scaleChartHeight();
  state.replace = false;
  state.option = {
    grid: flogChart.value?.getOption().grid.map((grid: GridComponentOption) => {
      return { id: grid.id, height: state.currentHeight };
    }),
    title: chartTitle.value,
  };
}
function handleParametersUpdate(newSelectedParameters: any[]) {
  const chart = flogChart.value;

  const addedParameters = newSelectedParameters.filter((newParam) => {
    return !state.selectedParameters.some(param => param.id === newParam.id);
  });
  const removedParameters = state.selectedParameters.filter((newParam) => {
    return !newSelectedParameters.some(param => param.id === newParam.id);
  });
  const oldGroupedParameters = groupParameters(state.selectedParameters);

  state.selectedParameters = newSelectedParameters;

  const groupedParameters = groupParameters(state.selectedParameters);

  state.totalWidth = calculateTotalWidth();

  if (addedParameters.length > 0) {
    const newDataZoomYAxisIndices = chart?.getOption().dataZoom[0].yAxisIndex;

    let parameterGridIndex = 0;
    let fromIndex = 0;
    let parameterGridPosition = 0;

    const groupedNewParameters = groupBy(newSelectedParameters, "value");
    const newOptions = addedParameters.reduce(
      (prev, addedParameter) => {
        if (groupedNewParameters[addedParameter.value]!.length > 1) {
          const series = chart
            ?.getOption()
            .series
            .find((series: LineSeriesOption) =>
              (series.id as string)?.endsWith(`-${addedParameter.value}`),
            );
          const newChartComponents = createParameterChartComponents(
            groupedParameters.find((param: any) => {
              return param.value === addedParameter.value;
            }) as GroupedParameter,
            series.xAxisIndex,
            -1,
            {
              returnComponents: ["series"],
            },
          );
          prev.series.push(...newChartComponents.series);
          return prev;
        }

        const nullGridIndex = chart?.getOption().grid.indexOf(null, fromIndex);

        if (nullGridIndex > -1) {
          state.nextGridIndex = nullGridIndex;
          fromIndex = nullGridIndex + 1;
        }
        else {
          state.nextGridIndex
            = chart?.getOption().grid.length + parameterGridIndex;
          parameterGridIndex += 1;
        }

        newDataZoomYAxisIndices.push(state.nextGridIndex);
        const newChartComponents = createParameterChartComponents(
          groupedParameters.find((param: any) => {
            return param.value === addedParameter.value;
          }) as GroupedParameter,
          state.nextGridIndex,
          oldGroupedParameters.length + parameterGridPosition,
        );

        parameterGridPosition += 1;

        prev.grid.push(newChartComponents.grid);
        prev.xAxis.push(newChartComponents.xAxis);
        prev.yAxis.push(newChartComponents.yAxis);
        prev.series.push(...newChartComponents.series);
        return prev;
      },
      {
        grid: [],
        xAxis: [],
        yAxis: [],
        series: [],
      },
    );
    state.replace = false;
    newOptions.dataZoom = {
      id: chart?.getOption().dataZoom[0].id,
      yAxisIndex: newDataZoomYAxisIndices,
    };
    state.option = newOptions;
  }
  else {
    const removed = differenceBy(
      oldGroupedParameters,
      groupedParameters,
      "value",
    );
    const modified = differenceBy(removedParameters, removed, "value");

    const currentOption = chart?.getOption();
    const gridsOrdered = orderBy(currentOption.grid, ["left"], ["asc"]);
    let position = 0;

    const newOptions = gridsOrdered.reduce(
      (prev, grid, i) => {
        if (grid == null)
          return prev;

        if (!grid.id.startsWith("parameter")) {
          prev.grid.push({ id: grid.id });
          prev.xAxis.push({ id: currentOption.xAxis[i].id });
          prev.yAxis.push({ id: currentOption.yAxis[i].id });
          prev.series.push({ id: currentOption.series[i].id });
          return prev;
        }
        const parameterValueStr = grid.id.split("-")[2];
        const parameterValue = Number.parseInt(parameterValueStr);

        const xAxis = currentOption.xAxis.find((xAxis: XAXisComponentOption) =>
          (xAxis?.id as string)?.endsWith(`-${parameterValueStr}`),
        );
        const yAxis = currentOption.yAxis.find((yAxis: YAXisComponentOption) =>
          (yAxis?.id as string)?.endsWith(`-${parameterValueStr}`),
        );
        const series = currentOption.series.filter((series: LineSeriesOption) =>
          (series?.id as string)?.endsWith(`-${parameterValueStr}`),
        );

        if (modified.some(m => m.value === parameterValue)) {
          const param = groupedParameters.find(
            m => m.value === parameterValue,
          ) as GroupedParameter;
          const newChartComponents = createParameterChartComponents(
            param,
            xAxis.gridIndex,
            position,
            {
              returnComponents: ["series", "grid"],
            },
          );
          position += 1;

          prev.grid.push({
            id: grid.id,
            left: newChartComponents.grid?.left,
          });
          prev.xAxis.push({ id: xAxis.id });
          prev.yAxis.push({ id: yAxis.id });
          prev.series.push(...newChartComponents.series);
          return prev;
        }

        if (!removed.some(m => m.value === parameterValue)) {
          const param = groupedParameters.find(
            m => m.value === parameterValue,
          ) as GroupedParameter;
          const newChartComponents = createParameterChartComponents(
            param,
            -1,
            position,
            {
              returnComponents: ["grid"],
            },
          );
          position += 1;
          prev.grid.push({
            id: grid.id,
            left: newChartComponents.grid?.left,
          });
          prev.xAxis.push({ id: xAxis.id });
          prev.yAxis.push({ id: yAxis.id });
          prev.series.push(...series);
          return prev;
        }
        return prev;
      },
      {
        grid: [],
        xAxis: [],
        yAxis: [],
        series: [],
      },
    );
    state.replace = true;
    state.option = newOptions;
  }
}
function handleScaleReset() {
  state.scale = calculateScale(
    props.maxDepth,
    props.minDepth,
    state.initialHeight,
  );
  state.currentScale = state.scale;
  ppi.value = 96;
  state.currentHeight = state.initialHeight;

  state.replace = false;
  state.option = {
    grid: flogChart.value?.getOption().grid.map((grid: GridComponentOption) => {
      return { id: grid.id, height: state.currentHeight };
    }),
    title: chartTitle.value,
  };
}
function handleScaleChange() {
  state.currentScale = state.scale;
  state.currentHeight = scaleChartHeight();

  state.replace = false;
  state.option = {
    grid: flogChart.value?.getOption().grid.map((grid: GridComponentOption) => {
      return { id: grid.id, height: state.currentHeight };
    }),
    title: chartTitle.value,
  };
}
function handleParameterChartWidthChange(newParameterChartWidth: string) {
  state.parameterChartWidth = Number.parseInt(newParameterChartWidth);

  state.totalWidth = calculateTotalWidth();
  state.replace = false;
  state.option = {
    grid: flogChart.value
      ?.getOption()
      .grid
      .map((grid: GridComponentOption, i: number) => {
        if (!(grid.id as string)?.startsWith("parameter"))
          return { id: grid.id };

        return {
          id: grid.id,
          width: state.parameterChartWidth,
          left: calcParameterChartLeft(i - 1),
        };
      }),
    title: chartTitle.value,
  };
}
function calcParameterChartLeft(position: number) {
  return (
    state.sampleChartWidth
    + state.sampleChartPaddingLeft
    + position * (state.parameterChartWidth + state.parameterChartPadding)
    + state.parameterModulePadding
  );
}
function createParameterChartComponents<
  T extends ChartComponents,
  K extends keyof T,
>(
  param: {
    id: any;
    value: number;
    name: any;
    count: any;
    methods: any[];
  },
  index: number,
  position: number,
  { returnComponents }: { returnComponents: K[] } = {
    returnComponents: ["grid", "xAxis", "yAxis", "series"] as K[],
  },
): Pick<T, K> {
  const result = Object.assign(
    {},
    ...returnComponents.map(key => ({ [key]: null })),
  );

  if (returnComponents.includes("grid" as K)) {
    result.grid = {
      id: `parameter-grid-${param.value}`,
      show: true,
      containLabel: false,
      left: calcParameterChartLeft(position),
      width: state.parameterChartWidth,
      top: plotTop,
      height: state.currentHeight,
      borderWidth: 0,
      tooltip: {
        trigger: "item",
        backgroundColor: colors.overlay,
      },
    };
  }
  if (returnComponents.includes("xAxis" as K)) {
    result.xAxis = {
      id: `parameter-x-axis-${param.value}`,
      show: true,
      position: "top",
      type: "value",
      name: param.name,
      nameLocation: "middle",
      nameTextStyle: {
        fontWeight: "bold",
      },
      nameGap: 30,
      gridIndex: index,
      axisPointer: {
        show: true,
      },
      axisLabel: {
        showMinLabel: true,
        showMaxLabel: true,
        hideOverlap: true,
      },
    };
  }
  if (returnComponents.includes("yAxis" as K)) {
    result.yAxis = {
      id: `parameter-y-axis-${param.value}`,
      type: "value",
      nameGap: 10,
      splitNumber: 7,
      minorTick: {
        show: true,
        splitNumber: 10,
      },
      axisLabel: {
        show: false,
      },
      gridIndex: index,
      splitLine: {
        show: !!props.depthGuides,
        lineStyle: { type: "dashed", opacity: 0.45 },
      },
      axisPointer: {
        show: true,
      },
      max: props.maxDepth,
      min: props.minDepth,
    };
  }
  if (returnComponents.includes("series" as K)) {
    result.series = param.methods.map((method): LineSeriesOption => {
      return {
        id: `parameter-series-${method}-${param.value}`,
        name: `(${$translate({
          et: methods.value[method]!.name,
          en: methods.value[method]!.name_en,
        })}) ${param.name}`,
        type: "line",
        smooth: false,
        xAxisIndex: index,
        yAxisIndex: index,
        lineStyle: {
          width: props.depthGuides ? 2 : 1,
        },
        tooltip: {
          formatter(params: any) {
            const data: [number, number, number, number, string] = params.data;
            return `
                <span class="portal-chart-dot" style="--chart-dot-color: ${
                  params.color
                }"></span>
                <span>
                  ${data[4]}<br />
                  ${params.seriesName}: <b>${data[0]}</b><br />
                  Depth: <b>${data[2]}</b>
                  ${data[3]
                    ? `<br />Depth interval: <b>${data[3]}</b>`
                    : ""}
                </span>
                `;
          },
        },
        data: props.analyses
          .filter(
            (result: any) =>
              result.parameter === param.name && method === result.method_id,
          )
          .map((t) => {
            const avgDepth = t.depth_interval
              ? (t.depth + t.depth_interval) / 2
              : t.depth;
            return [
              t.value,
              props.reverse
                ? -avgDepth
                : avgDepth,
              props.reverse
                ? -t.depth
                : t.depth,
              props.reverse
                ? -t.depth_interval
                : t.depth_interval,
              t.analysis_id,
            ];
          })
          .sort((a, b) => a[1] - b[1]),
        emphasis: {
          focus: "series",
        },
      };
    });
  }
  return result;
}
function createOption(): ECOption {
  const selectedParameterChartComponents = groupParameters(
    state.selectedParameters,
  ).reduce(
    (prev, parameter, i) => {
      const parameterComponents = createParameterChartComponents(
        parameter,
        i + 1,
        i,
      );
      prev.grid.push(parameterComponents.grid);
      prev.xAxis.push(parameterComponents.xAxis);
      prev.yAxis.push(parameterComponents.yAxis);
      prev.series.push(...parameterComponents.series);
      return prev;
    },
    {
      grid: [],
      xAxis: [],
      yAxis: [],
      series: [],
    } as {
      grid: GridComponentOption[];
      xAxis: XAXisComponentOption[];
      yAxis: YAXisComponentOption[];
      series: LineSeriesOption[];
    },
  );

  return {
    animation: false,
    title: chartTitle.value,
    tooltip: {
      trigger: "item",
    },
    legend: {
      bottom: "20",
      left: "center",
    },
    dataZoom: [
      {
        id: "dataZoom-y-inside",
        type: "inside",
        yAxisIndex: range(1 + state.selectedParameters.length),
        filterMode: "none",
        minValueSpan: 0.1,
      },
      {
        id: "dataZoom-y-slider",
        type: "slider",
        yAxisIndex: 0,
        realtime: false,
        minValueSpan: 0.1,
        width: 20,
        ...(props.depthGuides
          ? { top: plotTop, bottom: plotBottom }
          : {}),
        left: 10,
      },
    ],
    toolbox: {
      orient: "vertical",
      left: "left",
      feature: {
        dataZoom: {
          yAxisIndex: "none",
          xAxisIndex: "all",
          filterMode: "none",
        },
        saveAsImage: {
          excludeComponents: ["toolbox", "dataZoom"],
        },
      },
    },
    axisPointer: [
      {
        link: [
          { yAxisIndex: "all" },
        ],
        triggerTooltip: false,
        label: {
          fontSize: 10,
          backgroundColor: colors.primary,
        },
        lineStyle: {
          color: colors.primary,
          width: 1,
        },
      },
    ],
    grid: [
      {
        id: "samples-grid",
        left: state.sampleChartPaddingLeft,
        containLabel: false,
        top: plotTop,
        width: state.sampleChartWidth,
        height: state.currentHeight,
      },
      ...selectedParameterChartComponents.grid,
    ],
    xAxis: [
      {
        id: "samples-x-axis",
        type: "category",
        data: [
          t("flogChart.samples") as string,
        ],
        position: "top",
        axisLabel: {
          fontWeight: "bold",
          margin: 30,
        },
        nameGap: 30,
        gridIndex: 0,
        axisLine: {
          show: false,
        },
      },
      ...selectedParameterChartComponents.xAxis,
    ],
    yAxis: [
      {
        id: "samples-y-axis",
        show: true,
        type: "value",
        name: t("common.depth") as string,
        nameLocation: "middle",
        nameGap: 40,
        nameTextStyle: {
          fontWeight: "bold",
        },
        splitNumber: 7,
        axisTick: {
          show: true,

        },
        axisLabel: {
          showMinLabel: false,
          showMaxLabel: false,
        },
        minorTick: {
          show: true,
          splitNumber: 10,
        },
        axisLine: {
          show: true,
          lineStyle: {},
        },
        splitLine: {
          show: !!props.depthGuides,
          lineStyle: { type: "dashed", opacity: 0.45 },
        },
        axisPointer: {
          show: true,
        },
        gridIndex: 0,
        max: props.maxDepth,
        min: props.minDepth,
      },
      ...selectedParameterChartComponents.yAxis,
    ],
    series: [
      {
        id: "samples-series",
        type: "custom",
        name: t("flogChart.samples") as string,
        xAxisIndex: 0,
        yAxisIndex: 0,
        tooltip: {
          position: "bottom",
          formatter(params: any) {
            const data: [number, number, number, number, string] = params.data;

            return `
              <span class="portal-chart-dot" style="--chart-dot-color: ${
                params.color
              }"></span>
              <span>
                ${data[4]}<br />
                Depth: <b>${data[1]}</b><br />
                ${data[2]
                  ? `Depth interval: <b>${data[2]}</b>`
                  : ""}
              </span>
              `;
          },
        },
        labelLayout: {
          hideOverlap: false,
        },
        label: {
          show: true,
          position: "right",
          color: colors.heading,
          fontSize: 12,

        },
        renderItem(params, api) {
          const coordSys = params.coordSys as unknown as { x: number; y: number; width: number; height: number };
          const categoryIndex = api.value(0);
          const depthInterval = api.value(2)
            ? api.value(2)
            : (api.value(1) as number) - 0.1;
          const switchDepths = api.value(1) < depthInterval;
          const startDepth = switchDepths
            ? depthInterval
            : api.value(1);
          const endDepth = switchDepths
            ? api.value(1)
            : depthInterval;
          const start = api.coord([categoryIndex, startDepth]);
          const end = api.coord([categoryIndex, endDepth]);

          const categoryWidth = api.size
            ? (api.size([0, 1]) as number[])[0]
            : 0;
          const dynamicHeight = end[1]! - start[1]!;
          const height
            = api.value(2) || dynamicHeight < 10
              ? dynamicHeight
              : 10;
          const x = start[0]! - categoryWidth! * 0.5;
          const y = api.value(2)
            ? start[1]!
            : start[1]! - height / 2;
          const rectShape = clipRectByRect(
            {
              x,
              y,
              width: 10,
              height,
            },
            {

              x: coordSys.x,

              y: coordSys.y,

              width: coordSys.width,

              height: coordSys.height,
            },
          );
          return (
            rectShape
              ? {
                  type: "rect",
                  transition: [],
                  shape: rectShape,
                  style: {
                    ...api.style(),
                    fill: colors.heading,
                  },
                  emphasis: {
                    style: api.style(),
                  },
                }
              : undefined
          );
        },
        data: props.samples.map((item: any) => {
          return [
            0,
            props.reverse
              ? -item.depth
              : item.depth,
            props.reverse
              ? -item.depth_interval
              : item.depth_interval,
            item.id,
            item.sample_number || item.sample_id,
          ];
        }),
      },
      ...selectedParameterChartComponents.series,
    ],
  };
}

if (props.initialParameterCount !== undefined) {
  const selectedValues = new Set<number>();
  for (const parameter of props.parameters.flatMap(method => method.children)) {
    if (selectedValues.size >= props.initialParameterCount)
      break;
    if (!selectedValues.has(parameter.value)) {
      selectedValues.add(parameter.value);
      state.selectedParameters.push(parameter);
    }
  }
}
else {
  state.selectedParameters = props.parameters[0]?.children.slice(0, 3) ?? [];
}
state.totalWidth = calculateTotalWidth();
state.option = createOption();
watch(colors, () => state.option = createOption());
</script>

<template>
  <div class="portal-flog-chart">
    <div class="portal-chart-toolbar">
      <OptionsParameterTreeView
        :parameters="parameters"
        :initial-selection="state.selectedParameters"
        @input="handleParametersUpdate"
      /><UPopover :ui="{ content: 'portal-chart-settings' }">
        <UButton
          color="neutral"
          variant="ghost"
          icon="i-lucide-settings"
          :aria-label="$t('flogChart.settings')"
        /><template #content>
          <div class="portal-chart-settings-body">
            <h3>{{ $t('flogChart.settings') }}</h3><RendererSwitch :renderer="renderer" @update="handleRenderSwitch" /><USeparator /><UFormField :label="$t('flogChart.heightScale')">
              <div class="portal-chart-scale">
                <span>1:</span><UInput
                  v-model="state.scale"
                  type="number"
                  @change="handleScaleChange"
                /><UButton
                  color="neutral"
                  variant="ghost"
                  icon="i-lucide-rotate-ccw"
                  :aria-label="$t('common.resetSearch')"
                  @click="handleScaleReset"
                />
              </div>
            </UFormField><div class="portal-chart-scale">
              <UButton
                v-for="value in [96, 72]"
                :key="value"
                :variant="ppi === value ? 'solid' : 'outline'"
                @click="handlePpiChange(value)"
              >
                {{ value }} PPI
              </UButton>
            </div><UFormField :label="$t('flogChart.parameterChartWidth')">
              <UInput
                :model-value="state.parameterChartWidth"
                type="number"
                @update:model-value="handleParameterChartWidthChange(String($event))"
              />
            </UFormField>
          </div>
        </template>
      </UPopover>
    </div>
    <USeparator /><div ref="containerFlogChart" class="portal-chart-scroll">
      <ClientOnly>
        <ScientificChart
          ref="flogChart"
          class="portal-flog-canvas"
          :style="{
            '--chart-width': `${state.totalWidth}px`,
            '--chart-height': `${state.currentHeight + plotTop + plotBottom}px`,
            'width': `${state.totalWidth}px`,
            'height': `${state.currentHeight + plotTop + plotBottom}px`,
          }"
          v-bind="$attrs"
          autoresize
          :init-options="initOptions"
          :option="state.option"
          :update-options="updateOptions"
          @click="handleClick"
          @datazoom="handleDataZoom"
        /><template #fallback>
          <div class="portal-chart-loading" :style="{ '--chart-height': `${state.initialHeight + plotTop + plotBottom}px` }">
            <UIcon name="i-lucide-loader-circle" class="portal-loading-icon" />
          </div>
        </template>
      </ClientOnly>
    </div>
  </div>
</template>
