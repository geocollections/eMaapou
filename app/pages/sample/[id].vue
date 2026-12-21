<script setup lang="ts">
import type { Tab } from "~/composables/useTabs";
import { mdiSquareEditOutline } from "@mdi/js";

const route = useRoute();
const { $solrFetch, $apiFetch } = useNuxtApp();
const samplesStore = useSamples();
const { getQueryParams } = samplesStore;
const { solrFilters, solrQuery, solrSort } = storeToRefs(samplesStore);

const { hydrateTabs, filterHydratedTabs, getCurrentTabRouteProps } = useTabs();
const tabs = {
  general: {
    type: "static",
    routeName: "sample-id",
    title: "sample.general",
    props: {},
  } satisfies Tab,
  analysis: {
    type: "dynamic",
    routeName: "sample-id-analyses",
    title: "sample.analyses",
    count: async () => {
      return $solrFetch<SolrResponse>("/analysis", {
        query: {
          q: `sample_id:${route.params.id}`,
          rows: 0,
        },
      }).then(res => res.response.numFound);
    },
    props: {},
  } satisfies Tab,
  preparation: {
    type: "dynamic",
    routeName: "sample-id-preparations",
    title: "sample.preparations",
    count: async () => {
      return $solrFetch<SolrResponse>("/preparation", {
        query: {
          q: `sample_id:${route.params.id}`,
          rows: 0,
        },
      }).then(res => res.response.numFound);
    },
    props: {},
  } satisfies Tab,
  taxon: {
    type: "dynamic",
    routeName: "sample-id-taxa",
    title: "sample.taxa",
    count: async () => {
      return $apiFetch<GeoloogiaListResponse>(`/samples/${route.params.id}/sample-taxa/`, {
        query: {
          limit: 0,
        },
      }).then(res => res.count);
    },
    props: {},
  } satisfies Tab,
  attachments: {
    type: "dynamic",
    routeName: "sample-id-attachments",
    title: "sample.attachments",
    count: async () => {
      return $apiFetch<GeoloogiaListResponse>(`/samples/${route.params.id}/attachments/`, {
        query: {
          limit: 0,
        },
      }).then(res => res.count);
    },
    props: {},
  } satisfies Tab,
  reference: {
    type: "dynamic",
    routeName: "sample-id-references",
    title: "sample.sampleReferences",
    count: async () => {
      return $apiFetch<GeoloogiaListResponse>(`/samples/${route.params.id}/sample-references/`, {
        query: {
          limit: 0,
        },
      }).then(res => res.count);
    },
    props: {},
  } satisfies Tab,
  analysisResults: {
    type: "dynamic",
    routeName: "sample-id-analysis-results",
    title: "sample.analysisResults",
    count: async () => {
      return $solrFetch<SolrResponse>("/analysis_results", {
        query: {
          q: `sample_id:${route.params.id}`,
          rows: 0,
        },
      }).then(res => res.response.numFound);
    },
    props: {},
  } satisfies Tab,
  graphs: {
    type: "dynamic",
    routeName: "sample-id-graphs",
    title: "locality.graphs",
    count: async () => {
      return $apiFetch<GeoloogiaListResponse>(`/samples/${route.params.id}/sample-taxa/`, {
        query: {
          limit: 0,
        },
      }).then(res => res.count);
    },
    props: {},
  } satisfies Tab,
};

const localePath = useLocalePath();
const { t } = useI18n();

export interface Sample {
  id: number;
  number: Nullable<string>;
  number_additional: Nullable<string>;
  number_field: Nullable<string>;
  depth: Nullable<number>;
  depth_interval: Nullable<number>;
  igsn: Nullable<string>;
  remarks: Nullable<string>;
  parent: Nullable<{
    id: number;
    number: Nullable<string>;
  }>;
  specimen: Nullable<{
    id: number;
    number: Nullable<string>;
  }>;
  project: Nullable<{
    id: number;
    name: string;
    name_en: string;
  }>;
  owner: Nullable<{
    name: string;
  }>;
  classification_rock: Nullable<{
    id: number;
    name: string;
    name_en: string;
  }>;
  rock_text: Nullable<string>;
  rock_text_en: Nullable<string>;
  purpose: Nullable<{
    value: string;
    value_en: string;
  }>;
  stratigraphy_text: Nullable<string>;
  stratigraphy_bed: Nullable<string>;
  stratigraphy: Nullable<{
    id: number;
    name: string;
    name_en: string;
  }>;
  lithostratigraphy: Nullable<{
    id: number;
    name: string;
    name_en: string;
  }>;
  site: Nullable<{
    id: number;
    name: string;
    name_en: string;
    longitude: Nullable<number>;
    latitude: Nullable<number>;
  }>;
  sample_series: Nullable<{
    id: number;
    name: string;
  }>;
  locality_text: Nullable<string>;
  locality: Nullable<{
    id: number;
    name: string;
    name_en: string;
    longitude: Nullable<number>;
    latitude: Nullable<number>;
    elevation: Nullable<string>;
    country: Nullable<{
      name: string;
      name_en: string;
      iso_3166_1_alpha_2: string;
    }>;
  }>;
  database: Nullable<{
    id: number;
    name: string;
    name_en: string;
    url: string;
  }>;
  date_collected: Nullable<string>;
  date_collected_text: Nullable<string>;
  collector: Nullable<{
    name: string;
  }>;
  collector_text: Nullable<string>;
  is_palaeontology: boolean;
  mass: Nullable<number>;
  fossils: Nullable<string>;
  date_added: Nullable<string>;
  date_changed: Nullable<string>;
}

const { data } = await useAsyncData("sample", async () => {
  const sample = await $apiFetch<Sample>(`/samples/${route.params.id}/`, {
    query: {
      expand: "parent,specimen,project,owner,classification_rock,purpose,stratigraphy,lithostratigraphy,site,sample_series,locality,country,database,collector",
      fields: [
        "id",
        "number",
        "number_additional",
        "number_field",
        "depth",
        "depth_interval",
        "igsn",
        "remarks",
        "parent.id",
        "parent.number",
        "specimen.id",
        "specimen.number",
        "project.id",
        "project.name",
        "project.name_en",
        "owner.name",
        "classification_rock.id",
        "classification_rock.name",
        "classification_rock.name_en",
        "rock_text",
        "rock_text_en",
        "purpose.value",
        "purpose.value_en",
        "stratigraphy_text",
        "stratigraphy_bed",
        "stratigraphy.id",
        "stratigraphy.name",
        "stratigraphy.name_en",
        "lithostratigraphy.id",
        "lithostratigraphy.name",
        "lithostratigraphy.name_en",
        "site.id",
        "site.name",
        "site.name_en",
        "site.longitude",
        "site.latitude",
        "sample_series.id",
        "sample_series.name",
        "locality_text",
        "locality.id",
        "locality.name",
        "locality.name_en",
        "locality.longitude",
        "locality.latitude",
        "locality.elevation",
        "locality.country.name",
        "locality.country.name_en",
        "locality.country.iso_3166_1_alpha_2",
        "database.id",
        "database.name",
        "database.name_en",
        "database.url",
        "date_collected",
        "date_collected_text",
        "collector.name",
        "collector_text",
        "is_palaeontology",
        "mass",
        "fossils",
        "date_added",
        "date_changed",

      ].join(","),
    },
    onResponseError: (_error) => {
      showError({
        statusCode: 404,
        message: t("error.notFound"),
        fatal: true,
      });
    },
  });

  const hydratedTabs = await hydrateTabs(tabs, {
    props: {
      general: { sample },
      graphs: { sampleObject: sample },
    },
  });

  return {
    sample,
    tabs: filterHydratedTabs(hydratedTabs, [
      "general",
      "analysis",
      "preparation",
      "taxon",
      "attachments",
      "reference",
      "analysisResults",
      "graphs",
    ]),
  };
}, {
  default: () => ({
    sample: null,
    tabs: [] as HydratedTab[],
  }),
});

const resultsPerPage = 10;
const {
  data: samplesRes,
  page,
  handleSelect,
  showDrawer,
} = await useSearchResultsDrawer("/sample", {
  perPage: resultsPerPage,
  routeName: "sample-id",
  solrParams: {
    query: solrQuery,
    filter: solrFilters,
    sort: solrSort,
  },
});

const pageCount = computed(() => Math.ceil((samplesRes.value?.response.numFound ?? 0) / resultsPerPage));
const similarSamples = computed(() => samplesRes.value?.response.docs ?? []);

const activeTabProps = computed(() => {
  const tabs = data.value?.tabs ?? [];
  const props = getCurrentTabRouteProps(tabs);
  return props.sample
    ? {
        ...props,
        relatedTabs: tabs.filter(tab => tab.type === "dynamic"),
      }
    : props;
});

redirectInvalidTab({
  redirectRoute: localePath({
    name: "sample-id",
    params: { id: route.params.id },
  }),
  tabs: data.value?.tabs ?? [],
});

const title = computed(() =>
  `${data.value.sample?.number
  || data.value.sample?.number_additional
  || data.value.sample?.number_field
  || data.value.sample?.id
  }`.trim(),
);

function getDepthRange(sample: any) {
  const depth = sample?.depth;
  const depthInterval = sample?.depth_interval;
  if (depth != null && depthInterval != null)
    return `${depth} - ${depthInterval}`;

  return depth;
}

useHead({
  title: `${title.value} | ${t("sample.pageTitle")}`,
});
</script>

<template>
  <TemplateDetail :top-padding="0">
    <template #title>
      <div class="relative isolate overflow-hidden bg-portal-background">
        <div class="portal-content-width">
          <div class="relative pt-5 pb-8">
            <SampleIllustration class="pointer-events-none absolute right-0 bottom-0 h-20 w-auto opacity-30 sm:h-28" />
            <nav class="relative mb-5 flex flex-wrap items-center gap-2 text-[13px] text-portal-muted" :aria-label="$t('common.sample')">
              <ULink :to="localePath('/')" class="text-portal-link no-underline hover:underline">
                {{ $t("portal.common.home") }}
              </ULink>
              <span aria-hidden="true">/</span>
              <ULink :to="localePath({ path: '/sample', query: getQueryParams() })" class="text-portal-link no-underline hover:underline">
                {{ $t("common.sample") }}
              </ULink>
              <span aria-hidden="true">/</span>
              <span aria-current="page" class="text-portal-text">{{ title }}</span>
            </nav>
            <div class="relative flex flex-wrap items-end justify-between gap-6 border-l-[3px] border-portal-primary pl-5 sm:pl-7">
              <div class="min-w-0">
                <h1 class="m-0 text-[34px] leading-[1.1] font-semibold tracking-[-0.035em] text-portal-heading sm:text-[44px]">
                  <span class="align-baseline tracking-normal text-portal-link">{{ $t("common.sample") }}</span>&nbsp;<span>{{ title }}</span>
                </h1>
              </div>
              <UButton
                size="lg"
                color="neutral"
                variant="outline"
                :ui="{ base: 'border-portal-border bg-portal-background text-portal-link hover:bg-portal-mint' }"
                class="relative min-w-45 shrink-0 justify-center rounded-full px-6 py-3 text-center font-semibold transition-colors"
                @click="$openEdit('sample', route.params.id as string)"
              >
                <svg
                  viewBox="0 0 24 24"
                  class="absolute left-4 size-5"
                  aria-hidden="true"
                ><path :d="mdiSquareEditOutline" fill="currentColor" /></svg>
                <span class="block w-full text-center">{{ $t("common.linkToEdit") }}</span>
              </UButton>
            </div>
          </div>
        </div>
      </div>
    </template>
    <NuxtPage v-bind="activeTabProps" />
    <div v-if="showDrawer" class="portal-content-width">
      <details open class="group overflow-hidden rounded-portal-card border border-portal-border bg-portal-background shadow-sm">
        <summary class="header-focus flex cursor-pointer list-none items-center gap-4 bg-portal-mint/60 px-5 py-5 marker:hidden hover:bg-portal-mint sm:px-6">
          <span class="grid size-11 shrink-0 place-items-center rounded-portal-card bg-portal-background text-portal-primary">
            <UIcon
              name="i-lucide-list"
              class="size-5"
              aria-hidden="true"
            />
          </span>
          <span class="min-w-0 flex-1">
            <span class="block text-lg font-semibold text-portal-heading">{{ $t("sample.otherSearchSamples") }}</span>
            <span class="mt-1 block text-sm text-portal-muted">{{ $t("sample.otherSearchDescription") }}</span>
          </span>
          <UIcon
            name="i-lucide-chevron-down"
            class="shrink-0 text-portal-muted group-open:rotate-180"
            aria-hidden="true"
          />
        </summary>
        <div class="space-y-4 border-t border-portal-border p-5 sm:p-6">
          <nav :aria-label="$t('sample.otherSearchSamples')" class="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            <ULink
              v-for="(sample, index) in similarSamples"
              :key="sample.id"
              :to="localePath({ name: 'sample-id', params: { id: sample.id } })"
              class="header-focus flex items-center justify-between gap-3 rounded-portal-control border border-portal-border px-4 py-3 hover:border-portal-primary"
              active-class="bg-portal-selected"
              @click="handleSelect({ index, id: sample.id })"
            >
              <span class="min-w-0">
                <span class="block break-words font-semibold">{{ sample.number || sample.id }}</span>
                <span v-if="sample.depth != null" class="block text-xs text-portal-muted">{{ $t("sample.depth") }} · {{ getDepthRange(sample) }}</span>
              </span>
              <UIcon
                :name="String(sample.id) === route.params.id ? 'i-lucide-check' : 'i-lucide-arrow-right'"
                class="shrink-0"
                aria-hidden="true"
              />
            </ULink>
          </nav>
          <div class="flex flex-wrap items-center justify-between gap-3">
            <UButton
              :to="localePath({ path: '/sample', query: getQueryParams() })"
              icon="i-lucide-arrow-left"
              variant="ghost"
            >
              {{ $t("sample.backToSearch") }}
            </UButton>
            <div v-if="pageCount > 1" class="flex items-center gap-2">
              <UButton
                icon="i-lucide-chevron-left"
                variant="ghost"
                :aria-label="$t('portal.common.previousPage')"
                :disabled="page <= 1"
                @click="page--"
              />
              <span class="text-sm tabular-nums text-portal-muted">{{ page }} / {{ pageCount }}</span>
              <UButton
                icon="i-lucide-chevron-right"
                variant="ghost"
                :aria-label="$t('portal.common.nextPage')"
                :disabled="page >= pageCount"
                @click="page++"
              />
            </div>
          </div>
        </div>
      </details>
    </div>
  </TemplateDetail>
</template>
