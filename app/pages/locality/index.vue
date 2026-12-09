<script setup lang="ts">
import type { LocationQueryRaw } from "vue-router";
import type { MapLocation } from "~/types/map";
import { mdiImageMultipleOutline, mdiTableLarge } from "@mdi/js";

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
const router = useRouter();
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

const currentView = computed(() => route.query.view === "image"
  ? "image"
  : "table");
const localityJoin = "{!join from=id_l fromIndex=locality to=locality_id}";
const { data: imageData, status: imageStatus, error: imageError, refresh: refreshImages } = await useSolrFetch<{
  response: { numFound: number; docs: any[] };
}>("/attachment", {
  query: computed(() => ({
    json: {
      query: localityJoin + solrQuery.value,
      filter: [
        "format_value:image*",
        "uuid_filename:[* TO *]",
        ...solrFilters.value.map(filter => typeof filter === "string"
          ? localityJoin + filter
          : Object.fromEntries(Object.entries(filter).map(([key, value]) => [key, localityJoin + value]))),
      ],
      fields: "id,image:uuid_filename,locality_id,locality,locality_en",
      sort: "id asc",
      limit: currentView.value === "image"
        ? options.value.itemsPerPage
        : 0,
      offset: currentView.value === "image"
        ? getOffset(options.value.page, options.value.itemsPerPage)
        : 0,
    },
  })),
  watch: false,
});

function setResultView(view: "table" | "image") {
  router.push({
    query: {
      ...route.query,
      view: view === "image"
        ? view
        : undefined,
      hasImage: view === "image"
        ? "1-*"
        : route.query.hasImage,
      page: undefined,
    },
  });
}

watch(() => route.fullPath, async (toPath, fromPath) => {
  if (toPath === fromPath)
    return;

  setStateFromQueryParams(route);
  await Promise.all([
    refreshLocalities(),
    refreshMap(),
    refreshImages(),
  ]);
  resultsCount.value = data.value?.response.numFound ?? 0;
}, { deep: true });

function setQueryParamsFromState() {
  router.push({
    query: {
      ...getQueryParams(),
      view: route.query.view,
    } as LocationQueryRaw,
  });
}

async function handleUpdate() {
  options.value.page = 1;
  setQueryParamsFromState();
}

async function handleReset() {
  resetFilters();
  resetDataTable();
  await router.push({
    query: getQueryParams() as LocationQueryRaw,
  });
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
  hasGraphs: "hasGraphs",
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

const activeFilters = computed(() => Object.entries({
  ...route.query,
  hasImage: currentView.value === "image" || (filters.value.hasImage.value[0] ?? 0) > 0
    ? "1-*"
    : route.query.hasImage,
})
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
        : key === "hasImage"
          ? t(rawValue === "0-0"
              ? "filters.withoutImage"
              : "filters.hasImage")
          : t(`filters.${filterLabels[key]}`),
      value: key === "hasImage" || key === "hasGraphs"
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
  if (key === "hasImage" && currentView.value === "image")
    delete query.view;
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
      <div class="portal-content-width pt-6 pb-8">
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
          <svg
            viewBox="0 0 420 150"
            class="mx-auto h-24 w-full md:h-36"
            aria-hidden="true"
            focusable="false"
          >
            <defs>
              <linearGradient
                id="locality-limestone"
                x2=".28"
                y2="1"
              >
                <stop stop-color="var(--color-locality-limestone)" />
                <stop offset="1" stop-color="var(--color-locality-limestone-shadow)" />
              </linearGradient>
              <pattern
                id="locality-hatching"
                width="7"
                height="9"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(18)"
              >
                <path
                  d="M1 2v3 M5 7v1"
                  stroke="var(--color-locality-hatching)"
                  opacity=".22"
                  stroke-width=".7"
                />
              </pattern>
              <clipPath id="locality-cliff">
                <path d="M56 92 Q99 80 129 60 L161 58 L181 48 Q211 50 235 43 L266 49 L280 62 L304 66 L298 88 L281 94 L273 110 Q238 120 207 115 L182 122 L115 119Z" />
              </clipPath>
            </defs>
            <circle
              cx="306"
              cy="37"
              r="20"
              fill="var(--color-locality-sun)"
              opacity=".8"
            />
            <path d="M32 98 Q85 75 110 79 T190 67 Q239 42 274 59 T388 79 Q351 94 311 97Z" fill="var(--color-locality-hillside)" />
            <path d="M44 111 Q110 91 199 95 T387 90 Q369 100 336 102 T317 110 Q347 115 308 120 T242 127 Q210 134 147 130 T62 120Z" fill="var(--color-locality-water)" />
            <g clip-path="url(#locality-cliff)">
              <rect
                x="52"
                y="40"
                width="258"
                height="85"
                fill="url(#locality-limestone)"
              />
              <path
                d="M160 53 L169 66 L162 76 L168 86 L161 104 L171 123 L141 123 L143 91Z M264 46 L278 64 L270 75 L275 83 L266 110 L253 117 L259 91 L255 74Z"
                fill="var(--color-locality-rock-shadow)"
                opacity=".38"
              />
              <g
                fill="none"
                stroke="var(--color-locality-strata)"
                stroke-linecap="round"
              >
                <path d="M68 95 Q117 86 145 72 L169 73 Q202 64 230 62 T301 74 M83 105 Q122 98 151 85 L172 85 Q207 76 236 75 T302 86 M101 116 Q136 108 157 100 L179 99 Q209 89 238 90 T296 98 M174 113 Q213 101 242 103 T279 110" />
                <path d="M191 69 l-2 8 m31 0 -3 9 M245 63 l3 9 M145 92 l-3 8" />
              </g>
              <rect
                x="52"
                y="40"
                width="258"
                height="85"
                fill="url(#locality-hatching)"
              />
              <path d="M48 94 L130 47 L235 32 L309 54 L305 71 L278 66 L263 55 L236 51 Q208 58 183 55 L163 65 L132 67 Q101 87 48 98Z" fill="var(--color-locality-grass)" />
            </g>
            <g
              fill="none"
              stroke="var(--color-locality-ripple)"
              stroke-linecap="round"
            >
              <path d="M290 105 q12 1 24-2 m9-1 8-1 M269 118 q16 1 27-2 M169 126 q18 2 34 0" />
            </g>
            <g stroke-linecap="round" stroke-linejoin="round">
              <path
                d="M169 57 Q171 46 167 39 Q163 31 166 24 M168 39 l-10-6 M168 43 q8-5 10-13"
                fill="none"
                stroke="var(--color-locality-bark)"
                stroke-width="2.4"
              />
              <path d="M147 33 Q150 29 155 29 Q152 27 158 25 Q162 24 164 21 Q169 17 177 20 Q173 21 180 22 Q174 26 165 26 L161 30 Q165 30 166 32 Q158 35 147 33Z" fill="var(--color-locality-pine)" />
              <path d="M168 38 Q171 32 176 32 Q178 26 186 28 L184 30 Q190 29 192 32 Q187 35 180 35 Q175 39 168 38Z" fill="var(--color-locality-foliage)" />
              <path
                d="M153 31 q6-3 10-3 m4-6 7-1 m2 13 8-2"
                fill="none"
                stroke="var(--color-locality-needles)"
                stroke-width=".9"
              />
              <path
                d="M323 45 q4-3 8 0 q2-5 7-5 M344 37 q3-2 5 0 q2-3 5-3"
                fill="none"
                stroke="var(--color-locality-birds)"
                stroke-width="1.1"
              />
              <path
                d="M298 98 q11 1 17-1 m-12 5 9-1 m-15 6 6-1 M105 120 q14 3 28 2 m-1 3 9 0"
                fill="none"
                stroke="var(--color-locality-reflection)"
                stroke-width="1.6"
              />
              <path d="M237 118 l5-5 7-1 5 5-8 3Z M260 116 l3-3 5 1 2 2-6 1Z" fill="var(--color-locality-pebble)" />
              <path d="M237 118 l5-5 7-1-3 5Z" fill="var(--color-locality-pebble-light)" />
            </g>
            <ellipse
              cx="227"
              cy="47"
              rx="8"
              ry="2"
              fill="var(--color-locality-marker-shadow)"
              opacity=".45"
            />
            <path
              d="M227 46 C224 41 215 31 215 24 a12 12 0 1 1 24 0 C239 31 230 41 227 46Z"
              fill="var(--color-locality-marker)"
              stroke="var(--color-locality-marker-edge)"
              stroke-width="1.5"
            />
            <circle
              cx="227"
              cy="24"
              r="4"
              fill="var(--color-locality-marker-center)"
            />
          </svg>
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
              :image-view="currentView === 'image'"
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
              <h2>{{ text.results }} <span v-if="status === 'success'">({{ ((currentView === 'image' ? imageData : data)?.response.numFound ?? 0).toLocaleString(locale) }})</span></h2>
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
              <div
                class="specimen-view-switch"
                role="group"
                :aria-label="t('portal.specimenSearch.resultsView')"
              >
                <UButton
                  type="button"
                  color="neutral"
                  variant="ghost"
                  :aria-pressed="currentView === 'table'"
                  class="portal-view-button"
                  :class="currentView === 'table' ? 'portal-view-active' : 'portal-view-inactive'"
                  aria-controls="locality-table-view"
                  @click="setResultView('table')"
                >
                  <svg
                    class="portal-view-icon"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  ><path :d="mdiTableLarge" /></svg>
                  <span>{{ $t('common.table') }}</span>
                </UButton>
                <UButton
                  type="button"
                  color="neutral"
                  variant="ghost"
                  :aria-pressed="currentView === 'image'"
                  class="portal-view-button"
                  :class="currentView === 'image' ? 'portal-view-active' : 'portal-view-inactive'"
                  aria-controls="locality-image-view"
                  @click="setResultView('image')"
                >
                  <svg
                    class="portal-view-icon"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  ><path :d="mdiImageMultipleOutline" /></svg>
                  <span>{{ $t('common.image') }}</span>
                  <span v-if="imageData" class="specimen-view-switch__count">{{ imageData.response.numFound.toLocaleString(locale) }}</span>
                </UButton>
              </div>
              <ClientOnly>
                <PortalTableTools
                  v-if="currentView === 'table'"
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
              v-if="currentView === 'table' && error"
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
              v-else-if="currentView === 'table' && status === 'success' && !data?.response.numFound"
              role="status"
              class="specimen-search__message"
            >
              {{ text.empty }}
            </p>
            <ClientOnly>
              <div class="specimen-search__views">
                <SpecimenImageView
                  v-if="currentView === 'image'"
                  id="locality-image-view"
                  class="locality-gallery"
                  locality-gallery
                  :items="imageData?.response.docs ?? []"
                  :count="imageData?.response.numFound ?? 0"
                  :options="options"
                  :loading="imageStatus === 'pending'"
                  :error="!!imageError"
                  @retry="refreshImages()"
                  @update="handleDataTableUpdate"
                />
                <div
                  v-else
                  id="locality-table-view"
                  class="h-full portal-search-table-fill"
                >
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
