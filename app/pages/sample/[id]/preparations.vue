<script setup lang="ts">
const route = useRoute();
const isEmbedded = useRouteBaseName()(route) === "sample-id";
const {
  options,
  handleUpdate,
  solrQuery,
  headers,
  handleHeadersReset,
  handleHeadersChange,
  solrSort,
  setStateFromQueryParams,
} = useDataTable({
  syncQuery: !isEmbedded,
  initOptions: PREPARATION.options,
  initHeaders: HEADERS_PREPARATION,
});

if (!isEmbedded)
  setStateFromQueryParams(route);

const { data, status, refresh } = await useSolrFetch("/preparation", {
  query: computed(() => ({
    json: {
      query: solrQuery.value,
      limit: options.value.itemsPerPage,
      offset: getOffset(options.value.page, options.value.itemsPerPage),
      filter: `sample_id:${route.params.id}`,
      sort: solrSort.value,
    },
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

const { exportData } = useExportSolr("/preparation", {
  totalRows: computed(() => data.value?.response.numFound ?? 0),
  query: computed(() => ({
    query: solrQuery.value,
    filter: `sample_id:${route.params.id}`,
    sort: solrSort.value,
    limit: options.value.itemsPerPage,
    offset: getOffset(options.value.page, options.value.itemsPerPage),
    fields: EXPORT_SOLR_PREPARATION,
  })),
});
</script>

<template>
  <PortalLoadError
    v-if="status === 'error'"
    :message="$t('portal.specimenSearch.failed')"
    @retry="refresh()"
  />
  <DataTablePreparation
    v-else
    :modern="isEmbedded"
    :items="data?.response.docs ?? []"
    :count="data?.response.numFound ?? 0"
    :options="options"
    :headers="headers"
    :is-loading="status === 'pending'"
    :export-func="exportData"
    @update="handleUpdate"
    @change:headers="handleHeadersChange"
    @reset:headers="handleHeadersReset(options)"
  />
</template>
