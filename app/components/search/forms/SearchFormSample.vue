<script setup lang="ts">
import type { ComponentExposed } from "vue-component-type-helpers";
import { FilterInputAutocomplete, FilterInputHierarchy } from "#components";

defineProps<{ imageView?: boolean }>();
const emit = defineEmits<{
  update: [];
  reset: [];
  submit: [];
}>();

const { t } = useI18n();

const samplesStore = useSamples();
const { filters, query, solrQuery, solrFilters } = storeToRefs(samplesStore);
const { suggest: suggestLocality, hydrate: hydrateLocality } = useAutocomplete(
  "/sample",
  {
    idField: "locality_id_s",
    nameField: { et: "locality", en: "locality_en" },
    filterExclude: "locality",
    solrParams: { query: solrQuery, filter: solrFilters },
  },
);
const { suggest: suggestCollector, hydrate: hydrateCollector }
  = useAutocomplete("/sample", {
    idField: "collector_id_s",
    nameField: "collector",
    filterExclude: "collector",
    solrParams: { query: solrQuery, filter: solrFilters },
  });
const { suggest: suggestInstitution, hydrate: hydrateInstitution }
  = useAutocomplete("/sample", {
    idField: "database_id_s",
    nameField: "acronym",
    filterExclude: "institution",
    solrParams: { query: solrQuery, filter: solrFilters },
  });

const { suggest: suggestStratigraphy, hydrate: hydrateStratigraphy, getChildren: getStratigraphyChildren } = useStratigraphyHierarchyFilter("/sample", {
  filterExclude: "stratigraphy",
  solrParams: { query: solrQuery, filter: solrFilters },
  filter: filters.value.stratigraphy,
});

const { suggest: suggestRock, hydrate: hydrateRock, getChildren: getRockChildren } = useRockHierarchyFilter("/sample", {
  filterExclude: "rock",
  solrParams: { query: solrQuery, filter: solrFilters },
  filter: filters.value.rock,
});

function handleReset() {
  emit("reset");
}

const filterLocality = ref<ComponentExposed<typeof FilterInputAutocomplete>>();
const filterStratigraphy = ref<ComponentExposed<typeof FilterInputHierarchy>>();
const filterRock = ref<ComponentExposed<typeof FilterInputHierarchy>>();
const filterCollector = ref<ComponentExposed<typeof FilterInputAutocomplete>>();
const filterInstitution = ref<ComponentExposed<typeof FilterInputAutocomplete>>();

const suggestionRefreshMap = computed(() => {
  return {
    locality: filterLocality.value?.refreshSuggestions,
    stratigraphy: filterStratigraphy.value?.refreshSuggestions,
    rock: filterRock.value?.refreshSuggestions,
    collector: filterCollector.value?.refreshSuggestions,
    institution: filterInstitution.value?.refreshSuggestions,
  };
});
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
    <UFormField
      :label="t('sample.pageTitle')"
      :description="t('portal.common.searchWithEnter')"
      class="mb-2 px-1"
      :ui="{ label: 'text-[13px] text-portal-text', description: 'text-xs text-portal-muted' }"
    >
      <UInput
        v-model="query"
        type="search"
        :placeholder="t('filters.sampleNumber')"
        color="neutral"
        class="w-full"
        :ui="{ base: 'min-h-11 rounded-portal-control ring-portal-border' }"
      />
    </UFormField>
    <UCheckbox
      :model-value="imageView || filters.hasImage.value"
      :disabled="imageView"
      :label="$t('filters.hasImage')"
      class="px-1 py-1.5"
      @update:model-value="filters.hasImage.value = !!$event; handleUpdate()"
    />
    <UCheckbox
      v-model="filters.hasCoordinates.value"
      :label="$t('filters.hasCoordinates')"
      class="px-1 py-1.5"
      @update:model-value="handleUpdate()"
    />
    <p class="portal-filter-hint">
      {{ t('portal.common.filtersApplyImmediately') }}
    </p>
    <USeparator />
    <div class="portal-filter-list">
      <FilterInputText
        v-model="filters.number.value"
        :title="$t('filters.sampleNumber')"
        value="number"
        @update:model-value="handleUpdate()"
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
      <FilterInputRange
        v-model="filters.depth.value"
        :title="$t('filters.depth')"
        value="depth"
        number-type="float"
        @update:model-value="handleUpdate()"
      />
      <FilterInputHierarchy
        ref="filterStratigraphy"
        v-model="filters.stratigraphy.value"
        root-value="1"
        :title="$t('filters.stratigraphyHierarchy')"
        :hydration-function="hydrateStratigraphy"
        :get-children="getStratigraphyChildren"
        :suggestion-function="suggestStratigraphy"
        value="stratigraphy"
        @update:model-value="handleUpdate('stratigraphy')"
      />
      <FilterInputHierarchy
        ref="filterRock"
        v-model="filters.rock.value"
        root-value=""
        :title="$t('filters.rockHierarchy')"
        :hydration-function="hydrateRock"
        :get-children="getRockChildren"
        :suggestion-function="suggestRock"
        value="rock"
        @update:model-value="handleUpdate('rock')"
      />
      <FilterInputAutocomplete
        ref="filterCollector"
        v-model="filters.collector.value"
        :title="$t('filters.collector')"
        :query-function="suggestCollector"
        :hydration-function="hydrateCollector"
        value="collector"
        @update:model-value="handleUpdate('collector')"
      />
      <FilterInputAutocomplete
        ref="filterInstitution"
        v-model="filters.institution.value"
        :title="$t('filters.institution')"
        :query-function="suggestInstitution"
        :hydration-function="hydrateInstitution"
        :per-page="-1"
        value="institution"
        @update:model-value="handleUpdate('institution')"
      />
    </div>
    <div class="portal-filter-actions">
      <UButton
        color="neutral"
        variant="outline"
        class="portal-filter-clear"
        @click="handleReset"
      >
        {{ $t('common.resetSearch') }}
      </UButton><UButton type="submit" class="portal-filter-submit">
        {{ $t('common.searchCommand') }}
      </UButton>
    </div>
  </form>
</template>
