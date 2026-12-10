<script setup lang="ts">
import type { MapLocation } from "~/types/map";
import { mdiImageMultipleOutline, mdiTableLarge } from "@mdi/js";
import cloneDeep from "lodash/cloneDeep";
import { FIELDS_SOLR_SPECIMEN } from "~/constants";

definePageMeta({ layout: false });

const route = useRoute();

const specimensStore = useSpecimens();
const { resetFilters, resetDataTable } = specimensStore;
const {
  handleHeadersReset,
  handleHeadersChange,
  setStateFromQueryParams,
  getQueryParams,
} = specimensStore;
const { filters, solrSort, solrQuery, solrFilters, options, headers, currentView, imageOptions }
  = storeToRefs(specimensStore);

const { setSearchPosition } = useSearchPosition();

setStateFromQueryParams(route);

const {
  data,
  status,
  error,
  refresh: refreshSpecimens,
} = await useSolrFetch<{
  response: { numFound: number; docs: any[] };
}>("/specimen", {
  query: computed(() => ({
    json: {
      query: solrQuery.value,
      limit: options.value.itemsPerPage,
      offset: getOffset(options.value.page, options.value.itemsPerPage),
      filter: solrFilters.value,
      sort: solrSort.value,
      fields: `${FIELDS_SOLR_SPECIMEN},latlong`,
    },
  })),
  watch: false,
});

const specimenImageJoinOption = "{!join from=id_l fromIndex=specimen to=specimen_id}";
const specimenImageQuery = computed(() => `${specimenImageJoinOption}${solrQuery.value}`);
const specimenImageSolrFilters = computed(() => {
  const res = cloneDeep(solrFilters.value).map((filter) => {
    if (typeof filter === "string") {
      return `${specimenImageJoinOption}${filter}`;
    }
    const joinEntries = Object.entries(filter).map(([key, value]) => [key, `${specimenImageJoinOption}${value}`]);

    return Object.fromEntries(joinEntries);
  });

  return res;
});

function currentSearch() {
  return {
    query: solrQuery.value,
    filters: solrFilters.value,
    imageQuery: specimenImageQuery.value,
    imageFilters: specimenImageSolrFilters.value,
  };
}
const appliedSearch = shallowRef(currentSearch());
interface CoordinateBucket {
  val: number;
  count: number;
  name?: { buckets?: { val: string }[] };
  nameEn?: { buckets?: { val: string }[] };
  localityIds?: { buckets?: { val: string; count: number }[] };
}
const { data: mapData, status: mapStatus, refresh: refreshMap } = await useSolrFetch<{
  facets?: { locations?: { buckets?: { val: number; longitudes?: { buckets?: CoordinateBucket[] } }[] } };
}>("/specimen", {
  query: computed(() => ({
    json: {
      query: appliedSearch.value.query,
      filter: [
        ...appliedSearch.value.filters,
        "has_map:true",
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
              facet: {
                name: { type: "terms", field: "locality", limit: 1 },
                nameEn: { type: "terms", field: "locality_en", limit: 1 },
                localityIds: { type: "terms", field: "locality_id_s", limit: 1 },
              },
              limit: 1000,
              sort: "count desc",
            },
          },
        },
      },
    },
  })),
});
const mapLocations = computed<MapLocation[]>(() => {
  if (mapStatus.value !== "success")
    return [];
  const locations: MapLocation[] = [];
  for (const latitude of mapData.value?.facets?.locations?.buckets ?? []) {
    for (const longitude of latitude.longitudes?.buckets ?? []) {
      const locality = longitude.localityIds?.buckets?.[0];
      locations.push({
        latitude: latitude.val,
        longitude: longitude.val,
        count: longitude.count,
        localityId: locality?.count === longitude.count
          ? locality.val
          : undefined,
        name: longitude.name?.buckets?.[0]?.val,
        nameEn: longitude.nameEn?.buckets?.[0]?.val,
      });
      if (locations.length === 1000)
        return locations;
    }
  }
  return locations;
});

const {
  data: imageData,
  status: imageStatus,
  error: imageError,
  refresh: refreshSpecimenImages,
} = await useSolrFetch<{
  response: { numFound: number; docs: any[] };
}>("/specimen_image", {
  query: computed(() => ({
    json: {
      query: specimenImageQuery.value,
      limit: imageOptions.value.itemsPerPage,
      offset: getOffset(imageOptions.value.page, imageOptions.value.itemsPerPage),
      filter: specimenImageSolrFilters.value,
      fields: "id,image,specimen_id,specimen_full_name,locality,locality_en",
    },
  })),
  watch: false,
});

watch(() => route.fullPath, async (toPath, fromPath) => {
  if (toPath === fromPath)
    return;

  setStateFromQueryParams(route);
  const search = currentSearch();
  if (JSON.stringify(search) !== JSON.stringify(appliedSearch.value))
    appliedSearch.value = search;
  await refreshData();
}, { deep: true });

const router = useRouter();
function setResultView(view: "table" | "image") {
  currentView.value = view;
  setQueryParamsFromState();
}

function setQueryParamsFromState() {
  router.push({
    query: {
      ...getQueryParams(),
    },
  });
}

async function refreshData() {
  await refreshSpecimens();
  await refreshSpecimenImages();
}

function applyMapGeometry(geometry: any | null) {
  specimensStore.filters.geometry.value = geometry;
  handleUpdate();
}

async function handleUpdate() {
  options.value.page = 1;
  imageOptions.value.page = 1;
  setQueryParamsFromState();
}

async function handleReset() {
  resetFilters();
  resetDataTable();
  setQueryParamsFromState();
}

async function handleDataTableUpdate({ options: newOptions }: { options: DataTableOptions }) {
  options.value = newOptions;
  setQueryParamsFromState();
}

async function handleImageUpdate({ options: newOptions }: { options: DataTableOptions }) {
  imageOptions.value = newOptions;
  setQueryParamsFromState();
}

function handleClickRow({ index, id }: { index: number; id: number }) {
  if (currentView.value === "image") {
    setSearchPosition(
      {
        name: "specimen-id",
        params: { id },
      },
      index + getOffset(imageOptions.value.page, imageOptions.value.itemsPerPage),
      "specimenImage",
    );
  }
  else {
    setSearchPosition(
      {
        name: "specimen-id",
        params: { id },
      },
      index + getOffset(options.value.page, options.value.itemsPerPage),
      "specimen",
    );
  }
}
const { t, locale } = useI18n();
const localePath = useLocalePath();
const filtersOpen = ref(true);
const filterPanel = ref<HTMLElement>();
const defaultFilterHeight = ref<number>();
useResizeObserver(filterPanel, () => {
  const panel = filterPanel.value;
  if (!panel || !panel.offsetHeight)
    return;
  const extraHeight = Array.from(panel.querySelectorAll<HTMLElement>(".portal-filter-section > [data-slot='content'], .portal-filter-selection"))
    .reduce((height, element) => height + element.getBoundingClientRect().height, 0);
  defaultFilterHeight.value = Math.round(panel.getBoundingClientRect().height - extraHeight);
});
const compactScreen = useMediaQuery("(max-width: 700px)");
watch(compactScreen, (compact) => {
  filtersOpen.value = !compact;
}, { immediate: true });
const copyStatus = ref("");
const mapOpen = ref(true);
const text = computed(() => ({
  home: t("portal.common.home"),
  intro: t("portal.specimenSearch.intro"),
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
const filterLabels: Record<string, string> = {
  number: "number",
  locality: "locality",
  depth: "depth",
  stratigraphy: "stratigraphyHierarchy",
  rock: "rockHierarchy",
  taxon: "taxonHierarchy",
  collector: "collector",
  collection: "collection",
  fossilGroup: "fossilGroup",
  country: "country",
  originalStatus: "originalStatus",
  institution: "institution",
  hasImage: "hasImage",
  hasCoordinates: "hasCoordinates",
  reference: "reference",
  geometry: "map",
};
const selectionFilters = computed(() => currentView.value === "image"
  ? [...appliedSearch.value.filters, "has_image:true"]
  : appliedSearch.value.filters);
const selectionOptions = {
  query: computed(() => appliedSearch.value.query),
  filter: selectionFilters,
};
const resolvedFilterCounts = ref<Record<string, Record<string, number>>>({});
const resolvedFilterNames = ref<Record<string, Record<string, string>>>({});
const labelHydrators = Object.fromEntries(Object.entries({
  country: [
    "country_id_s",
    { et: "country", en: "country_en" },
  ],
  locality: [
    "locality_id_s",
    { et: "locality", en: "locality_en" },
  ],
  institution: ["database_id_s", "acronym"],
  collector: ["collector_id_s", "collector"],
  collection: ["collection_id_s", "collection_number"],
  fossilGroup: ["fossilgroup_id_s", "fossilgroup"],
  originalStatus: [
    "original_status_id_s",
    { et: "original_status", en: "original_status_en" },
  ],
}).map(([key, fields]) => [key, useAutocomplete("/specimen", {
  solrParams: selectionOptions,
  idField: fields[0] as string,
  nameField: fields[1] as string | { et: string; en: string },
}).hydrate]));
const hierarchyOptions = selectionOptions;
const hierarchyHydrators = {
  stratigraphy: useStratigraphyHierarchyFilter("/specimen", { solrParams: hierarchyOptions, filter: filters.value.stratigraphy }).hydrate,
  rock: useRockHierarchyFilter("/specimen", { solrParams: hierarchyOptions, filter: filters.value.rock }).hydrate,
  taxon: useTaxonHierarchyFilter("/specimen", { solrParams: hierarchyOptions }).hydrate,
};
const nameHydrators = {
  ...labelHydrators,
  ...hierarchyHydrators,
  reference: useAutocompleteReference("/specimen", { field: "specimen_references_kws", solrParams: selectionOptions }).hydrate,
};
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
  () => JSON.stringify([appliedSearch.value, currentView.value]),
], async (_value, _oldValue, onCleanup) => {
  let cancelled = false;
  onCleanup(() => {
    cancelled = true;
  });
  const names: Record<string, Record<string, string>> = {};
  const counts: Record<string, Record<string, number>> = {};
  await Promise.allSettled(Object.entries(nameHydrators).map(async ([key, hydrate]) => {
    const values = filterValues(key);
    if (!values.length)
      return;
    const items = await hydrate(values);
    counts[key] = Object.fromEntries(items.map((item: { value?: string; id: string | number; count?: number }) => [
      String(item.value ?? item.id),
      item.count ?? 0,
    ]));
    names[key] = Object.fromEntries(items.map((item: { id: string | number; value?: string; name: string | { et: string; en: string } }) => [
      item.value ?? String(item.id),
      typeof item.name === "string"
        ? item.name
        : locale.value === "et"
          ? item.name.et
          : item.name.en,
    ]));
  }));
  if (!cancelled) {
    resolvedFilterNames.value = names;
    resolvedFilterCounts.value = counts;
  }
}, { immediate: true });
const listFilters = new Set([
  ...Object.keys(nameHydrators),
  "number",
]);
const activeFilters = computed(() => Object.entries(route.query)
  .filter(([key, value]) => (key === "q" || key in filterLabels) && value != null && value !== "" && value !== "false")
  .flatMap(([key, value]) => {
    const values = listFilters.has(key)
      ? filterValues(key)
      : [
          String(value),
        ];
    return values.map(rawValue => ({
      key,
      rawValue,
      count: resolvedFilterCounts.value[key]?.[rawValue],
      label: key === "q"
        ? (t("portal.common.search"))
        : t(`filters.${filterLabels[key]}`),
      value: ["geometry", "hasImage", "hasCoordinates"].includes(key)
        ? ""
        : resolvedFilterNames.value[key]?.[rawValue] || rawValue,
    }));
  }));
function removeFilter(key: string, value: string) {
  const query: Record<string, any> = { ...route.query, page: "1" };
  const remaining = listFilters.has(key)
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
  catch { copyStatus.value = text.value.copyError; }
}

const { exportData } = useExportSolr("/specimen", {
  totalRows: computed(() => data.value?.response.numFound ?? 0),
  query: computed(() => ({
    query: solrQuery.value,
    filter: solrFilters.value,
    sort: solrSort.value,
    limit: options.value.itemsPerPage,
    offset: getOffset(options.value.page, options.value.itemsPerPage),
    fields: EXPORT_SOLR_SPECIMEN,
  })),
});

useHead({
  title: t("specimen.pageTitle"),
});
</script>

<template>
  <div class="specimen-search">
    <AppBar />
    <main class="specimen-search__main">
      <div class="portal-content-width pt-6 pb-8">
        <nav class="specimen-search__breadcrumbs" :aria-label="t('portal.common.breadcrumb')">
          <NuxtLink :to="localePath('/')">{{ text.home }}</NuxtLink>
          <span aria-hidden="true">›</span><span>{{ $t('specimen.pageTitle') }}</span>
        </nav>
        <section class="specimen-search__intro" aria-labelledby="specimens-title">
          <div class="specimen-search__heading">
            <h1 id="specimens-title">
              {{ $t('specimen.pageTitle') }}
            </h1><p>{{ text.intro }}</p>
          </div>
          <svg
            viewBox="46 17 328 128"
            class="mx-auto h-28 w-full md:h-40"
            aria-hidden="true"
            focusable="false"
          >
            <ellipse
              cx="213"
              cy="118"
              rx="136"
              ry="11"
              class="fill-locality-hillside/65"
            />
            <g stroke-linecap="round" stroke-linejoin="round">
              <path d="m75 85 48-49 216 27-48 53Z" class="fill-locality-pebble-light stroke-locality-bark" />
              <path d="m86 83 40-40 200 24-39 42Z" class="fill-locality-limestone" />
              <path d="m75 85 216 31 48-53-1 16-47 51-215-31Z" class="fill-locality-limestone-shadow stroke-locality-bark" />
              <path
                d="m291 116-1 13M171 96l41-44m30 52 38-42"
                class="fill-none stroke-locality-strata"
                stroke-width="2"
              />
              <path d="m159 101 42 6v10l-42-6Z" class="fill-locality-bark" />
              <path d="m164 104 32 5v4l-32-4Z" class="fill-locality-reflection" />
              <g class="fill-none stroke-locality-strata/80" stroke-width=".75">
                <path d="m81 92 34 5q8 2 15 1t22 3m56 11 31 4q12 0 25 3l20 3m12-6 34-36" />
                <path d="m82 96 24 3m19 4 22 3m80 10 16 3m64-15 17-17" />
              </g>
              <path d="m80 89 6 1-1 6-5-1Zm201 29 6 1-1 7-5-1Z" class="fill-locality-bark" />
              <path d="m81 91 2 1m200 29 2 1" class="stroke-locality-pebble-light" />
              <path d="M153 87c-19 5-40-7-40-25-1-18 17-31 34-28 20 2 32 18 28 35l-7 15Z" class="fill-locality-pebble-light stroke-locality-bark" />
              <path
                d="M164 82c13-13 9-31-5-39-15-8-34 0-36 14s10 25 22 22c11-2 17-14 11-22-5-7-15-7-19-1s0 13 6 12c4 0 6-4 3-6"
                class="fill-none stroke-locality-bark"
                stroke-width="1.7"
              />
              <path d="m116 53 7 3m-9 5 7 1m-6 7 8-2m-4 10 8-4m-1 10 6-6m1-40 2 6m6-7v6m8-5-2 5m9-3-3 5" class="fill-none stroke-locality-strata" />
              <path d="M117 56q3-14 16-18m5-1 6-1m7 11q9 3 12 11" class="fill-none stroke-locality-reflection" />
              <path d="m151 82-2 4m9-7-2 5m8-11-3 5m7-12-3 4" class="fill-none stroke-locality-strata" />
              <defs>
                <linearGradient
                  id="specimen-trilobite-relief"
                  x1="0%"
                  y1="0%"
                  x2="95%"
                  y2="35%"
                >
                  <stop class="[stop-color:var(--color-locality-pine)]" />
                  <stop offset=".38" class="[stop-color:var(--color-locality-needles)]" />
                  <stop offset=".63" class="[stop-color:var(--color-locality-foliage)]" />
                  <stop offset="1" class="[stop-color:var(--color-locality-marker)]" />
                </linearGradient>
                <path id="specimen-shell-valve" d="M0 13c-3-3-12-5-17-12-3-5-2-9 2-11 0-3 4-5 7-5 3-3 6-2 8-2 4-2 7 0 9 2 4-1 7 2 8 5 4 2 4 6 2 10C15 7 5 10 2 14l-2 2Z" />
                <path id="specimen-shell-ribs" d="M-16-6Q-10 3-3 9m-10-20Q-9 0-2 9m-6-23Q-6-2-1 8m-2-23L0 7m4-22L2 7m7-20Q8-2 3 8m11-18Q12 0 5 8m12-13Q14 2 7 8" />
              </defs>
              <ellipse
                cx="218"
                cy="92"
                rx="33"
                ry="6"
                class="fill-locality-rock-shadow/30"
              />
              <g transform="translate(210 63) rotate(-17)">
                <path d="m-23 5 1-17 8-9 13-3 10 2 9-1 8 10-1 14-8 9-4 9-18 2-12-6Z" class="fill-locality-pebble-light stroke-locality-bark" />
                <path d="m-23 5 6 10 12 6 18-2 4-9 8-9-3 11-7 11-20 3-15-7Z" class="fill-locality-rock-shadow" />
                <use href="#specimen-shell-valve" class="fill-locality-sun stroke-locality-bark" />
                <path d="M-17-2q8 11 17 13 12-4 18-13-3 9-12 13l-5 4q-12-6-18-17Z" class="fill-locality-limestone-shadow" />
                <use
                  href="#specimen-shell-ribs"
                  class="fill-none stroke-locality-bark/80"
                  stroke-width=".85"
                />
                <path d="M-14-6q10 9 23 5m-19 2q10 7 20 1m-13-15 2 10" class="fill-none stroke-locality-reflection" />
              </g>
              <g transform="translate(232 87) rotate(16) scale(.9 .58)">
                <path d="m-23 5 1-17 8-9 13-3 10 2 9-1 8 10-1 14-8 9-4 9-18 2-12-6Z" class="fill-locality-limestone stroke-locality-strata" />
                <use href="#specimen-shell-valve" class="fill-locality-limestone-shadow stroke-locality-strata" />
                <use href="#specimen-shell-ribs" class="fill-none stroke-locality-pebble-light" />
                <path d="M-18-5q0-9 9-10m-9 28 8 4m28-23 3 3" class="fill-none stroke-locality-hatching/75" />
              </g>
              <path d="m197 92 5-4 5 1-3 4Zm11 3 3-2 2 2-3 1Z" class="fill-locality-pebble-light" />
              <path d="m197 92 7 1 3-4-1 4-5 2Z" class="fill-locality-rock-shadow" />
              <ellipse
                cx="281"
                cy="93"
                rx="35"
                ry="6"
                class="fill-locality-marker-shadow/20"
              />
              <g transform="translate(282 93) scale(1.34) translate(-282 -93)">
                <path d="M259 93l-7-7 6-14 15-12 21-4 17 8-1 16-14 16-22 8Z" class="fill-locality-pebble-light stroke-locality-bark" />
                <path d="m259 93 15 6 20-7 15-16 1-10 2 5-2 13-14 14-22 7Z" class="fill-locality-rock-shadow" />
                <path d="m257 82 6-8 7-2m24 21 9-9m-29 14 8-2" class="fill-none stroke-locality-strata" />
                <g transform="translate(282 78) rotate(54) scale(1.33)">
                  <path
                    d="m-11-14 6 2 4-2 5 1 4-1 4 4-1 10-2 9q-3 7-10 11-8-4-10-12l-2-9Z"
                    fill="url(#specimen-trilobite-relief)"
                    class="stroke-locality-bark"
                  />
                  <path d="M-4-12q4-3 8 0L3 3 0 12-4 4Z" class="fill-locality-foliage" />
                  <g class="fill-none stroke-locality-pebble-light">
                    <path d="M-11-7q4-1 7-4 4-2 8 0l6 3M-12-3q4 0 8-4 4-2 8 0l6 3M-11 1q4-1 7-4 4-2 8 0l6 3M-10 5q4-2 6-5 4-1 7 0l6 4M-9 8q4-2 5-5 4-1 7 0l5 4" />
                    <path d="M-7 10q5-2 6-5m3 1 4 4m-7-3 1 5" stroke-width=".7" />
                  </g>
                </g>
              </g>
              <g transform="translate(294 132) rotate(-35)">
                <ellipse
                  cx="38"
                  cy="3"
                  rx="43"
                  ry="3"
                  class="fill-locality-marker-shadow/15"
                />
                <path d="M14-2q25 0 59-1 4 0 4 2t-4 2L14 3Z" class="fill-locality-pine stroke-locality-bark" />
                <path d="m28-.5 39-1" class="fill-none stroke-locality-needles" />
                <path d="m3-3 13 1v5L3 4Z" class="fill-locality-pebble-light stroke-locality-bark" />
                <path d="m6-2 1 5m5-4 1 3" class="stroke-locality-strata" />
                <path d="M3-3q-6-3-14 0l-7 1 5 3-3 1q8 4 19 2Z" class="fill-locality-sun stroke-locality-strata" />
                <path
                  d="m-12-1 11 2m-8 1 8 1"
                  class="fill-none stroke-locality-hatching/65"
                  stroke-width=".7"
                />
              </g>
            </g>
          </svg>
        </section>
        <UButton
          type="button"
          color="neutral"
          variant="ghost"
          class="mb-1 header-focus specimen-search__map-toggle text-portal-link"
          aria-controls="specimen-results-map"
          :aria-expanded="mapOpen"
          @click="mapOpen = !mapOpen"
        >
          {{ mapOpen ? text.hideMap : text.showMap }}
        </UButton>
        <section
          v-if="mapOpen"
          id="specimen-results-map"
          class="specimen-search__map"
          :aria-label="text.map"
        >
          <SpecimenResultsMap
            :locations="mapLocations"
            :query="appliedSearch.query"
            :filters="appliedSearch.filters"
            :label="text.map"
            :loading="mapStatus === 'pending'"
            :error="mapStatus === 'error'"
            :geometry="specimensStore.filters.geometry.value"
            @retry="refreshMap()"
            @update:geometry="applyMapGeometry"
          />
          <p>{{ text.mapNote }}</p>
        </section>
        <div class="specimen-search__layout" :class="filtersOpen ? 'portal-filter-grid' : 'portal-results-grid'">
          <aside
            v-show="filtersOpen"
            id="specimen-filters"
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
                aria-controls="specimen-filters"
                :aria-expanded="filtersOpen"
                @click="filtersOpen = false"
              >
                {{ $t('common.hideFilters') }}
              </UButton>
            </div>
            <SearchFormSpecimen
              :result-view="currentView"
              @submit="handleUpdate"
              @update="handleUpdate"
              @reset="handleReset"
            />
          </aside>
          <section
            class="specimen-search__results"
            :class="{ 'portal-search-results-matched-height': currentView === 'table' }"
            :aria-label="text.results"
            :style="defaultFilterHeight ? { '--portal-search-results-height': `${defaultFilterHeight}px` } : undefined"
          >
            <UButton
              v-if="!filtersOpen"
              type="button"
              color="neutral"
              variant="ghost"
              class="specimen-search__show header-focus"
              aria-controls="specimen-filters"
              :aria-expanded="filtersOpen"
              @click="filtersOpen = true"
            >
              {{ $t('common.showFilters') }}
            </UButton>
            <div class="specimen-search__toolbar">
              <h2>{{ text.results }} <span v-if="status === 'success'">({{ (currentView === 'image' ? imageData?.response.numFound ?? 0 : data?.response.numFound ?? 0).toLocaleString(locale) }})</span></h2>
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
                <span>{{ filter.label }}<template v-if="filter.value">: {{ filter.value }}</template><template v-if="filter.count !== undefined"> ({{ filter.count.toLocaleString(locale) }})</template></span><UIcon name="i-lucide-x" class="portal-filter-chip-close" />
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
            <p
              v-if="currentView === 'image'"
              class="specimen-image-explanation"
              role="status"
            >
              {{ t('portal.specimenSearch.imagesSelectedTheResultCountShowsPhotographs') }}
            </p>
            <div
              v-if="error"
              role="alert"
              class="specimen-search__message"
            >
              {{ text.failed }} <UButton
                type="button"
                color="neutral"
                variant="ghost"
                @click="refreshData"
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
                    aria-controls="specimen-table-view"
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
                    aria-controls="specimen-image-view"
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
              </div>
              <div class="specimen-search__views">
                <section
                  v-show="currentView === 'table'"
                  id="specimen-table-view"
                  class="h-full portal-search-table-fill"
                  value="table"
                  role="region"
                  :aria-label="$t('common.table')"
                >
                  <DataTableSpecimen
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
                </section>
                <section
                  v-if="currentView === 'image'"
                  id="specimen-image-view"
                  value="image"
                  role="region"
                  :aria-label="$t('common.image')"
                >
                  <SpecimenImageView
                    class="specimen-search__image-results"
                    :items="imageData?.response.docs ?? []"
                    :count="imageData?.response.numFound ?? 0"
                    :options="imageOptions"
                    :loading="imageStatus === 'pending'"
                    :error="!!imageError"
                    @retry="refreshSpecimenImages"
                    @click:record="handleClickRow"
                    @update="handleImageUpdate"
                  />
                </section>
              </div>
            </ClientOnly>
          </section>
        </div>
      </div>
    </main>
    <AppFooter />
  </div>
</template>
