<script setup lang="ts">
import type { ComponentExposed } from "vue-component-type-helpers";
import debounce from "lodash/debounce";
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

const numberOpen = ref(false);
const depthOpen = ref(false);
const numberDraft = ref(filters.value.number.value.join(", "));
const depthDraft = ref(filters.value.depth.value.map(value => String(value ?? "")));
const scheduleUpdate = debounce(() => handleUpdate(), 400);
onBeforeUnmount(() => scheduleUpdate.cancel());

function sampleNumbers(text: string) {
  return [
    ...new Set(text.split(",").map(value => value.trim()).filter(Boolean)),
  ];
}
function updateNumbers(text: string) {
  numberDraft.value = text;
  filters.value.number.value = sampleNumbers(text);
  scheduleUpdate();
}
watch(() => filters.value.number.value.join(","), (numbers) => {
  if (sampleNumbers(numberDraft.value).join(",") !== numbers)
    numberDraft.value = filters.value.number.value.join(", ");
});

function parseDepth(text: string) {
  if (!text.trim())
    return null;
  const normalized = text.trim().replace(",", ".");
  return /^(?:\d+(?:\.\d+)?|\.\d+)$/.test(normalized)
    ? Number(normalized)
    : Number.NaN;
}
const depthError = computed(() => {
  const [min, max] = depthDraft.value.map(parseDepth);
  if ([min, max].some(value => value != null && !Number.isFinite(value)))
    return t("portal.sampleSearch.depthNumber");
  return min != null && max != null && min > max
    ? t("portal.rangeFilter.invalidDepth")
    : "";
});
function updateDepth(index: number, text: string) {
  depthDraft.value[index] = text;
  if (depthError.value)
    return;
  filters.value.depth.value = [
    parseDepth(depthDraft.value[0] ?? ""),
    parseDepth(depthDraft.value[1] ?? ""),
  ];
  scheduleUpdate();
}
watch(() => JSON.stringify(filters.value.depth.value), () => {
  if (depthDraft.value.some((text, index) => parseDepth(text) !== filters.value.depth.value[index]))
    depthDraft.value = filters.value.depth.value.map(value => String(value ?? ""));
});

function handleReset() {
  scheduleUpdate.cancel();
  numberDraft.value = "";
  depthDraft.value = ["", ""];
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
  if (depthError.value)
    return;
  scheduleUpdate.cancel();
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
      :description="t('portal.sampleSearch.liveHint')"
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
        @update:model-value="scheduleUpdate()"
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
      <PortalFilterSection
        v-model:open="numberOpen"
        :title="$t('filters.sampleNumber')"
        :selected-count="filters.number.value.length"
      >
        <UFormField :label="$t('filters.sampleNumber')" :description="t('portal.sampleSearch.numberHint')">
          <UInput
            :model-value="numberDraft"
            class="w-full"
            @update:model-value="updateNumbers(String($event))"
          />
        </UFormField>
      </PortalFilterSection>
      <FilterInputAutocomplete
        ref="filterLocality"
        v-model="filters.locality.value"
        initially-open
        :title="$t('filters.locality')"
        :query-function="suggestLocality"
        :hydration-function="hydrateLocality"
        value="locality"
        @update:model-value="handleUpdate('locality')"
      />
      <PortalFilterSection
        v-model:open="depthOpen"
        :title="$t('filters.depth')"
        :selected-count="filters.depth.value.some(value => value != null) ? 1 : 0"
      >
        <p class="portal-filter-hint">
          {{ t('portal.sampleSearch.depthHint') }}
        </p>
        <div class="portal-filter-pair">
          <UFormField
            v-for="(label, index) in ['minimum', 'maximum']"
            :key="label"
            :label="t(`portal.rangeFilter.${label}`)"
          >
            <UInput
              :model-value="depthDraft[index]"
              inputmode="decimal"
              :aria-invalid="!!depthError"
              :aria-describedby="depthError ? 'sample-depth-error' : undefined"
              class="w-full"
              @update:model-value="updateDepth(index, String($event))"
            />
          </UFormField>
        </div>
        <p
          v-if="depthError"
          id="sample-depth-error"
          role="status"
          class="portal-range-error"
        >
          {{ depthError }}
        </p>
      </PortalFilterSection>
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
