<script setup lang="ts">
import isEmpty from "lodash/isEmpty";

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
  initOptions: DESCRIPTION.options,
  initHeaders: HEADERS_DESCRIPTION,
  syncQuery: !isEmbedded,
});
if (!isEmbedded)
  setStateFromQueryParams(route);

const { data, status, refresh } = await useApiFetch<GeoloogiaListResponse>(`/localities/${route.params.id}/locality-descriptions/`, {
  query: computed(() => ({
    limit: options.value.itemsPerPage,
    offset: getOffset(options.value.page, options.value.itemsPerPage),
    expand: "rock,stratigraphy,author,reference",
    ordering: sortBy.value,
    ...searchParams.value,
  })),
  transform: (res) => {
    return {
      ...res,
      results: res.results.map((item) => {
        return {
          ...item,
          canExpand:
            !isEmpty(item.description)
            || !!item?.rock?.name
            || !!item?.rock?.name_en
            || !!item.zero_level
            || !!item.author_free
            || !!item.reference
            || !!item.year
            || !!item.stratigraphy_free
            || !!item.remarks,
        };
      }),
    };
  },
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
const { exportData } = useExportApi(`/localities/${route.params.id}/locality-descriptions/`, {
  totalRows: computed(() => data.value?.count ?? 0),
  query: computed(() => ({
    limit: options.value.itemsPerPage,
    offset: getOffset(options.value.page, options.value.itemsPerPage),
    expand: "rock,stratigraphy,author,reference",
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
  <DataTableDescription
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
