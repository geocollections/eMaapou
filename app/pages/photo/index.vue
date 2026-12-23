<script setup lang="ts">
import type { MapLocation } from "~/types/map";
import { FIELDS_SOLR_PHOTO } from "~/constants";

definePageMeta({ layout: false });

const photosStore = usePhotos();
const {
  handleHeadersReset,
  handleHeadersChange,
  setStateFromQueryParams,
  getQueryParams,
  resetFilters,
  resetDataTable,
} = photosStore;
const {
  solrSort,
  solrQuery,
  solrFilters,
  options,
  headers,
  resultsCount,
  currentView,
  filters,
} = storeToRefs(photosStore);

const route = useRoute();

setStateFromQueryParams(route);

const photoFilters = computed(() => [...solrFilters.value, "imageset_id:[* TO *]"]);
const photoSort = computed(() => solrSort.value || "date_created desc, id_l desc");
const mapOpen = ref(true);

interface LocalityCoordinateBucket {
  val: number;
  count: number;
  localities?: { buckets?: { val: string; count: number }[] };
  names?: { buckets?: { val: string }[] };
  namesEn?: { buckets?: { val: string }[] };
}

const { data: mapData, status: mapStatus, refresh: refreshMap } = await useSolrFetch<{
  facets?: { locations?: { buckets?: { val: number; longitudes?: { buckets?: LocalityCoordinateBucket[] } }[] } };
}>("/attachment", {
  key: "photo-search-locations",
  server: false,
  query: computed(() => ({
    json: {
      query: solrQuery.value,
      filter: [
        ...photoFilters.value,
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
  refresh: refreshPhotos,
} = await useSolrFetch<{
  response: { numFound: number; docs: any[] };
}>("/attachment", {
  query: computed(() => ({
    json: {
      query: solrQuery.value,
      limit: options.value.itemsPerPage,
      offset: getOffset(options.value.page, options.value.itemsPerPage),
      filter: photoFilters.value,
      sort: photoSort.value,
      fields: FIELDS_SOLR_PHOTO,
    },
  })),
  watch: false,
});

watch(() => route.fullPath, async (toPath, fromPath) => {
  if (toPath === fromPath)
    return;

  setStateFromQueryParams(route);
  await Promise.all([
    refreshPhotos(),
    refreshMap(),
  ]);
}, { deep: true });

const router = useRouter();
function setQueryParamsFromState() {
  router.push({
    query: {
      ...getQueryParams(),
    },
  });
}

watch(currentView, () => {
  setQueryParamsFromState();
});

async function handleUpdate() {
  options.value.page = 1;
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

const { t, locale } = useI18n();
const localePath = useLocalePath();
const compact = useMediaQuery("(max-width: 700px)");
const filtersOpen = ref(true);
watch(compact, (value) => {
  filtersOpen.value = !value;
}, { immediate: true });

const photoForm = useTemplateRef<{ selectedName: (key: string, value: string) => string | undefined }>("photoForm");

function appliedValues(key: string) {
  const raw = route.query[key];
  if (typeof raw !== "string" || !raw)
    return [];
  const type = filters.value[key as keyof typeof filters.value]?.type;
  return type === "idList" || type === "textList"
    ? raw.split(",").filter(Boolean)
    : [raw];
}

const activeFilters = computed(() => [
  "q",
  ...Object.keys(filters.value),
].flatMap((key) => {
  const labelKey = key === "size"
    ? "imageSize"
    : key === "geometry"
      ? "map"
      : key;
  const label = key === "q"
    ? t("portal.common.search")
    : t(`filters.${labelKey}`);
  return appliedValues(key).map((value) => {
    let name = photoForm.value?.selectedName(key, value) || value;
    if (key === "geometry")
      name = "";
    if (key === "size" || key === "date") {
      name = value.split(key === "date"
        ? "~"
        : "-").join(" – ");
    }
    return {
      key,
      value,
      caption: name
        ? `${label}: ${name}`
        : label,
    };
  });
}));

function removeFilter(key: string, value: string) {
  const query: typeof route.query = { ...route.query, page: "1" };
  const remaining = appliedValues(key).filter(item => item !== value);
  if (remaining.length)
    query[key] = remaining.join(",");
  else
    delete query[key];
  router.push({ query });
}

const copyStatus = ref("");
async function copySearchLink() {
  try {
    await navigator.clipboard.writeText(window.location.href);
    copyStatus.value = t("portal.specimenSearch.copied");
  }
  catch {
    copyStatus.value = t("portal.specimenSearch.copyError");
  }
}
watch(() => data.value?.response.numFound, (count) => {
  resultsCount.value = count ?? 0;
}, { immediate: true });

const { exportData } = useExportSolr("/attachment", {
  totalRows: computed(() => data.value?.response.numFound ?? 0),
  query: computed(() => ({
    query: solrQuery.value,
    filter: photoFilters.value,
    sort: photoSort.value,
    limit: options.value.itemsPerPage,
    offset: getOffset(options.value.page, options.value.itemsPerPage),
    fields: EXPORT_SOLR_PHOTO,
  })),
});

useHead({
  title: t("photo.pageTitle"),
});
</script>

<template>
  <div class="specimen-search">
    <AppBar />
    <main class="specimen-search__main">
      <div class="portal-content-width pt-6 pb-8">
        <nav class="specimen-search__breadcrumbs" :aria-label="t('portal.common.breadcrumb')">
          <NuxtLink :to="localePath('/')">{{ t('portal.common.home') }}</NuxtLink>
          <span aria-hidden="true">›</span><span>{{ t('photo.pageTitle') }}</span>
        </nav>
        <section class="specimen-search__intro">
          <div class="specimen-search__heading">
            <h1>{{ t('photo.pageTitle') }}</h1>
            <p>{{ t('photo.searchIntro') }}</p>
          </div>
          <svg
            viewBox="0 0 420 150"
            class="mx-auto h-24 w-full md:h-36"
            aria-hidden="true"
            focusable="false"
          >
            <ellipse
              cx="215"
              cy="126"
              rx="149"
              ry="9"
              class="fill-locality-hillside/60"
            />
            <g
              stroke-linejoin="round"
              stroke-linecap="round"
              class="stroke-locality-bark"
            >
              <g transform="rotate(8 275 81)">
                <path d="M206 31h133v90H206z" class="fill-locality-limestone" />
                <path d="M212 37h121v70H212z" class="fill-locality-reflection" />
                <path d="m212 80 37-14 19 2 25-18 40-7v35l-45 8-24 13-27-2-25 7z" class="fill-locality-pebble-light" />
                <path d="m213 86 37-13 18 2 26-18 38-7m-108 43 29-10 15 1 32-19 32-8" class="fill-none stroke-locality-strata" />
                <path d="m212 101 31-9 24 2 28-13 38-7v33H212z" class="fill-locality-ripple" />
              </g>
              <g transform="rotate(-6 158 85)">
                <rect
                  x="83"
                  y="58"
                  width="130"
                  height="66"
                  rx="7"
                  class="fill-locality-pine"
                />
                <path d="M84 75V61q0-5 6-5h28l9-13h34l12 13h33q7 0 7 7v12Z" class="fill-locality-pebble-light" />
                <rect
                  x="92"
                  y="50"
                  width="18"
                  height="6"
                  rx="2"
                  class="fill-locality-limestone-shadow"
                />
                <path d="m129 53 4-6h21l5 6z" class="fill-locality-bark" />
                <rect
                  x="182"
                  y="61"
                  width="19"
                  height="8"
                  rx="2"
                  class="fill-locality-reflection"
                />
                <circle
                  cx="148"
                  cy="90"
                  r="31"
                  class="fill-locality-limestone"
                />
                <circle
                  cx="148"
                  cy="90"
                  r="26"
                  class="fill-locality-rock-shadow"
                />
                <circle
                  cx="148"
                  cy="90"
                  r="20"
                  class="fill-locality-pine"
                />
                <circle
                  cx="148"
                  cy="90"
                  r="13"
                  class="fill-locality-bark"
                />
                <path
                  d="M136 88q2-9 10-10m4 24q9-2 11-11"
                  class="fill-none stroke-locality-reflection"
                  stroke-width="2"
                />
                <path d="M88 115h27m66 0h26" class="fill-none stroke-locality-strata" />
              </g>
            </g>
          </svg>
        </section>
        <UButton
          type="button"
          color="neutral"
          variant="ghost"
          class="mb-1 header-focus specimen-search__map-toggle text-portal-link"
          aria-controls="photo-results-map"
          :aria-expanded="mapOpen"
          @click="mapOpen = !mapOpen"
        >
          {{ mapOpen ? t('portal.specimenSearch.hideMap') : t('portal.specimenSearch.showMap') }}
        </UButton>
        <section
          v-if="mapOpen"
          id="photo-results-map"
          class="specimen-search__map"
          :aria-label="t('filters.map')"
        >
          <SpecimenResultsMap
            :locations="mapLocations"
            :query="solrQuery"
            :filters="photoFilters"
            :label="t('filters.map')"
            record-type="photo"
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
            id="photo-filters"
            class="specimen-search__filters"
          >
            <div class="specimen-search__filter-heading">
              <h2>{{ t('portal.common.filters') }}</h2>
              <UButton
                variant="ghost"
                color="neutral"
                aria-controls="photo-filters"
                :aria-expanded="filtersOpen"
                @click="filtersOpen = false"
              >
                {{ t('common.hideFilters') }}
              </UButton>
            </div>
            <SearchFormPhoto
              ref="photoForm"
              @update="handleUpdate"
              @submit="handleUpdate"
              @reset="handleReset"
            />
          </aside>
          <section class="specimen-search__results">
            <UButton
              v-if="!filtersOpen"
              variant="ghost"
              color="neutral"
              aria-controls="photo-filters"
              :aria-expanded="filtersOpen"
              @click="filtersOpen = true"
            >
              {{ t('common.showFilters') }}
            </UButton>
            <div class="specimen-search__toolbar">
              <h2>{{ t('portal.common.searchResults') }} <span v-if="status === 'success'">({{ resultsCount.toLocaleString(locale) }})</span></h2>
              <UButton
                variant="ghost"
                color="neutral"
                @click="copySearchLink"
              >
                {{ t('portal.specimenSearch.copy') }}
              </UButton>
              <span role="status">{{ copyStatus }}</span>
            </div>
            <div
              v-if="activeFilters.length"
              class="specimen-search__chips"
              role="group"
              :aria-label="t('portal.common.activeFilters')"
            >
              <span>{{ t('portal.common.activeFilters') }}:</span>
              <UButton
                v-for="filter in activeFilters"
                :key="`${filter.key}:${filter.value}`"
                type="button"
                color="neutral"
                variant="ghost"
                :aria-label="`${t('portal.common.removeFilter')}: ${filter.caption}`"
                @click="removeFilter(filter.key, filter.value)"
              >
                <span>{{ filter.caption }}</span><UIcon name="i-lucide-x" class="portal-filter-chip-close" />
              </UButton>
              <UButton
                type="button"
                color="neutral"
                variant="ghost"
                class="specimen-search__clear"
                @click="handleReset"
              >
                {{ t('portal.common.clearAll') }}
              </UButton>
            </div>
            <div class="specimen-results-toolbar">
              <div
                class="specimen-view-switch"
                role="group"
                :aria-label="t('portal.specimenSearch.resultsView')"
              >
                <UButton
                  v-for="view in (['table', 'image'] as const)"
                  :key="view"
                  variant="ghost"
                  color="neutral"
                  class="portal-view-button"
                  :class="currentView === view ? 'portal-view-active' : 'portal-view-inactive'"
                  :aria-pressed="currentView === view"
                  :icon="view === 'table' ? 'i-lucide-table' : 'i-lucide-images'"
                  @click="currentView = view"
                >
                  {{ t(`common.${view}`) }}
                </UButton>
              </div>
            </div>
            <PortalLoadError
              v-if="status === 'error'"
              :message="t('portal.specimenSearch.failed')"
              @retry="refreshPhotos()"
            />
            <ClientOnly v-else>
              <DataTablePhoto
                v-if="currentView === 'table'"
                modern
                :show-search="false"
                :items="data?.response.docs ?? []"
                :count="resultsCount"
                :headers="headers"
                :options="options"
                :is-loading="status === 'pending'"
                :export-func="exportData"
                @update="handleDataTableUpdate"
                @change:headers="handleHeadersChange"
                @reset:headers="handleHeadersReset(options)"
              />
              <ImageView
                v-else
                :loading="status === 'pending'"
                :items="data?.response.docs ?? []"
                :count="resultsCount"
                :options="options"
                @update="handleDataTableUpdate"
              />
            </ClientOnly>
          </section>
        </div>
      </div>
    </main>
    <AppFooter />
  </div>
</template>
