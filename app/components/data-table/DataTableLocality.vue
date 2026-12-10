<script setup lang="ts">
import isNil from "lodash/isNil";
import BaseDataTable from "~/components/base/BaseDataTable.vue";
import PortalDataTable from "~/components/PortalDataTable.vue";

interface LocalityImageFacetResponse {
  facets?: {
    localities?: {
      buckets?: Array<{
        val: number;
        image?: { buckets?: Array<{ val: string }> };
      }>;
    };
  };
}

interface LocalityTableItem {
  id: number | string;
  related_images?: number | null;
}

const props = defineProps<{ modern?: boolean }>();
const localePath = useLocalePath();
const tableAttrs = useBaseDataTableAttrs();
const tableComponent = computed(() => props.modern ? PortalDataTable : BaseDataTable);
const localityIds = computed(() => {
  const items = (tableAttrs.items ?? []) as LocalityTableItem[];
  return [
    ...new Set(items
      .filter(item => (item.related_images ?? 0) > 0)
      .map(item => Number(item.id))
      .filter(Number.isSafeInteger)),
  ];
});
const imageFacetQuery = computed(() => {
  const ids = localityIds.value;
  if (!ids.length) {
    return {
      json: {
        query: "id:__no_locality_images__",
        limit: 0,
      },
    };
  }

  return {
    json: {
      query: "*",
      filter: [
        `locality_id:(${ids.join(" OR ")})`,
        LOCALITY_PHOTO_QUERY,
      ],
      limit: 0,
      facet: {
        localities: {
          type: "terms",
          field: "locality_id",
          limit: ids.length,
          sort: "index asc",
          facet: {
            image: {
              type: "terms",
              field: "uuid_filename",
              limit: 1,
              sort: "index asc",
            },
          },
        },
      },
    },
  };
});
const { data: imageFacetData, error: imageFacetError } = useSolrFetch<LocalityImageFacetResponse>(
  "/attachment",
  {
    query: imageFacetQuery,
    watch: [localityIds],
  },
);
const imageByLocality = computed(() => {
  const images: Record<string, string> = {};
  for (const bucket of imageFacetData.value?.facets?.localities?.buckets ?? []) {
    const filename = bucket.image?.buckets?.[0]?.val;
    if (filename)
      images[String(bucket.val)] = filename;
  }
  return images;
});
</script>

<template>
  <div class="h-full min-h-0">
    <p
      v-if="imageFacetError"
      class="px-3 py-2 text-sm text-red-700"
      role="alert"
    >
      {{ $t("locality.imagePreviewError") }}
    </p>
    <component
      :is="tableComponent"
      v-bind="tableAttrs"
      :modern="props.modern"
      :mobile-cards="props.modern"
      :item-to="(item) => localePath({ name: 'locality-id', params: { id: item.id } })"
    >
      <template #item.id="{ item }">
        {{ item.id }}
      </template>
      <template #item.locality="{ item }">
        {{ $translate({ et: item.locality, en: item.locality_en }) }}
      </template>

      <template #item.coordinates="{ item }">
        <span v-if="!isNil(item.latitude) && !isNil(item.longitude)">
          {{ getCoordinatesStr(item.latitude, item.longitude) }}
        </span>
      </template>
      <template #item.latitude="{ item }">
        <span v-if="item.latitude">
          {{ item.latitude.toFixed(6) }}
        </span>
      </template>
      <template #item.longitude="{ item }">
        <span v-if="item.longitude">
          {{ item.longitude.toFixed(6) }}
        </span>
      </template>
      <template #item.country="{ item }">
        {{ $translate({ et: item.country, en: item.country_en }) }}
      </template>
      <template #item.references="{ item }">
        {{ item.related_references }}
      </template>
      <template #item.specimens="{ item }">
        {{ item.related_specimens }}
      </template>
      <template #item.samples="{ item }">
        {{ item.related_samples }}
      </template>
      <template #item.analyses="{ item }">
        {{ item.related_analyses }}
      </template>
      <template #item.drillcores="{ item }">
        {{ item.related_drillcores }}
      </template>
      <template #item.files="{ item }">
        {{ item.related_files }}
      </template>
      <template #item.images="{ item }">
        <div class="flex min-h-10 items-center gap-2">
          <NuxtImg
            v-if="imageByLocality[String(item.id)]"
            :src="imageByLocality[String(item.id)]"
            provider="geocollections"
            :modifiers="{ size: 'small' }"
            width="40"
            height="40"
            loading="lazy"
            class="h-10 w-10 shrink-0 rounded object-cover"
            :alt="$t('locality.relatedImages')"
          />
          <span>{{ item.related_images ?? 0 }}</span>
        </div>
      </template>
      <template #item.stratotypes="{ item }">
        {{ item.related_stratotypes }}
      </template>
      <template #item.taxonOccurrences="{ item }">
        {{ item.related_taxon_occurrences }}
      </template>
    </component>
  </div>
</template>
