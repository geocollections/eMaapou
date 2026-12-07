<script setup lang="ts">
import type { LocationQueryRaw } from "vue-router";
import type { MapLocation } from "~/types/map";

definePageMeta({ layout: false });

const { $translate } = useNuxtApp();

const localitiesStore = useLocalities();
const { resetFilters, resetDataTable } = localitiesStore;
const {
  handleHeadersReset,
  handleHeadersChange,
  setStateFromQueryParams,
  getQueryParams,
} = localitiesStore;
const { solrSort, solrQuery, solrFilters, options, headers, resultsCount }
  = storeToRefs(localitiesStore);
const { filters } = storeToRefs(localitiesStore);

const { setSearchPosition } = useSearchPosition();
const route = useRoute();
setStateFromQueryParams(route);

const { t, locale } = useI18n();
const localePath = useLocalePath();
const filtersOpen = ref(true);
const mapOpen = ref(true);
const filterPanel = ref<HTMLElement>();
const defaultFilterHeight = ref<number>();
useResizeObserver(filterPanel, () => {
  const panel = filterPanel.value;
  if (!panel || !panel.offsetHeight)
    return;
  defaultFilterHeight.value = panel.getBoundingClientRect().height;
});
const compactScreen = useMediaQuery("(max-width: 700px)");
watch(compactScreen, (compact) => {
  filtersOpen.value = !compact;
}, { immediate: true });
const copyStatus = ref("");
const text = computed(() => ({
  home: t("portal.common.home"),
  intro: t("portal.localitySearch.intro"),
  filters: t("portal.common.filters"),
  active: t("portal.common.activeFilters"),
  clear: t("portal.common.clearAll"),
  remove: t("portal.common.removeFilter"),
  results: t("portal.common.searchResults"),
  copy: t("portal.specimenSearch.copy"),
  copied: t("portal.specimenSearch.copied"),
  copyError: t("portal.specimenSearch.copyError"),
  failed: t("portal.specimenSearch.failed"),
  retry: t("portal.common.retry"),
  empty: t("portal.common.noResults"),
  map: t("portal.specimenSearch.map"),
  hideMap: t("portal.specimenSearch.hideMap"),
  showMap: t("portal.specimenSearch.showMap"),
  mapNote: t("portal.specimenSearch.mapNote"),
}));

interface LocalityCoordinateBucket {
  val: number;
  count: number;
  localities?: { buckets?: { val: string; count: number }[] };
  names?: { buckets?: { val: string }[] };
  namesEn?: { buckets?: { val: string }[] };
}

const { data: mapData, status: mapStatus, refresh: refreshMap } = await useSolrFetch<{
  facets?: { locations?: { buckets?: { val: number; longitudes?: { buckets?: LocalityCoordinateBucket[] } }[] } };
}>("/locality", {
  query: computed(() => ({
    json: {
      query: solrQuery.value,
      filter: [
        ...solrFilters.value,
        "latitude:[-90 TO 90]",
        "longitude:[-180 TO 180]",
      ],
      limit: 0,
      facet: {
        locations: {
          type: "terms",
          field: "latitude",
          limit: 1000,
          sort: "count desc",
          facet: {
            longitudes: {
              type: "terms",
              field: "longitude",
              limit: 1000,
              sort: "count desc",
              facet: {
                localities: { type: "terms", field: "id", limit: 1 },
                names: { type: "terms", field: "locality", limit: 1 },
                namesEn: { type: "terms", field: "locality_en", limit: 1 },
              },
            },
          },
        },
      },
    },
  })),
  watch: false,
});

const mapLocations = computed<MapLocation[]>(() => {
  if (mapStatus.value !== "success")
    return [];
  const locations: MapLocation[] = [];
  for (const latitude of mapData.value?.facets?.locations?.buckets ?? []) {
    for (const longitude of latitude.longitudes?.buckets ?? []) {
      const locality = longitude.localities?.buckets?.[0];
      locations.push({
        latitude: latitude.val,
        longitude: longitude.val,
        count: longitude.count,
        localityId: locality?.count === longitude.count
          ? locality.val
          : undefined,
        name: longitude.names?.buckets?.[0]?.val,
        nameEn: longitude.namesEn?.buckets?.[0]?.val,
      });
      if (locations.length === 1000)
        return locations;
    }
  }
  return locations;
});

function applyMapGeometry(geometry: any | null) {
  filters.value.geometry.value = geometry;
  handleUpdate();
}

const {
  data,
  status,
  error,
  refresh: refreshLocalities,
} = await useSolrFetch<{
  response: { numFound: number; docs: any[] };
}>("/locality", {
  query: computed(() => ({
    json: {
      query: solrQuery.value,
      limit: options.value.itemsPerPage,
      offset: getOffset(options.value.page, options.value.itemsPerPage),
      filter: solrFilters.value,
      sort:
        solrSort.value
        ?? $translate({ et: "locality asc", en: "locality_en asc" }),
      fields: FIELDS_SOLR_LOCALITY,
    },
  })),
  watch: false,
});

watch(() => route.fullPath, async (toPath, fromPath) => {
  if (toPath === fromPath)
    return;

  setStateFromQueryParams(route);
  await Promise.all([
    refreshLocalities(),
    refreshMap(),
  ]);
  resultsCount.value = data.value?.response.numFound ?? 0;
}, { deep: true });

const router = useRouter();
function setQueryParamsFromState() {
  router.push({
    query: getQueryParams() as LocationQueryRaw,
  });
}

async function handleUpdate() {
  options.value.page = 1;
  setQueryParamsFromState();
}

async function handleReset() {
  resetFilters();
  resetDataTable();
  setQueryParamsFromState();
}

async function handleDataTableUpdate({
  options: newOptions,
}: {
  options: DataTableOptions;
}) {
  options.value = newOptions;

  setQueryParamsFromState();
}

const filterLabels: Record<string, string> = {
  name: "localityName",
  country: "country",
  hasImage: "imagePresence",
  stratigraphyAge: "stratigraphyAge",
  reference: "reference",
  geometry: "map",
};
const selectionOptions = {
  query: solrQuery,
  filter: solrFilters,
};
const countryHydrator = useAutocomplete("/locality", {
  solrParams: selectionOptions,
  idField: "country_id_s",
  nameField: { et: "country", en: "country_en" },
}).hydrate;
const referenceHydrator = useAutocompleteReference("/locality", {
  field: "locality_references_kws",
  solrParams: selectionOptions,
}).hydrate;
const resolvedFilterNames = ref<Record<string, Record<string, string>>>({});

function filterValues(key: string) {
  const raw = route.query[key];
  const values = Array.isArray(raw)
    ? raw
    : [raw];
  const separator = key === "reference"
    ? ";"
    : ",";
  return [
    ...new Set(values.flatMap(value => String(value ?? "").split(separator)).filter(Boolean)),
  ];
}

watch([
  () => JSON.stringify(Object.keys(filterLabels).map(key => route.query[key])),
  locale,
], async (_value, _oldValue, onCleanup) => {
  let cancelled = false;
  onCleanup(() => {
    cancelled = true;
  });
  const names: Record<string, Record<string, string>> = {};
  await Promise.allSettled([
    (async () => {
      const values = filterValues("country");
      if (!values.length)
        return;
      const items = await countryHydrator(values);
      names.country = Object.fromEntries(items.map((item: { id: string | number; name: string | { et: string; en: string } }) => [
        String(item.id),
        typeof item.name === "string"
          ? item.name
          : locale.value === "et"
            ? item.name.et
            : item.name.en,
      ]));
    })(),
    (async () => {
      const values = filterValues("reference");
      if (!values.length)
        return;
      const items = await referenceHydrator(values);
      names.reference = Object.fromEntries(items.map((item: { id: string | number; name: string }) => [
        String(item.id),
        item.name,
      ]));
    })(),
  ]);
  if (!cancelled)
    resolvedFilterNames.value = names;
}, { immediate: true });

const activeFilters = computed(() => Object.entries(route.query)
  .filter(([key, value]) => (key === "q" || key in filterLabels) && value != null && value !== "" && value !== "false")
  .flatMap(([key, value]) => {
    const values = ["name", "country", "reference"].includes(key)
      ? filterValues(key)
      : [
          String(value),
        ];
    return values.map(rawValue => ({
      key,
      rawValue,
      label: key === "q"
        ? t("portal.common.search")
        : t(`filters.${filterLabels[key]}`),
      value: key === "hasImage"
        ? ""
        : ["geometry", "stratigraphyAge"].includes(key)
        ? rawValue
        : resolvedFilterNames.value[key]?.[rawValue] || (key === "name"
          ? rawValue
          : rawValue),
    }));
  }));

function removeFilter(key: string, value: string) {
  const query: Record<string, any> = { ...route.query, page: "1" };
  const remaining = ["name", "country", "reference"].includes(key)
    ? filterValues(key).filter(item => item !== value)
    : [];
  if (remaining.length) {
    query[key] = remaining.join(key === "reference"
      ? ";"
      : ",");
  }
  else {
    delete query[key];
  }
  router.push({ query });
}

async function copySearchLink() {
  try {
    await navigator.clipboard.writeText(window.location.href);
    copyStatus.value = text.value.copied;
  }
  catch {
    copyStatus.value = text.value.copyError;
  }
}

function handleClickRow({ index, id }: { index: number; id: number }) {
  setSearchPosition(
    {
      name: "locality-id",
      params: { id },
    },
    index + getOffset(options.value.page, options.value.itemsPerPage),
    "locality",
  );
}

const { exportData } = useExportSolr("/locality", {
  totalRows: computed(() => data.value?.response.numFound ?? 0),
  query: computed(() => ({
    query: solrQuery.value,
    filter: solrFilters.value,
    sort: solrSort.value,
    limit: options.value.itemsPerPage,
    offset: getOffset(options.value.page, options.value.itemsPerPage),
    fields: EXPORT_SOLR_LOCALITY,
  })),
});

useHead({
  title: t("locality.pageTitle"),
});
</script>

<template>
  <div class="specimen-search">
    <AppBar />
    <main class="specimen-search__main">
      <div class="specimen-search__page">
        <nav class="specimen-search__breadcrumbs" :aria-label="t('portal.common.breadcrumb')">
          <NuxtLink :to="localePath('/')">{{ $t('portal.common.home') }}</NuxtLink>
          <span aria-hidden="true">›</span><span>{{ $t('locality.pageTitle') }}</span>
        </nav>
        <section class="specimen-search__intro" aria-labelledby="localities-title">
          <div class="specimen-search__heading">
            <h1 id="localities-title">
              {{ $t('locality.pageTitle') }}
            </h1>
            <p>{{ text.intro }}</p>
          </div>
        </section>
        <UButton
          type="button"
          color="neutral"
          variant="ghost"
          class="mb-1 header-focus specimen-search__map-toggle text-portal-link"
          aria-controls="locality-results-map"
          :aria-expanded="mapOpen"
          @click="mapOpen = !mapOpen"
        >
          {{ mapOpen ? t('portal.specimenSearch.hideMap') : t('portal.specimenSearch.showMap') }}
        </UButton>
        <section
          v-if="mapOpen"
          id="locality-results-map"
          class="specimen-search__map"
          :aria-label="t('filters.map')"
        >
          <SpecimenResultsMap
            :locations="mapLocations"
            :query="solrQuery"
            :filters="solrFilters"
            :label="t('filters.map')"
            record-type="locality"
            :loading="mapStatus === 'pending'"
            :error="mapStatus === 'error'"
            :geometry="filters.geometry.value"
            @retry="refreshMap()"
            @update:geometry="applyMapGeometry"
          />
          <p>{{ t('portal.specimenSearch.mapNote') }}</p>
        </section>
        <div class="specimen-search__layout" :class="filtersOpen ? 'portal-filter-grid' : 'portal-results-grid'">
          <aside
            v-show="filtersOpen"
            id="locality-filters"
            ref="filterPanel"
            class="specimen-search__filters"
            :aria-label="text.filters"
          >
            <div class="specimen-search__filter-heading">
              <h2>{{ text.filters }}</h2>
              <UButton
                type="button"
                color="neutral"
                variant="ghost"
                aria-controls="locality-filters"
                :aria-expanded="filtersOpen"
                @click="filtersOpen = false"
              >
                {{ $t('common.hideFilters') }}
              </UButton>
            </div>
            <SearchFormLocality
              @submit="handleUpdate"
              @update="handleUpdate"
              @reset="handleReset"
            />
          </aside>
          <section
            class="specimen-search__results portal-search-results-matched-height"
            :aria-label="text.results"
            :style="defaultFilterHeight ? { '--portal-search-results-height': `${defaultFilterHeight}px` } : undefined"
          >
            <UButton
              v-if="!filtersOpen"
              type="button"
              color="neutral"
              variant="ghost"
              class="specimen-search__show header-focus"
              aria-controls="locality-filters"
              :aria-expanded="filtersOpen"
              @click="filtersOpen = true"
            >
              {{ $t('common.showFilters') }}
            </UButton>
            <div class="specimen-search__toolbar">
              <h2>{{ text.results }} <span v-if="status === 'success'">({{ (data?.response.numFound ?? 0).toLocaleString(locale) }})</span></h2>
              <UButton
                type="button"
                color="neutral"
                variant="ghost"
                class="specimen-search__show"
                @click="copySearchLink"
              >
                {{ text.copy }}
              </UButton>
              <span role="status">{{ copyStatus }}</span>
            </div>
            <div
              v-if="activeFilters.length"
              class="specimen-search__chips"
              role="group"
              :aria-label="text.active"
            >
              <span>{{ text.active }}:</span>
              <UButton
                v-for="filter in activeFilters"
                :key="`${filter.key}:${filter.rawValue}`"
                type="button"
                color="neutral"
                variant="ghost"
                :aria-label="`${text.remove}: ${filter.label} ${filter.value}`"
                @click="removeFilter(filter.key, filter.rawValue)"
              >
                <span>{{ filter.label }}<template v-if="filter.value">: {{ filter.value }}</template></span><UIcon name="i-lucide-x" class="portal-filter-chip-close" />
              </UButton>
              <UButton
                type="button"
                color="neutral"
                variant="ghost"
                class="specimen-search__clear"
                @click="handleReset"
              >
                {{ text.clear }}
              </UButton>
            </div>
            <div class="specimen-results-toolbar">
              <div />
              <ClientOnly>
                <PortalTableTools
                  :headers="headers"
                  :show-columns="true"
                  :sort-by="options.sortBy"
                  :export-func="exportData"
                  :export-types="['csv']"
                  @change="handleHeadersChange($event.value)"
                  @reset="handleHeadersReset(options)"
                />
              </ClientOnly>
            </div>
            <div
              v-if="error"
              role="alert"
              class="specimen-search__message"
            >
              {{ text.failed }}
              <UButton
                type="button"
                color="neutral"
                variant="ghost"
                @click="() => refreshLocalities()"
              >
                {{ text.retry }}
              </UButton>
            </div>
            <p
              v-else-if="status === 'success' && !data?.response.numFound"
              role="status"
              class="specimen-search__message"
            >
              {{ text.empty }}
            </p>
            <ClientOnly>
              <div class="specimen-search__views">
                <div class="h-full portal-search-table-fill">
                  <DataTableLocality
                    modern
                    :show-search="false"
                    :show-tools="false"
                    :items="data?.response.docs ?? []"
                    :count="data?.response.numFound ?? 0"
                    :headers="headers"
                    :options="options"
                    :is-loading="status === 'pending'"
                    @update="handleDataTableUpdate"
                    @change:headers="handleHeadersChange"
                    @reset:headers="handleHeadersReset(options)"
                    @click:row="handleClickRow"
                  />
                </div>
              </div>
            </ClientOnly>
          </section>
        </div>
      </div>
    </main>
    <AppFooter />
  </div>
</template>
