<script setup lang="ts">
import { FIELDS_SOLR_SAMPLE } from "~/constants";

const route = useRoute();
const isEmbedded = useRouteBaseName()(route) === "locality-id";
const {
  options,
  solrQuery,
  handleUpdate,
  headers,
  handleHeadersReset,
  handleHeadersChange,
  solrSort,
  setStateFromQueryParams,
} = useDataTable({
  initOptions: SAMPLE.options,
  initHeaders: HEADERS_SAMPLE,
  syncQuery: !isEmbedded,
});
if (!isEmbedded)
  setStateFromQueryParams(route);

const { data, status, refresh } = await useSolrFetch<{
  response: { numFound: number; docs: any[] };
}>("/sample", {
  query: computed(() => ({
    json: {
      query: solrQuery.value,
      limit: options.value.itemsPerPage,
      offset: getOffset(options.value.page, options.value.itemsPerPage),
      filter: `locality_id:${route.params.id}`,
      sort: solrSort.value,
      fields: FIELDS_SOLR_SAMPLE,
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

const { exportData } = useExportSolr("/sample", {
  totalRows: computed(() => data.value?.response.numFound ?? 0),
  query: computed(() => ({
    query: solrQuery.value,
    filter: `locality_id:${route.params.id}`,
    sort: solrSort.value,
    limit: options.value.itemsPerPage,
    offset: getOffset(options.value.page, options.value.itemsPerPage),
  })),
});
const sampleImageFunction = useSampleImageFunction();
</script>

<template>
  <PortalLoadError
    v-if="status === 'error'"
    :message="$t('portal.specimenSearch.failed')"
    @retry="refresh()"
  />
  <DataTableSample
    v-else
    modern
    :items="data?.response.docs ?? []"
    :count="data?.response.numFound ?? 0"
    :options="options"
    :headers="headers"
    :is-loading="status === 'pending'"
    :export-func="exportData"
    :image-func="sampleImageFunction"
    @update="handleUpdate"
    @change:headers="handleHeadersChange"
    @reset:headers="handleHeadersReset(options)"
  />
</template>
