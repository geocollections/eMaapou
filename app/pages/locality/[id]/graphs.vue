<script setup lang="ts">
import type { Locality } from "../[id].vue";
import wellio from "wellio";

const props = withDefaults(defineProps<{
  localityObject: Locality;
  attachment?: string;
  embedded?: boolean;
}>(), {
  attachment: "",
});

const { $translate, $solrFetch } = useNuxtApp();

const route = useRoute();

const { data, status, refresh } = await useLazyAsyncData(() => `locality-graphs-${props.localityObject.id}`, async () => {
  async function loadLas() {
    if (!props.attachment?.toLowerCase().endsWith(".las"))
      return null;
    const rawLasFileContent = await $fetch<string>(
      `https://files.geocollections.info/${props.attachment}`,
      { responseType: "text" },
    );
    const las = wellio.las2json(rawLasFileContent);
    return las?.CURVES && las["CURVE INFORMATION BLOCK"]
      ? las
      : null;
  }

  const analysisResultsPromise = $solrFetch<SolrResponse & { stats: any; facet_counts: any }>("/analysis_results", {
    query: {
      "q": "*",
      "fq": `locality_id:${route.params.id} AND (depth:[* TO *] OR depth_interval:[* TO *]) AND parameter_id:[* TO *] AND method_id:[* TO *] AND value:[* TO *]`,
      "start": 0,
      "rows": 50000,
      "fl": "id,analysis_id,depth,depth_interval,parameter,method_id,value",
      "sort": "depth asc",
      "stats": "on",
      "stats.field": ["depth", "depth_interval"],
      "facet": "on",
      "facet.pivot": [
        "method_id,analysis_method,analysis_method_en",
        "method_id,parameter_id,parameter",
      ],
    },
  });
  const samplesPromise = $solrFetch<SolrResponse & { stats: any }>("/sample_data", {
    query: {
      "q": "*",
      "fq": `locality_id:${route.params.id} AND (depth:[* TO *] OR depth_interval:[* TO *])`,
      "start": 0,
      "rows": 50000,
      "fl": "id,sample_id,sample_number,depth,depth_interval,",
      "sort": "depth asc",
      "stats": "on",
      "stats.field": ["depth", "depth_interval"],
    },
  });
  const [analyses, samples, las] = await Promise.allSettled([
    analysisResultsPromise,
    samplesPromise,
    loadLas(),
  ]);
  const analysisResponse = analyses.status === "fulfilled"
    ? analyses.value
    : null;
  const sampleResponse = samples.status === "fulfilled"
    ? samples.value
    : null;
  const lasContent = las.status === "fulfilled"
    ? las.value
    : null;
  const parameters = flogParameters(analysisResponse?.facet_counts?.facet_pivot ?? {});
  const sampleResults = sampleResponse?.response.docs ?? [];
  if (!lasContent && !parameters.length && !sampleResults.length) {
    for (const result of [analyses, samples, las]) {
      if (result.status === "rejected")
        throw result.reason;
    }
  }
  const ranges = [analysisResponse, sampleResponse].flatMap(response =>
    [response?.stats?.stats_fields?.depth, response?.stats?.stats_fields?.depth_interval]
      .filter(range => Number.isFinite(range?.min) && Number.isFinite(range?.max)),
  );
  const [maxDepth, minDepth, reversed] = ranges.length
    ? chartRange(ranges.map(range => range.max), ranges.map(range => range.min))
    : [0, 0, false] as const;

  return {
    analysisResults: analysisResponse?.response.docs ?? [],
    sampleResults,
    minDepth,
    maxDepth,
    parameters,
    reversed,
    lasContent,
  };
}, {
  default: () => ({
    analysisResults: [],
    sampleResults: [],
    minDepth: 0,
    maxDepth: 0,
    parameters: [],
    reversed: false,
    lasContent: null,
  }),
});

const chartTitle = computed(() => {
  return $translate({
    et: props.localityObject?.name,
    en: props.localityObject?.name_en,
  });
});
const hasFlogData = computed(() =>
  data.value.parameters.length > 0 || data.value.sampleResults.length > 0,
);
const hasLasChart = computed(() => !!props.attachment && !!data.value.lasContent);
</script>

<template>
  <section v-if="!embedded || hasFlogData || hasLasChart || status === 'error'">
    <slot />
    <div class="min-w-0 space-y-4" :class="{ 'p-3 sm:p-5': embedded }">
      <p
        v-if="status === 'pending'"
        role="status"
        class="p-4 text-sm text-portal-muted"
      >
        {{ $t('common.loading') }}
      </p>
      <div
        v-else-if="status === 'error'"
        role="alert"
        class="p-4 text-sm"
      >
        {{ $t('portal.specimenSearch.failed') }}
        <UButton variant="link" @click="refresh()">
          {{ $t('portal.common.retry') }}
        </UButton>
      </div>
      <ChartFlog
        v-if="hasFlogData"
        :initial-parameter-count="5"
        depth-guides
        :analyses="data.analysisResults"
        :samples="data.sampleResults"
        :min-depth="data.minDepth"
        :max-depth="data.maxDepth"
        :parameters="data.parameters"
        :title="
          $translate({
            et: localityObject.name,
            en: localityObject.name_en,
          })
        "
        :reverse="data.reversed"
      />
      <ChartLas
        v-if="attachment && data.lasContent"
        class="pa-2"
        :class="{
          'pt-4': hasFlogData,
        }"
        :chart-title="chartTitle"
        :file-data="data.lasContent"
      />
      <p
        v-if="!embedded && status === 'success' && !hasFlogData && !hasLasChart"
        role="status"
        class="p-4 text-sm text-portal-muted"
      >
        {{ $t("table.noData") }}
      </p>
    </div>
  </section>
</template>
