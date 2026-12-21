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
          <SampleIllustration class="mx-auto block h-24 w-full sm:h-32 lg:h-36" />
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
