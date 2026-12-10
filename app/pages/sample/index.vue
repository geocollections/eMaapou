<script setup lang="ts">
import type { LocationQueryRaw } from "vue-router";
import type { MapLocation } from "~/types/map";
import { mdiImageMultipleOutline, mdiTableLarge } from "@mdi/js";

definePageMeta({ layout: false });

const imageSource = useCollectionImage();

const samplesStore = useSamples();
const { resetFilters, resetDataTable } = samplesStore;
const {
  handleHeadersReset,
  handleHeadersChange,
  setStateFromQueryParams,
  getQueryParams,
} = samplesStore;
const { solrSort, solrQuery, solrFilters, options, headers, resultsCount }
  = storeToRefs(samplesStore);
const { filters } = storeToRefs(samplesStore);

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
  intro: t("portal.sampleSearch.intro"),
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
}>("/sample", {
  key: "sample-search-locations",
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
                localities: { type: "terms", field: "locality_id_s", limit: 1 },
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
  refresh: refreshSamples,
} = await useSolrFetch<{
  response: { numFound: number; docs: any[] };
}>("/sample", {
  query: computed(() => ({
    json: {
      query: solrQuery.value,
      limit: options.value.itemsPerPage,
      offset: getOffset(options.value.page, options.value.itemsPerPage),
      filter: solrFilters.value,
      sort: solrSort.value,
      fields: FIELDS_SOLR_SAMPLE,
    },
  })),
  watch: false,
});

const currentView = computed(() => route.query.view === "image"
  ? "image"
  : "table");
interface GallerySample {
  id: string;
  number?: string;
  image?: string;
  image_count: number;
}

const { $apiFetch, $solrFetch } = useNuxtApp();
const { data: imageData, status: imageStatus, error: imageError, refresh: refreshImages } = await useAsyncData("sample-search-images", async () => {
  const { itemsPerPage, page } = options.value;
  const first = getOffset(page, itemsPerPage);
  const end = first + itemsPerPage;
  const showPhotos = currentView.value === "image";
  const query = solrQuery.value;
  const filter = [...solrFilters.value, "image_count:[1 TO *]"];
  const sort = [solrSort.value, "id_l asc"].filter(Boolean).join(", ");
  const slices: { sample: GallerySample; offset: number; limit: number; position: number }[] = [];
  let sampleOffset = 0;
  let photoOffset = 0;
  let total = 0;
  do {
    const result = await $solrFetch<{
      response: { docs: GallerySample[]; numFound: number };
      facets?: { total: number };
    }>("/sample", {
      query: {
        json: {
          query,
          filter,
          sort,
          fields: "id,number,image,image_count",
          limit: showPhotos ? 500 : 0,
          offset: sampleOffset,
          facet: sampleOffset === 0
            ? { total: "sum(image_count)" }
            : undefined,
        },
      },
    });
    if (sampleOffset === 0)
      total = result.facets?.total ?? 0;
    for (const sample of result.response.docs) {
      const next = photoOffset + sample.image_count;
      if (next > first && photoOffset < end) {
        slices.push({
          sample,
          offset: Math.max(0, first - photoOffset),
          limit: Math.min(next, end) - Math.max(photoOffset, first),
          position: sampleOffset,
        });
      }
      photoOffset = next;
      sampleOffset++;
    }
    if (!result.response.docs.length || sampleOffset >= result.response.numFound)
      break;
  } while (photoOffset < end);

  const photos: { sampleId: string; number?: string; filename: string; position: number }[] = [];
  for (let i = 0; i < slices.length; i += 8) {
    const batches = await Promise.all(slices.slice(i, i + 8).map(async ({ sample, offset, limit, position }) => {
      const filenames: string[] = [];
      if (sample.image_count === 1 && sample.image) {
        filenames.push(sample.image);
      }
      else {
        while (filenames.length < limit) {
          const result = await $apiFetch<{ results: { filename: string }[]; next: string | null }>(`/samples/${sample.id}/attachments/`, {
            query: {
              mime_type__content_type__istartswith: "image",
              fields: "id,filename",
              ordering: "id",
              offset: offset + filenames.length,
              limit: Math.min(100, limit - filenames.length),
            },
          });
          filenames.push(...result.results.map(item => item.filename));
          if (!result.results.length || !result.next)
            break;
        }
      }
      return filenames.map(filename => ({
        sampleId: sample.id,
        number: sample.number,
        filename,
        position,
      }));
    }));
    photos.push(...batches.flat());
  }
  return { total, photos };
});
const totalImages = computed(() => imageData.value?.total ?? 0);

function setResultView(view: "table" | "image") {
  router.push({
    query: {
      ...route.query,
      view: view === "image"
        ? view
        : undefined,
      hasImage: view === "image"
        ? "true"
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
    refreshSamples(),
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
  number: "sampleNumber",
  locality: "locality",
  depth: "depth",
  stratigraphy: "stratigraphyHierarchy",
  rock: "rockHierarchy",
  collector: "collector",
  institution: "institution",
  hasImage: "hasImage",
  hasCoordinates: "hasCoordinates",
  geometry: "map",
};
const selectionOptions = { query: solrQuery, filter: solrFilters };
const resolvedFilterNames = ref<Record<string, Record<string, string>>>({});
const labelHydrators = Object.fromEntries(Object.entries({
  locality: [
    "locality_id_s",
    { et: "locality", en: "locality_en" },
  ],
  institution: ["database_id_s", "acronym"],
  collector: ["collector_id_s", "collector"],
}).map(([key, fields]) => [key, useAutocomplete("/sample", {
  solrParams: selectionOptions,
  idField: fields[0] as string,
  nameField: fields[1] as string | { et: string; en: string },
}).hydrate]));
const hierarchyOptions = selectionOptions;
const hierarchyHydrators = {
  stratigraphy: useStratigraphyHierarchyFilter("/sample", { solrParams: hierarchyOptions, filter: filters.value.stratigraphy }).hydrate,
  rock: useRockHierarchyFilter("/sample", { solrParams: hierarchyOptions, filter: filters.value.rock }).hydrate,
};
const nameHydrators = {
  ...labelHydrators,
  ...hierarchyHydrators,
};
function filterValues(key: string) {
  const raw = route.query[key];
  const values = Array.isArray(raw)
    ? raw
    : [raw];
  const separator = ",";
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
  await Promise.allSettled(Object.entries(nameHydrators).map(async ([key, hydrate]) => {
    const values = filterValues(key);
    if (!values.length)
      return;
    const items = await hydrate(values);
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
  if (key === "hasImage")
    delete query.view;
  const remaining = listFilters.has(key)
    ? filterValues(key).filter(item => item !== value)
    : [];
  if (remaining.length) {
    query[key] = remaining.join(",");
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
      name: "sample-id",
      params: { id },
    },
    index + getOffset(options.value.page, options.value.itemsPerPage),
    "sample",
  );
}

const { exportData } = useExportSolr("/sample", {
  totalRows: computed(() => data.value?.response.numFound ?? 0),
  query: computed(() => ({
    query: solrQuery.value,
    filter: solrFilters.value,
    sort: solrSort.value,
    limit: options.value.itemsPerPage,
    offset: getOffset(options.value.page, options.value.itemsPerPage),
    fields: EXPORT_SOLR_SAMPLE,
  })),
});

useHead({
  title: t("sample.pageTitle"),
});
</script>

<template>
  <div class="specimen-search">
    <AppBar />
    <main class="specimen-search__main">
      <div class="portal-content-width pt-6 pb-8">
        <nav class="specimen-search__breadcrumbs" :aria-label="t('portal.common.breadcrumb')">
          <NuxtLink :to="localePath('/')">{{ $t('portal.common.home') }}</NuxtLink>
          <span aria-hidden="true">›</span><span>{{ $t('sample.pageTitle') }}</span>
        </nav>
        <section class="specimen-search__intro" aria-labelledby="samples-title">
          <div class="specimen-search__heading">
            <h1 id="samples-title">
              {{ $t('sample.pageTitle') }}
            </h1>
            <p>{{ text.intro }}</p>
          </div>
          <svg
            viewBox="22 12 376 128"
            class="mx-auto block h-24 w-full sm:h-32 lg:h-36"
            aria-hidden="true"
            focusable="false"
          >
            <g stroke-linecap="round" stroke-linejoin="round">
              <path
                d="M296 74q5-11 3-20t6-20m-6 22q-9-3-13-11m14 4q8-2 12-10"
                class="fill-none stroke-locality-bark"
                stroke-width="2.6"
              />
              <path d="M279 44q1-5 8-6 1-5 10-5-3 3-1 4-2 4-8 5-4 4-13 3Z" class="fill-locality-foliage" />
              <path d="M293 34q2-6 10-7 5-6 16-5l-4 3q7-1 10 2-7 4-15 4-8 5-17 3Z" class="fill-locality-pine" />
              <path d="M304 42q3-5 9-6 3-3 10-2l-3 2 6 1q-6 4-13 4-4 3-9 1Z" class="fill-locality-foliage" />
              <path d="m285 40 7-2m10-7 8-2m3 10 5-1" class="fill-none stroke-locality-needles" />
            </g>
            <path d="M29 96Q64 71 94 77T169 64Q203 49 238 68T316 69Q349 64 390 88Q353 100 303 101Z" class="fill-locality-hillside" />
            <path d="M45 109Q93 92 141 97T247 89Q313 85 375 104Q346 112 316 115T263 128Q187 139 103 124Z" class="fill-locality-water" />
            <g transform="translate(185 73) scale(1.28 1.44) translate(-193 -73)">
              <path d="M63 109L95 92L116 65L142 58L160 45L188 41L202 49L207 66L200 78L204 91L187 106L154 115L108 118Z" class="fill-locality-limestone" />
              <path d="M188 41L202 49L207 66L200 78L204 91L187 106L175 110L184 94L180 80L191 66Z" class="fill-locality-limestone-shadow" />
              <path d="M87 96L116 64L141 56L158 44L189 39L202 48L180 49L163 51L145 64L121 69Z" class="fill-locality-grass" />
              <g
                fill="none"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path d="M94 96Q120 88 135 73L159 67L176 58L192 55M84 105L116 95L142 81L162 76L183 65L204 62M103 111L132 102L153 91L176 86L191 78L199 77M142 110L164 101L184 97L198 89M149 72l-2 6m25 11-2 6m-43-4-3 5" class="stroke-locality-strata" />
              </g>
              <g class="fill-none stroke-locality-strata" stroke-linecap="round">
                <path d="M106 104q8-2 14-6m32-35 8-3m16 33 8-2m8-18 6-2" />
                <g transform="translate(149 86) rotate(-23)">
                  <path d="M-6-2q5-4 12 0-1 5-6 7-5-2-6-7Z" class="fill-locality-pebble-light" />
                  <path d="m-4-2 4 6m0-7v7m4-6-4 6" stroke-width=".7" />
                </g>
              </g>
            </g>
            <g fill="none" stroke-linecap="round">
              <path d="M304 109q14 1 24-2m-39 11 14-1m-147 7 21 1m159-18 7-1" class="stroke-locality-ripple" />
              <path d="M322 48q4-3 8 0 2-4 6-4m6-7q3-2 6 0 2-3 5-3" class="stroke-locality-birds" />
            </g>
            <g transform="translate(105 111) rotate(-12)">
              <rect
                x="-1.7"
                y="-35"
                width="3.4"
                height="35"
                rx=".5"
                class="fill-locality-reflection stroke-locality-bark"
                stroke-width=".7"
              />
              <path d="M-1.4-34h2.8v5h-2.8z M-1.4-24h2.8v5h-2.8z M-1.4-14h2.8v5h-2.8z M-1.4-4h2.8v4h-2.8z" class="fill-locality-marker" />
            </g>
            <g transform="translate(-8 0)" stroke-linejoin="round">
              <path d="m181 72 8-5 9 2-5 7-10 3Z" class="fill-locality-pebble-light" />
              <path d="m183 79 10-3 5-7-2 10-9 5Z" class="fill-locality-rock-shadow" />
              <path d="m184 75 5-3 5-1m-4 4-2 4" class="fill-none stroke-locality-strata" />
              <path d="m198 85 3-2 2 3-4 2Zm-4 7 3-2 1 4Z" class="fill-locality-pebble" />
              <path d="m165 110 7-9 10-2 8 7-11 7Z" class="fill-locality-limestone" />
              <path d="m165 110 14 3 11-7-3 8-12 3Z" class="fill-locality-rock-shadow" />
              <path d="m171 107 6-4 5-1m-2 8 5-3" class="fill-none stroke-locality-strata" />
              <path d="m188 114 6-5 6 2 2 4-9 3Z" class="fill-locality-pebble-light" />
              <path d="m188 114 6 1 6-4 2 4-9 3Z" class="fill-locality-pebble" />
            </g>
            <ellipse
              cx="227"
              cy="112"
              rx="26"
              ry="3"
              class="fill-locality-marker-shadow/30"
            />
            <path d="M229 86l12 1 5 17-5 5-13-13-8 12-9-1 10-19Z" class="fill-locality-bark" />
            <path d="m210 105 10 1-3 5-13 1q-2-4 6-7Zm29 1 7-4 5 4-5 5-8 1Z" class="fill-locality-marker" />
            <path d="M217 65q6-5 12 0l11 12 3 12-17 4-12-17Z" class="fill-locality-foliage" />
            <path d="M218 68l6 4-7 12-11 1-2-5 9-2Z" class="fill-locality-pine" />
            <path d="m205 80 4 3-4 4-5-3Z" class="fill-locality-limestone-shadow" />
            <path
              d="m199 74 6 17"
              fill="none"
              stroke-width="2.5"
              stroke-linecap="round"
              class="stroke-locality-bark"
            />
            <path d="m192 75 6-5 8-1 2 4-8 1Z" class="fill-locality-marker" />
            <path d="M214 54l10-2 2 9-5 6-6-3-1-4-3-1Z" class="fill-locality-limestone-shadow" />
            <path d="M208 56l5-3q0-9 7-9 7 0 9 10l-8 2Z" class="fill-locality-marker" />
            <path
              d="M225 65q5 6 6 16"
              class="fill-none stroke-locality-bark"
              stroke-width="2"
            />
            <path d="m226 79 9-2 3 8-10 3Z" class="fill-locality-pebble-light stroke-locality-bark" />
            <path d="m227 80 5 2 4-4" class="fill-none stroke-locality-bark" />
            <path d="m247 110 15-6 15 5-16 7Z" class="fill-locality-pebble-light" />
            <path d="m247 110 14 5 16-6-1 7-15 6-14-5Z" class="fill-locality-bark" />
            <path d="m251 110 4-3 5 1 1 4-6 1Zm10-2 4-2 5 2-2 3Z" class="fill-locality-limestone" />
            <path d="m265 114 5-2v4l-5 2Z" class="fill-locality-reflection" />
            <g
              transform="translate(299 118) rotate(-8)"
              stroke-linejoin="round"
              stroke-linecap="round"
            >
              <path d="m-20 1 11-9 12 3 8-2 12 7-11 9-12-5-8 3Z" class="fill-locality-pine" />
              <path
                d="m-18 0 10-7q6 0 11 3L-9 5Zm21-4q5-2 9-2l9 6-10 7Q5 3-8 5Z"
                class="fill-locality-reflection stroke-locality-pebble"
                stroke-width=".8"
              />
              <path
                d="m-11-2 5 1m-7 1 5 1m11-2 4-2 5 2m-11 2 5-2 5 2m-12 2 5-2 5 2"
                class="fill-none stroke-locality-strata"
                stroke-width=".9"
              />
              <path
                d="m17 7 11-6"
                class="stroke-locality-bark"
                stroke-width="2"
              />
              <path d="m14 9 2-3 2 2Z" class="fill-locality-pebble-light" />
            </g>
          </svg>
        </section>
        <UButton
          type="button"
          color="neutral"
          variant="ghost"
          class="mb-1 header-focus specimen-search__map-toggle text-portal-link"
          aria-controls="sample-results-map"
          :aria-expanded="mapOpen"
          @click="mapOpen = !mapOpen"
        >
          {{ mapOpen ? t('portal.specimenSearch.hideMap') : t('portal.specimenSearch.showMap') }}
        </UButton>
        <section
          v-if="mapOpen"
          id="sample-results-map"
          class="specimen-search__map"
          :aria-label="t('filters.map')"
        >
          <SpecimenResultsMap
            :locations="mapLocations"
            :query="solrQuery"
            :filters="solrFilters"
            :label="t('filters.map')"
            record-type="sample"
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
            id="sample-filters"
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
                aria-controls="sample-filters"
                :aria-expanded="filtersOpen"
                @click="filtersOpen = false"
              >
                {{ $t('common.hideFilters') }}
              </UButton>
            </div>
            <SearchFormSample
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
              aria-controls="sample-filters"
              :aria-expanded="filtersOpen"
              @click="filtersOpen = true"
            >
              {{ $t('common.showFilters') }}
            </UButton>
            <div class="specimen-search__toolbar">
              <h2>{{ text.results }} <span v-if="status === 'success'">({{ (currentView === 'image' ? totalImages : (data?.response.numFound ?? 0)).toLocaleString(locale) }})</span></h2>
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
                  aria-controls="sample-table-view"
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
                  aria-controls="sample-image-view"
                  @click="setResultView('image')"
                >
                  <svg
                    class="portal-view-icon"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  ><path :d="mdiImageMultipleOutline" /></svg>
                  <span>{{ $t('common.image') }}</span>
                  <span v-if="imageData" class="specimen-view-switch__count">{{ totalImages.toLocaleString(locale) }}</span>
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
                @click="() => refreshSamples()"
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
                <div
                  v-if="currentView === 'image'"
                  id="sample-image-view"
                  class="flex h-full flex-col gap-3"
                >
                  <p v-if="imageError" role="alert">
                    {{ text.failed }}
                    <UButton variant="ghost" @click="refreshImages()">
                      {{ text.retry }}
                    </UButton>
                  </p>
                  <p v-else-if="imageStatus === 'success' && !totalImages" role="status">
                    {{ text.empty }}
                  </p>
                  <div class="grid min-h-0 flex-1 auto-rows-min grid-cols-2 gap-3 overflow-auto p-2 lg:grid-cols-3" :aria-busy="imageStatus === 'pending'">
                    <NuxtLink
                      v-for="photo in imageData?.photos"
                      :key="`${photo.sampleId}-${photo.filename}`"
                      :to="localePath({ name: 'sample-id', params: { id: photo.sampleId } })"
                      class="overflow-hidden rounded-lg border border-portal-border text-portal-link"
                      @click="setSearchPosition({ name: 'sample-id', params: { id: photo.sampleId } }, photo.position, 'sample')"
                    >
                      <img
                        :src="imageSource(photo.filename)"
                        alt=""
                        loading="lazy"
                        class="aspect-[4/3] w-full object-cover"
                      >
                      <span class="block p-2 font-semibold">{{ photo.number || photo.sampleId }}</span>
                    </NuxtLink>
                  </div>
                  <PortalPagination
                    :options="options"
                    :count="totalImages"
                    :loading="imageStatus === 'pending'"
                    @update="handleDataTableUpdate({ options: $event })"
                  />
                </div>
                <div
                  v-else
                  id="sample-table-view"
                  class="h-full portal-search-table-fill"
                >
                  <DataTableSample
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
