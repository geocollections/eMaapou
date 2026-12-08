<script setup lang="ts">
import type { ComponentExposed } from "vue-component-type-helpers";
import { FilterInputAutocomplete } from "#components";

defineProps<{ imageView?: boolean }>();

const emit = defineEmits<{
  update: [];
  reset: [];
  submit: [];
}>();

const localitiesStore = useLocalities();
const { filters, hasGraphs, query, solrQuery, solrFilters } = storeToRefs(localitiesStore);

const { suggest: suggestCountry, hydrate: hydrateCountry } = useAutocomplete(
  "/locality",
  {
    idField: "country_id_s",
    nameField: { et: "country", en: "country_en" },
    filterExclude: "country",
    solrParams: { query: solrQuery, filter: solrFilters },
    primary: "name",
  },
);
const { suggest: suggestReference, hydrate: hydrateReference }
  = useAutocompleteReference("/locality", {
    field: "locality_references_kws",
    filterExclude: "references",
    solrParams: { query: solrQuery, filter: solrFilters },
    containsParser: removeNonAlphanumeric,
  });

const filterCountry = ref<ComponentExposed<typeof FilterInputAutocomplete>>();
const filterReferences = ref<ComponentExposed<typeof FilterInputAutocomplete>>();
const suggestionRefreshMap = computed(() => ({
  country: filterCountry.value?.refreshSuggestions,
  reference: filterReferences.value?.refreshSuggestions,
}));

function handleReset() {
  emit("reset");
}
function handleUpdate(excludeKey?: keyof typeof suggestionRefreshMap.value) {
  nextTick(() => {
    refreshSuggestionFilters(suggestionRefreshMap.value, excludeKey);
    emit("update");
  });
}
function handleSubmit() {
  nextTick(() => {
    refreshSuggestionFilters(suggestionRefreshMap.value);
    emit("submit");
  });
}
function handleHasImageUpdate(checked: boolean) {
  filters.value.hasImage.value = checked
    ? [1, null]
    : [null, null];
  handleUpdate();
}
</script>

<template>
  <form class="portal-filter-form" @submit.prevent="handleSubmit">
    <UFormField
      :label="$t('locality.pageTitle')"
      :description="$t('portal.common.searchWithEnter')"
      class="mb-2 px-1"
      :ui="{ label: 'text-[13px] text-portal-text', description: 'text-xs text-portal-muted' }"
    >
      <UInput
        v-model="query"
        type="search"
        :placeholder="$t('common.searchAlt')"
        color="neutral"
        class="w-full"
        :ui="{ base: 'min-h-11 rounded-portal-control ring-portal-border' }"
      />
    </UFormField>
    <UCheckbox
      :disabled="imageView"
      :model-value="imageView || (filters.hasImage.value[0] ?? 0) > 0"
      :label="$t('filters.hasImage')"
      class="px-1 py-1.5"
      @update:model-value="handleHasImageUpdate(!!$event)"
    />
    <UCheckbox
      v-model="hasGraphs"
      :label="$t('filters.hasGraphs')"
      class="px-1 py-1.5"
      @update:model-value="handleUpdate()"
    />
    <p class="portal-filter-hint">
      {{ $t('portal.common.filtersApplyImmediately') }}
    </p>
    <USeparator />
    <div class="portal-filter-list">
      <FilterInputText
        v-model="filters.name.value"
        :title="$t('filters.localityName')"
        value="name"
        @update:model-value="handleUpdate()"
      />
      <FilterInputAutocomplete
        ref="filterCountry"
        v-model="filters.country.value"
        :title="$t('filters.country')"
        :query-function="suggestCountry"
        :hydration-function="hydrateCountry"
        initially-open
        value="country"
        @update:model-value="handleUpdate('country')"
      />
      <FilterInputRange
        v-model="filters.stratigraphyAge.value"
        :title="$t('filters.stratigraphyAge')"
        value="stratigraphyAge"
        @update:model-value="handleUpdate()"
      />
      <FilterInputAutocomplete
        ref="filterReferences"
        v-model="filters.reference.value"
        :title="$t('filters.reference')"
        :query-function="suggestReference"
        :hydration-function="hydrateReference"
        initially-open
        value="reference"
        @update:model-value="handleUpdate('reference')"
      />
    </div>
    <div class="portal-filter-actions">
      <UButton
        type="button"
        color="neutral"
        variant="outline"
        class="portal-filter-clear"
        @click="handleReset"
      >
        {{ $t('common.resetSearch') }}
      </UButton>
      <UButton type="submit" class="portal-filter-submit">
        {{ $t('common.searchCommand') }}
      </UButton>
    </div>
  </form>
</template>
