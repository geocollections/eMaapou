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
const { t } = useI18n();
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

const nameOpen = ref(false);
const ageOpen = ref(false);
const nameDraft = ref(filters.value.name.value.join(", "));
function namesFromDraft(value: string) {
  return [
    ...new Set(value.split(",").map(name => name.trim()).filter(Boolean)),
  ];
}
watch(() => filters.value.name.value, (names) => {
  if (names.join(",") !== namesFromDraft(nameDraft.value).join(","))
    nameDraft.value = names.join(", ");
});

type Bounds = [number | null, number | null];
function formatAge(bounds: Bounds): [string, string] {
  return [
    String(bounds[0] ?? ""),
    String(bounds[1] ?? ""),
  ];
}
const ageDraft = ref(formatAge(filters.value.stratigraphyAge.value));
const ageBounds = computed(() => ageDraft.value.map((raw) => {
  const text = raw.trim().replace(",", ".");
  if (!text)
    return null;
  return /^(?:\d+(?:\.\d+)?|\.\d+)$/.test(text)
    ? Number(text)
    : Number.NaN;
}) as Bounds);
const ageErrors = computed(() => {
  const [min, max] = ageBounds.value;
  return ageBounds.value.map((value, index) => {
    if (value !== null && (!Number.isFinite(value) || value < 0 || value > LOCALITY_MAX_AGE))
      return t("portal.localitySearch.ageBounds", { max: LOCALITY_MAX_AGE });
    if (index === 1 && min !== null && max !== null && min > max)
      return t("portal.localitySearch.ageOrder");
    return undefined;
  });
});

watch(() => filters.value.stratigraphyAge.value, (bounds, previous) => {
  if (bounds.some((n, i) => n !== previous[i]))
    ageDraft.value = formatAge(bounds);
});

let timer: ReturnType<typeof setTimeout>;
let ageTimer: ReturnType<typeof setTimeout>;
function scheduleUpdate() {
  clearTimeout(timer);
  timer = setTimeout(handleUpdate, 400);
}
onBeforeUnmount(() => {
  clearTimeout(timer);
  clearTimeout(ageTimer);
});
function updateName(value: string) {
  nameDraft.value = value;
  filters.value.name.value = namesFromDraft(value);
  scheduleUpdate();
}
function updateAge(index: number, raw: string) {
  clearTimeout(ageTimer);
  ageDraft.value[index] = raw;
  if (ageErrors.value.some(Boolean))
    return;
  ageTimer = setTimeout(() => {
    filters.value.stratigraphyAge.value = [...ageBounds.value];
    handleUpdate();
  }, 400);
}

function handleReset() {
  clearTimeout(ageTimer);
  clearTimeout(timer);
  nameDraft.value = "";
  ageDraft.value = ["", ""];
  emit("reset");
}
function handleUpdate(excludeKey?: keyof typeof suggestionRefreshMap.value) {
  clearTimeout(timer);
  nextTick(() => {
    refreshSuggestionFilters(suggestionRefreshMap.value, excludeKey);
    emit("update");
  });
}
function handleSubmit() {
  clearTimeout(timer);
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
        @update:model-value="scheduleUpdate"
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
      <PortalFilterSection
        v-model:open="nameOpen"
        :title="t('filters.localityName')"
        :selected-count="filters.name.value.length"
      >
        <UFormField :label="t('filters.localityName')" :description="t('portal.localitySearch.nameHint')">
          <UInput
            :model-value="nameDraft"
            type="search"
            class="portal-full-field"
            @update:model-value="updateName(String($event))"
          />
        </UFormField>
      </PortalFilterSection>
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
      <PortalFilterSection
        v-model:open="ageOpen"
        :title="t('filters.stratigraphyAge')"
        :selected-count="filters.stratigraphyAge.value.some(n => n !== null) ? 1 : 0"
      >
        <p class="portal-filter-hint">
          {{ t('portal.localitySearch.ageHint', { max: LOCALITY_MAX_AGE }) }}
        </p>
        <div class="portal-filter-pair">
          <UFormField
            v-for="(label, index) in ['youngest', 'oldest']"
            :key="label"
            :label="t(`portal.localitySearch.${label}`)"
            :error="ageErrors[index]"
          >
            <UInput
              :model-value="ageDraft[index]"
              inputmode="decimal"
              class="portal-full-field"
              @update:model-value="updateAge(index, String($event))"
            />
          </UFormField>
        </div>
      </PortalFilterSection>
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
