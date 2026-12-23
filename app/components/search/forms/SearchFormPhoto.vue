<script setup lang="ts">
import type { ComponentExposed } from "vue-component-type-helpers";
import { FilterInputAutocomplete } from "#components";

const emit = defineEmits<{
  update: [];
  reset: [];
  submit: [];
}>();

const photosStore = usePhotos();
const { filters, query, solrQuery, solrFilters } = storeToRefs(photosStore);
const allSolrFilters = computed(() => {
  return [...solrFilters.value, "imageset_id:[* TO *]"];
});

const { suggest: suggestLocality, hydrate: hydrateLocality } = useAutocomplete(
  "/attachment",
  {
    idField: "locality_id_s",
    nameField: { et: "locality", en: "locality_en" },
    filterExclude: "locality",
    solrParams: { query: solrQuery, filter: allSolrFilters },
  },
);
const { suggest: suggestCountry, hydrate: hydrateCountry } = useAutocomplete(
  "/attachment",
  {
    idField: "country_id_s",
    nameField: { et: "country", en: "country_en" },
    filterExclude: "country",
    solrParams: { query: solrQuery, filter: allSolrFilters },
  },
);

const { suggest: suggestInstitution, hydrate: hydrateInstitution }
  = useAutocomplete("/attachment", {
    idField: "database_id_s",
    nameField: "acronym",
    filterExclude: "institution",
    solrParams: { query: solrQuery, filter: allSolrFilters },
  });
const { suggest: suggestAuthor, hydrate: hydrateAuthor }
  = useAutocomplete("/attachment", {
    idField: "author_id_s",
    nameField: "agent",
    filterExclude: "author",
    solrParams: { query: solrQuery, filter: allSolrFilters },
  });

const filterCountry = ref<ComponentExposed<typeof FilterInputAutocomplete>>();
const filterLocality = ref<ComponentExposed<typeof FilterInputAutocomplete>>();
const filterInstitution = ref<ComponentExposed<typeof FilterInputAutocomplete>>();
const filterAuthor = ref<ComponentExposed<typeof FilterInputAutocomplete>>();

function selectedName(key: string, value: string) {
  const fields = {
    author: filterAuthor.value,
    country: filterCountry.value,
    locality: filterLocality.value,
    institution: filterInstitution.value,
  };
  return fields[key as keyof typeof fields]?.selectedItems.find(item => String(item.id) === value)?.name;
}

defineExpose({ selectedName });

const suggestionRefreshMap = computed(() => ({
  country: filterCountry.value?.refreshSuggestions,
  locality: filterLocality.value?.refreshSuggestions,
  institution: filterInstitution.value?.refreshSuggestions,
  author: filterAuthor.value?.refreshSuggestions,
}));

const scheduleUpdate = useDebounceFn(() => handleUpdate(), 400);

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
</script>

<template>
  <form class="portal-filter-form" @submit.prevent="handleSubmit">
    <UFormField :label="$t('photo.pageTitle')" class="mb-2 px-1">
      <UInput
        v-model="query"
        :maxlength="256"
        type="search"
        class="portal-full-field"
        :placeholder="$t('common.searchAlt')"
        @update:model-value="scheduleUpdate()"
      />
    </UFormField>
    <UButton
      type="button"
      variant="ghost"
      color="neutral"
      @click="handleReset"
    >
      {{ $t('portal.common.clearAll') }}
    </UButton>
    <USeparator />
    <div class="portal-filter-list">
      <PhotoTextFilter
        v-model="filters.title.value"
        :title="$t('filters.title')"
        @update:model-value="scheduleUpdate()"
      />
      <FilterInputAutocomplete
        ref="filterAuthor"
        v-model="filters.author.value"
        initially-open
        :title="$t('filters.author')"
        :query-function="suggestAuthor"
        :hydration-function="hydrateAuthor"
        value="author"
        @update:model-value="handleUpdate('author')"
      />
      <PhotoTextFilter
        v-model="filters.authorText.value"
        :title="$t('filters.authorText')"
        @update:model-value="scheduleUpdate()"
      />
      <FilterInputDate
        v-model="filters.date.value"
        :title="$t('filters.date')"
        value="date"
        @update:model-value="handleUpdate()"
      />
      <PhotoTextFilter
        v-model="filters.dateText.value"
        :title="$t('filters.dateText')"
        @update:model-value="scheduleUpdate()"
      />
      <PhotoTextFilter
        v-model="filters.description.value"
        :title="$t('filters.description')"
        @update:model-value="scheduleUpdate()"
      />
      <PhotoTextFilter
        v-model="filters.tags.value"
        :title="$t('filters.tags')"
        @update:model-value="scheduleUpdate()"
      />
      <PhotoTextFilter
        v-model="filters.people.value"
        :title="$t('filters.people')"
        @update:model-value="scheduleUpdate()"
      />
      <FilterInputAutocomplete
        ref="filterCountry"
        v-model="filters.country.value"
        :title="$t('filters.country')"
        :query-function="suggestCountry"
        :hydration-function="hydrateCountry"
        value="country"
        @update:model-value="handleUpdate('country')"
      />
      <FilterInputAutocomplete
        ref="filterLocality"
        v-model="filters.locality.value"
        :title="$t('filters.locality')"
        :query-function="suggestLocality"
        :hydration-function="hydrateLocality"
        value="locality"
        @update:model-value="handleUpdate('locality')"
      />
      <PhotoTextFilter
        v-model="filters.place.value"
        :title="$t('filters.place')"
        @update:model-value="scheduleUpdate()"
      />
      <PhotoTextFilter
        v-model="filters.number.value"
        :title="$t('filters.number')"
        @update:model-value="scheduleUpdate()"
      />
      <FilterInputRange
        v-model="filters.size.value"
        positive-integers
        :title="$t('filters.imageSize')"
        value="imageSize"
        @update:model-value="scheduleUpdate()"
      />
      <FilterInputAutocomplete
        ref="filterInstitution"
        v-model="filters.institution.value"
        :title="$t('filters.institution')"
        :query-function="suggestInstitution"
        :hydration-function="hydrateInstitution"
        value="institution"
        @update:model-value="handleUpdate('institution')"
      />
    </div>
  </form>
</template>
