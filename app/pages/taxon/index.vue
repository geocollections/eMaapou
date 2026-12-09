<script setup lang="ts">
import { FIELDS_SOLR_TAXON } from "~/constants";

definePageMeta({ layout: false });

const route = useRoute();
const router = useRouter();
const { locale, t } = useI18n();
const localePath = useLocalePath();
const taxaStore = useTaxa();
const { resetFilters, resetDataTable } = taxaStore;
const {
  handleHeadersReset,
  handleHeadersChange,
  setStateFromQueryParams,
  getQueryParams,
} = taxaStore;
const { solrSort, solrQuery, solrFilters, options, headers } = storeToRefs(taxaStore);

setStateFromQueryParams(route);

const {
  data,
  status,
  error,
  refresh: refreshTaxa,
} = await useSolrFetch<{
  response: { numFound: number; docs: any[] };
}>("/taxon", {
  query: computed(() => ({
    json: {
      query: solrQuery.value,
      limit: options.value.itemsPerPage,
      offset: getOffset(options.value.page, options.value.itemsPerPage),
      filter: solrFilters.value,
      sort: solrSort.value,
      fields: FIELDS_SOLR_TAXON,
    },
  })),
  watch: false,
});

watch(() => route.fullPath, async (toPath, fromPath) => {
  if (toPath === fromPath)
    return;

  setStateFromQueryParams(route);
  await refreshTaxa();
}, { deep: true });

function setQueryParamsFromState() {
  router.push({
    query: getQueryParams(),
  });
}

function handleUpdate() {
  options.value.page = 1;
  setQueryParamsFromState();
}

function handleReset() {
  resetFilters();
  resetDataTable();
  setQueryParamsFromState();
}

function handleDataTableUpdate({ options: newOptions }: { options: DataTableOptions }) {
  options.value = newOptions;
  setQueryParamsFromState();
}

const { hydrate: hydrateTaxon } = useTaxonHierarchyFilter("/taxon", {
  filterExclude: "taxon",
  solrParams: { query: solrQuery, filter: solrFilters },
});
const { hydrate: hydrateFossilGroup } = useAutocomplete("/taxon", {
  idField: "fossil_group_id_s",
  nameField: "fossil_group",
  filterExclude: "fossilGroup",
  solrParams: { query: solrQuery, filter: solrFilters },
});
const filterLabels = computed(() => ({
  species: t("portal.taxonSearch.species"),
  author: t("portal.taxonSearch.author"),
  taxon: t("filters.taxonHierarchy"),
  fossilGroup: t("filters.fossilGroup"),
}));
const filterHydrators = {
  taxon: hydrateTaxon,
  fossilGroup: hydrateFossilGroup,
};
const resolvedFilterNames = ref<Record<string, Record<string, string>>>({});

function filterValues(key: string) {
  const raw = route.query[key];
  const values = Array.isArray(raw)
    ? raw
    : [raw];
  return [
    ...new Set(values.flatMap(value => String(value ?? "").split(",")).filter(Boolean)),
  ];
}

watch([
  () => JSON.stringify(Object.keys(filterLabels.value).map(key => route.query[key])),
  locale,
], async (_value, _oldValue, onCleanup) => {
  let cancelled = false;
  onCleanup(() => {
    cancelled = true;
  });

  const names: Record<string, Record<string, string>> = {};
  await Promise.all(Object.entries(filterHydrators).map(async ([key, hydrate]) => {
    const values = filterValues(key);
    if (!values.length)
      return;

    try {
      const items = await hydrate(values);
      names[key] = Object.fromEntries(items.map((item: { id: string | number; value?: string; name: string | { et: string; en: string } }) => [
        String(item.value ?? item.id),
        typeof item.name === "string"
          ? item.name
          : locale.value === "et"
            ? item.name.et
            : item.name.en,
      ]));
    }
    catch (error) {
      console.error(`Could not resolve selected ${key} taxon-search filters.`, error);
    }
  }));

  if (!cancelled)
    resolvedFilterNames.value = names;
}, { immediate: true });

const activeFilters = computed(() => Object.entries(route.query)
  .filter(([key, value]) => (key === "q" || key in filterLabels.value) && value != null && value !== "")
  .flatMap(([key, value]) => {
    const values = key === "q"
      ? [
          String(value),
        ]
      : filterValues(key);

    return values.map(rawValue => ({
      key,
      rawValue,
      label: key === "q"
        ? (t("portal.common.search"))
        : filterLabels.value[key as keyof typeof filterLabels.value],
      value: key === "q" || key === "species" || key === "author"
        ? rawValue
        : resolvedFilterNames.value[key]?.[rawValue] || rawValue,
    }));
  }));

function removeFilter(key: string, value: string) {
  const query: Record<string, any> = { ...route.query, page: "1" };
  if (key === "q") {
    delete query.q;
  }
  else {
    const remaining = filterValues(key).filter(item => item !== value);
    if (remaining.length)
      query[key] = remaining.join(",");
    else
      delete query[key];
  }
  router.push({ query });
}

const text = computed(() => ({
  home: t("portal.common.home"),
  intro: t("portal.taxonSearch.intro"),
  filters: t("portal.common.filters"),
  active: t("portal.common.activeFilters"),
  clear: t("portal.common.clearAll"),
  remove: t("portal.common.removeFilter"),
  results: t("portal.common.searchResults"),
  failed: t("portal.taxonSearch.failed"),
  retry: t("portal.common.retry"),
  empty: t("portal.common.noResults"),
  hintTitle: t("portal.taxonSearch.hintTitle"),
  hintDescription: t("portal.taxonSearch.hintDescription"),
}));

const filtersOpen = ref(true);
const filterPanel = ref<HTMLElement>();
const filterPanelHeight = ref<number>();
useResizeObserver(filterPanel, () => {
  const panel = filterPanel.value;
  if (!panel || !panel.offsetHeight)
    return;

  filterPanelHeight.value = Math.round(panel.getBoundingClientRect().height);
});
const compactScreen = useMediaQuery("(max-width: 700px)");
watch(compactScreen, (compact) => {
  filtersOpen.value = !compact;
}, { immediate: true });

const { exportData } = useExportSolr("/taxon", {
  totalRows: computed(() => data.value?.response.numFound ?? 0),
  query: computed(() => ({
    query: solrQuery.value,
    filter: solrFilters.value,
    sort: solrSort.value,
    limit: options.value.itemsPerPage,
    offset: getOffset(options.value.page, options.value.itemsPerPage),
    fields: EXPORT_SOLR_TAXON,
  })),
});

useHead({
  title: t("taxon.pageTitle"),
});
</script>

<template>
  <div class="min-h-dvh bg-portal-background font-sans text-portal-text">
    <AppBar />
    <main
      class="portal-content-width pt-6 pb-8"
      style="--color-text: #1F2937; --color-text-muted: #475569"
    >
      <nav class="mb-4 flex flex-wrap items-center gap-3 text-[13px] text-portal-muted" :aria-label="t('portal.common.breadcrumb')">
        <NuxtLink :to="localePath('/')" class="text-portal-link underline-offset-2 hover:underline">
          {{ text.home }}
        </NuxtLink>
        <span aria-hidden="true">›</span>
        <span>{{ $t('taxon.pageTitle') }}</span>
      </nav>

      <section
        class="relative isolate mb-6 grid items-center gap-6 overflow-hidden rounded-portal-card border border-portal-border bg-portal-mint p-3 sm:p-5 md:grid-cols-[minmax(0,1fr)_320px] md:p-6 lg:grid-cols-[minmax(0,1fr)_520px]"
        aria-labelledby="taxa-title"
      >
        <div class="relative">
          <h1 id="taxa-title" class="m-0 text-[44px] leading-none font-black tracking-[-.06em] text-portal-heading sm:text-[52px] md:text-[60px] lg:text-[68px]">
            {{ $t('taxon.pageTitle') }}
          </h1>
          <p class="mt-4 mb-0 max-w-[80ch] text-[15px] leading-relaxed text-portal-text">
            {{ text.intro }}
          </p>
        </div>
        <svg
          viewBox="0 0 420 150"
          class="mx-auto h-24 w-full md:h-36"
          aria-hidden="true"
          focusable="false"
        >
          <circle
            cx="305"
            cy="36"
            r="18"
            class="fill-locality-sun/80"
          />
          <path d="M32 94Q77 68 119 77T211 65Q256 47 290 65T385 82Q342 99 278 101Z" class="fill-locality-hillside" />
          <path d="M36 109Q91 86 165 94T286 85Q348 79 383 99Q350 107 318 110T252 126Q145 140 65 119Z" class="fill-locality-water" />
          <path d="m93 100 31-23 51-8 43 14 29-3 40 14-16 20-71 12-73-6Z" class="fill-locality-limestone" />
          <path d="m93 100 39 10 69 5 69-13 17-8-16 20-71 12-73-6Z" class="fill-locality-limestone-shadow" />
          <g fill="none" stroke-linecap="round">
            <path d="m111 109 26 6 62 6 51-9m-89 2-3 4m63-3-3 4" class="stroke-locality-strata" />
            <path d="m283 117 21-2m9-7 14-2m-217 17 18 2" class="stroke-locality-ripple" />
          </g>
          <g stroke-linecap="round" stroke-linejoin="round">
            <path d="M191 103C166 116 135 103 131 78c-4-24 13-45 37-48 24-4 48 13 52 37 2 15-2 28-12 37l-17-1Z" class="fill-locality-pebble-light stroke-locality-bark" />
            <path d="M208 104q8-11 10-25l-11-3q-2 16-16 27Z" class="fill-locality-rock-shadow" />
            <path
              d="M191 103c17-11 22-32 11-47-10-14-32-17-45-5-13 11-13 30-2 40 11 10 29 8 36-4 6-10 2-22-7-26-8-4-19 0-21 8-2 7 3 14 10 14 6 0 9-5 7-9-1-3-5-4-7-2"
              class="fill-none stroke-locality-bark"
              stroke-width="1.8"
            />
            <path d="M138 90q4-2 12-3m-17-9q7 1 14 4m-13-15q9 2 14 8m-9-19q8 4 12 12m-5-21q9 6 11 14m-1-21q8 7 8 14m3-18q7 7 6 13m6-14q5 7 3 13m9-10q3 7 0 12m11-7q1 7-2 12m11-4q0 7-5 11m9-1q-2 6-7 9" class="fill-none stroke-locality-strata" />
            <g fill="none" stroke-width=".9">
              <path d="M143 95q6-1 10-4m-4 10q5-2 8-7m0 11q5-3 7-8m3 10q4-4 4-9m5 8q3-4 2-9m7 6q1-5-1-8m7 4q0-5-3-8m7 2q-1-4-4-6m6-1-4-3m5-4-4-1" class="stroke-locality-strata" />
              <path d="M137 64q5-18 25-26m8-3 8-1m-21 27q4-10 15-12m-5 25q0-5 4-8" class="stroke-locality-reflection" />
              <path d="m210 97 4-5m-6 2 6-9m-5 5 5-10" class="stroke-locality-hatching/60" />
            </g>
            <g stroke-linecap="round" stroke-linejoin="round">
              <path d="M163 32C184 25 207 37 216 55c7 14 6 29-1 42l-12-7c7-15 4-28-4-37-8-10-21-14-33-10l-2-4 2-3Z" class="fill-locality-marker stroke-locality-bark" />
              <path d="M167 33q8-2 16 0 2 5-2 9-6-2-13-1Zm19 1q8 2 14 7 0 5-7 7-4-3-10-5 5-4 3-9Zm16 9q7 5 11 13-2 5-11 5-2-6-7-11 7-2 7-7Z" class="fill-locality-water" />
              <path d="M214 59q4 8 4 17-5 4-13 0 0-7-2-12 8 0 11-5Zm4 20q0 8-4 15l-9-5 1-10q6 3 12 0Z" class="fill-locality-hillside" />
              <path
                d="M168 32q14-3 27 4m7 5q8 6 12 15m4 10 1 5"
                class="fill-none stroke-locality-reflection"
                stroke-width="1.3"
              />
            </g>
            <path d="M243 100q-16-2-22-14-3-7 3-10 2-6 9-5 4-6 11-3 7-3 12 2 7 0 8 7 3 12-21 23Z" class="fill-locality-limestone-shadow stroke-locality-bark" />
            <path d="m224 80 19 18-11-24m11 24-1-27m1 27 9-26m-9 26 16-20" class="fill-none stroke-locality-strata" />
            <path
              d="M224 83q18 14 36-4m-32 10q15 9 29-3m-24 7q10 5 20-2"
              class="fill-none stroke-locality-bark/60"
              stroke-width=".85"
            />
            <path d="m225 77 3 4m7-8 2 7m9-10-1 8m12-5-3 7" class="fill-none stroke-locality-reflection" />
            <path d="m107 104 18 5 10 1m75 7 28-5 12-4m-89 12 19 2" class="fill-none stroke-locality-pebble-light" />
            <path
              d="m134 111 4 3-2 2 3 4m100-11-3 4 2 2-4 4"
              class="fill-none stroke-locality-hatching/60"
              stroke-width=".85"
            />
            <path d="m271 115 6-5 8-1 5 4-10 4Zm-17 7 4-3 7 1-3 3Z" class="fill-locality-pebble" />
            <path d="m271 115 6-5 8-1-5 5Zm-17 7 4-3 4 1-4 2Z" class="fill-locality-pebble-light" />
          </g>
        </svg>
      </section>

      <div
        class="grid items-start gap-6"
        :class="filtersOpen ? 'portal-filter-grid' : 'portal-results-grid'"
      >
        <aside
          v-show="filtersOpen"
          id="taxon-filters"
          ref="filterPanel"
          class="min-w-0 rounded-portal-card border border-portal-border bg-portal-background px-3 pt-4"
          :aria-label="text.filters"
        >
          <div class="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-portal-border px-1 pb-3">
            <h2 class="m-0 text-lg font-semibold text-portal-heading">
              {{ text.filters }}
            </h2>
            <UButton
              type="button"
              color="neutral"
              variant="ghost"
              class="text-[13px] text-portal-link"
              aria-controls="taxon-filters"
              :aria-expanded="filtersOpen"
              @click="filtersOpen = false"
            >
              {{ $t('common.hideFilters') }}
            </UButton>
          </div>
          <SearchFormTaxon
            @submit="handleUpdate"
            @update="handleUpdate"
            @reset="handleReset"
          />
        </aside>

        <section
          class="min-w-0 portal-search-results-matched-height"
          :style="filtersOpen && filterPanelHeight ? { '--portal-search-results-height': `${filterPanelHeight}px` } : undefined"
          :aria-label="text.results"
        >
          <UButton
            v-if="!filtersOpen"
            type="button"
            color="neutral"
            variant="ghost"
            class="mb-4 inline-flex min-h-11 items-center justify-center gap-2 rounded-portal-control border border-portal-border bg-portal-background px-3 py-2 text-sm font-medium text-portal-heading hover:bg-portal-subtle"
            aria-controls="taxon-filters"
            :aria-expanded="filtersOpen"
            @click="filtersOpen = true"
          >
            {{ $t('common.showFilters') }}
          </UButton>

          <div class="mb-2 flex flex-wrap items-center gap-3">
            <h2 class="mr-auto m-0 text-xl font-semibold tracking-tight text-portal-heading">
              {{ text.results }}
              <span v-if="status === 'success'" class="tabular-nums">
                ({{ (data?.response.numFound ?? 0).toLocaleString(locale) }})
              </span>
            </h2>
            <PortalTableTools
              :headers="headers"
              :show-columns="true"
              :sort-by="options.sortBy"
              :export-func="exportData"
              :export-types="['csv', 'xlsx']"
              @change="handleHeadersChange($event.value)"
              @reset="handleHeadersReset(options)"
            />
          </div>

          <div
            v-if="activeFilters.length"
            class="mb-4 flex flex-wrap items-center gap-2 text-[13px]"
            role="group"
            :aria-label="text.active"
          >
            <span class="mr-1 text-portal-muted">{{ text.active }}:</span>
            <UButton
              v-for="filter in activeFilters"
              :key="`${filter.key}:${filter.rawValue}`"
              type="button"
              color="neutral"
              variant="ghost"
              class="portal-filter-chip"
              :aria-label="`${text.remove}: ${filter.label} ${filter.value}`"
              @click="removeFilter(filter.key, filter.rawValue)"
            >
              <span>{{ filter.label }}: {{ filter.value }}</span>
              <UIcon name="i-lucide-x" class="portal-filter-chip-close" />
            </UButton>
            <UButton
              type="button"
              color="neutral"
              variant="ghost"
              class="text-portal-link underline"
              @click="handleReset"
            >
              {{ text.clear }}
            </UButton>
          </div>

          <div
            v-if="error"
            role="alert"
            class="mb-4 rounded-portal-control border border-portal-border bg-portal-subtle p-4 text-sm text-portal-text"
          >
            {{ text.failed }}
            <UButton
              type="button"
              color="neutral"
              variant="ghost"
              class="ml-1 text-portal-link underline"
              @click="refreshTaxa()"
            >
              {{ text.retry }}
            </UButton>
          </div>
          <p
            v-else-if="status === 'success' && !data?.response.numFound"
            role="status"
            class="mb-4 rounded-portal-control border border-portal-border bg-portal-subtle p-4 text-sm text-portal-muted"
          >
            {{ text.empty }}
          </p>

          <div class="min-h-0 flex-1 portal-search-table-fill">
            <DataTableTaxon
              v-if="!error"
              modern
              mobile-cards
              :show-search="false"
              :show-tools="false"
              :items="data?.response.docs ?? []"
              :count="data?.response.numFound ?? 0"
              :headers="headers"
              :options="options"
              :is-loading="status === 'pending'"
              :export-func="exportData"
              @update="handleDataTableUpdate"
              @change:headers="handleHeadersChange"
              @reset:headers="handleHeadersReset(options)"
            />
          </div>
        </section>
      </div>
    </main>
    <AppFooter />
  </div>
</template>
