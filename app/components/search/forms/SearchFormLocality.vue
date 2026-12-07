<script setup lang="ts">
import type { ComponentExposed } from "vue-component-type-helpers";
import { FilterInputAutocomplete } from "#components";

const emit = defineEmits<{
  update: [];
  reset: [];
  submit: [];
}>();

const { t } = useI18n();
const localitiesStore = useLocalities();
const { filters, query, solrQuery, solrFilters } = storeToRefs(localitiesStore);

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
const imagePresence = computed(() => {
  const [minimum, maximum] = filters.value.hasImage.value;
  if (minimum === 0 && maximum === 0)
    return "without";
  return minimum !== null
    ? "with"
    : "all";
});
const imagePresenceOptions = computed(() => [
  {
    label: t("filters.anyImage"),
    value: "all",
  },
  {
    label: t("filters.hasImage"),
    value: "with",
  },
  {
    label: t("filters.withoutImage"),
    value: "without",
  },
]);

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
function handleImagePresenceUpdate(value: string) {
  filters.value.hasImage.value = value === "with"
    ? [1, null]
    : value === "without"
      ? [0, 0]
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
    <p class="portal-filter-hint">
      {{ $t('portal.common.filtersApplyImmediately') }}
    </p>
    <UFormField :label="$t('filters.imagePresence')">
      <USelect
        :model-value="imagePresence"
        :items="imagePresenceOptions"
        color="neutral"
        class="w-full"
        :ui="{ base: 'portal-field-control', content: 'z-[1500]' }"
        @update:model-value="handleImagePresenceUpdate"
      />
    </UFormField>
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
