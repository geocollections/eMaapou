<script setup lang="ts">
const route = useRoute();
const isEmbedded = useRouteBaseName()(route) === "locality-id";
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
  initOptions: LOCALITY_REFERENCE.options,
  initHeaders: HEADERS_LOCALITY_REFERENCE,
  syncQuery: !isEmbedded,
});
if (!isEmbedded)
  setStateFromQueryParams(route);

const { data, status, refresh } = await useApiFetch<GeoloogiaListResponse>(`/localities/${route.params.id}/locality-references/`, {
  query: computed(() => ({
    limit: options.value.itemsPerPage,
    offset: getOffset(options.value.page, options.value.itemsPerPage),
    expand: "reference",
    ordering: sortBy.value ?? "-reference__year",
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

const { exportData } = useExportApi(`/localities/${route.params.id}/locality-references/`, {
  totalRows: computed(() => data.value?.count ?? 0),
  query: computed(() => ({
    limit: options.value.itemsPerPage,
    offset: getOffset(options.value.page, options.value.itemsPerPage),
    expand: "reference",
    ordering: sortBy.value ?? "-reference__year",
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
  <DataTableLocalityReference
    v-else
    modern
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
