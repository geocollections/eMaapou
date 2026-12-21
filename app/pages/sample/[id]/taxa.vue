<script setup lang="ts">
const route = useRoute();
const isEmbedded = useRouteBaseName()(route) === "sample-id";
const {
  options,
  handleUpdate,
  headers,
  handleHeadersReset,
  handleHeadersChange,
  sortBy,
  searchParams,
  setStateFromQueryParams,
} = useDataTableGeoloogiaApi({
  syncQuery: !isEmbedded,
  initOptions: TAXON_LIST.options,
  initHeaders: HEADERS_TAXON_LIST,
});

if (!isEmbedded)
  setStateFromQueryParams(route);

const { data, status, refresh } = await useApiFetch<GeoloogiaListResponse>(`/samples/${route.params.id}/sample-taxa/`, {
  query: computed(() => ({
    limit: options.value.itemsPerPage,
    offset: getOffset(options.value.page, options.value.itemsPerPage),
    expand: "taxon",
    ordering: sortBy.value,
    ...searchParams.value,
  })),
  watch: isEmbedded ? undefined : false,
});

if (!isEmbedded) {
  watch(() => route.fullPath, async (toPath, fromPath) => {
    if (toPath === fromPath)
      return;

    setStateFromQueryParams(route);
    await refresh();
  });
}

const { exportData } = useExportApi(`/samples/${route.params.id}/sample-taxa/`, {
  totalRows: computed(() => data.value?.count ?? 0),
  query: computed(() => ({
    limit: options.value.itemsPerPage,
    offset: getOffset(options.value.page, options.value.itemsPerPage),
    expand: "taxon",
    ordering: sortBy.value,
    ...searchParams.value,
  })),
});
</script>

<template>
  <PortalLoadError
    v-if="status === 'error'"
    :message="$t('portal.specimenSearch.failed')"
    @retry="refresh()"
  />
  <DataTableTaxonList
    v-else
    :modern="isEmbedded"
    :items="data?.results ?? []"
    :count="data?.count ?? 0"
    :options="options"
    :headers="headers"
    :is-loading="status === 'pending'"
    :export-func="exportData"
    :export-types="['csv']"
    @update="handleUpdate"
    @change:headers="handleHeadersChange"
    @reset:headers="handleHeadersReset(options)"
  />
</template>
