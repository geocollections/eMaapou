<script setup lang="ts">
import type { Tab } from "~/composables/useTabs";
import { mdiSquareEditOutline } from "@mdi/js";

definePageMeta({ layout: "collection-detail" });

const { $solrFetch, $translate, $apiFetch, $openEdit } = useNuxtApp();

const localePath = useLocalePath();
const { t } = useI18n();
const route = useRoute();
const localitiesStore = useLocalities();
const { getQueryParams } = localitiesStore;

const { hydrateTabs, filterHydratedTabs, getCurrentTabRouteProps } = useTabs();

const tabs = {
  general: {
    type: "static",
    routeName: "locality-id",
    title: "locality.general",
    props: {},
  } satisfies Tab,
  locality_reference: {
    type: "dynamic",
    routeName: "locality-id-references",
    title: "locality.references",
    count: async () => {
      const res = await $apiFetch<GeoloogiaListResponse>(`/localities/${route.params.id}/locality-references/`, {
        query: {
          limit: 0,
        },
      });
      return res.count;
    },
    props: {},
  } satisfies Tab,
  locality_description: {
    type: "dynamic",
    routeName: "locality-id-descriptions",
    title: "locality.descriptions",
    count: async () => {
      const res = await $apiFetch<GeoloogiaListResponse>(`/localities/${route.params.id}/locality-descriptions/`, {
        query: {
          limit: 0,
        },
      });
      return res.count;
    },
    props: {},
  } satisfies Tab,
  attachment_link: {
    type: "dynamic",
    routeName: "locality-id-attachments",
    title: "locality.attachments",
    count: async () => {
      const res = await $apiFetch<GeoloogiaListResponse>(`/localities/${route.params.id}/attachments/`, {
        query: {
          limit: 0,
        },
      });
      return res.count;
    },
    props: {},
  } satisfies Tab,
  sample: {
    type: "dynamic",
    routeName: "locality-id-samples",
    title: "locality.samples",
    count: async () => {
      const res = await $solrFetch<SolrResponse>("/sample", {
        query: {
          q: `locality_id:${route.params.id}`,
          rows: 0,
        },
      });
      return res.response.numFound;
    },
    props: {},
  } satisfies Tab,
  boxes: {
    type: "dynamic",
    routeName: "locality-id-drillcore-boxes",
    title: "locality.drillcoreBoxes",
    count: async (ctx) => {
      if (!ctx?.drillcore)
        return 0;
      return ctx.drillcore.boxes;
    },
    props: {},
  } satisfies Tab,
  fossils: {
    type: "dynamic",
    routeName: "locality-id-fossils",
    title: "locality.fossils",
    count: async () => {
      const res = await $solrFetch<SolrResponse>("/taxon_search", {
        query: {
          q: `locality_id:${route.params.id} AND rank:[14 TO 18]`,
          rows: 0,
        },
      });
      return res.response.numFound;
    },
    props: {},
  } satisfies Tab,
  specimen: {
    type: "dynamic",
    routeName: "locality-id-specimens",
    title: "locality.specimens",
    count: async () => {
      const res = await $solrFetch<SolrResponse>("/specimen", {
        query: {
          q: `locality_id:${route.params.id}`,
          rows: 0,
        },
      });
      return res.response.numFound;
    },
    props: {},
  } satisfies Tab,
  locality_synonym: {
    type: "dynamic",
    routeName: "locality-id-synonyms",
    title: "locality.synonyms",
    count: async () => {
      const res = await $apiFetch<GeoloogiaListResponse>(`/localities/${route.params.id}/locality-synonyms/`, {
        query: {
          limit: 0,
        },
      });
      return res.count;
    },
    props: {},
  } satisfies Tab,
  stratigraphy_stratotype: {
    type: "dynamic",
    routeName: "locality-id-stratotypes",
    title: "locality.stratotypes",
    count: async () => {
      const res = await $apiFetch<GeoloogiaListResponse>(`/localities/${route.params.id}/locality-stratotypes/`, {
        query: {
          limit: 0,
        },
      });
      return res.count;
    },
    props: {},
  } satisfies Tab,
  analysis: {
    type: "dynamic",
    routeName: "locality-id-analyses",
    title: "locality.analyses",
    count: async () => {
      const res = await $solrFetch<SolrResponse>("/analysis", {
        query: {
          q: `locality_id:${route.params.id}`,
          rows: 0,
        },
      });
      return res.response.numFound;
    },
    props: {},
  } satisfies Tab,
  analysis_results: {
    type: "dynamic",
    routeName: "locality-id-graphs",
    title: "locality.graphs",
    count: async () => {
      const res = await $solrFetch<SolrResponse>("/analysis_results", {
        query: {
          q: `locality_id:${route.params.id} AND (depth:[* TO *] OR depth_interval:[* TO *])`,
          rows: 0,
        },
      });
      return res.response.numFound;
    },
    props: {},
  } satisfies Tab,
};

export interface Locality {
  id: number;
  name: string;
  name_en: string;
  number: Nullable<string>;
  longitude: Nullable<number>;
  latitude: Nullable<number>;
  depth: Nullable<number>;
  elevation: Nullable<string>;
  coordx: Nullable<number>;
  coordy: Nullable<number>;
  remarks: Nullable<string>;
  remarks_location: Nullable<string>;
  land_board_id: Nullable<number>;
  coordinate_system: Nullable<string>;
  type: Nullable<{
    value: string;
    value_en: string;
  }>;
  country: Nullable<{
    name: string;
    name_en: string;
    iso_3166_1_alpha_2: string;
  }>;
  coordinate_agent: Nullable<{
    name: string;
  }>;
  coordinate_method: Nullable<{
    value: string;
    value_en: string;
  }>;
  coordinate_precision: Nullable<{
    value: string;
  }>;
  stratigraphy_top: Nullable<{
    id: number;
    name: string;
    name_en: string;
  }>;
  stratigraphy_base: Nullable<{
    id: number;
    name: string;
    name_en: string;
  }>;
  municipality: Nullable<{
    name: string;
    name_en: string;
  }>;
  settlement: Nullable<{
    name: string;
    name_en: string;
  }>;
  date_added: Nullable<string>;
  date_changed: Nullable<string>;
};

const { data, error: detailError } = await useAsyncData("locality", async () => {
  const locality = await $apiFetch<Locality>(`/localities/${route.params.id}/`, {
    query: {
      expand: "type,country,coordinate_agent,coordinate_method,coordinate_precision,stratigraphy_top,stratigraphy_base,municipality,settlement",
      fields: [
        "id",
        "name",
        "name_en",
        "number",
        "longitude",
        "latitude",
        "elevation",
        "depth",
        "coordx",
        "coordy",
        "remarks",
        "remarks_location",
        "land_board_id",
        "coordinate_system",
        "type.value",
        "type.value_en",
        "country.name",
        "country.name_en",
        "coordinate_agent.name",
        "coordinate_method.value",
        "coordinate_method.value_en",
        "coordinate_precision.value",
        "stratigraphy_top.id",
        "stratigraphy_top.name",
        "stratigraphy_top.name_en",
        "stratigraphy_base.id",
        "stratigraphy_base.name",
        "stratigraphy_base.name_en",
        "municipality.name",
        "municipality.name_en",
        "settlement.name",
        "settlement.name_en",
        "date_added",
        "date_changed",
      ].join(","),
    },
  });

  const drillcorePromise = $apiFetch<GeoloogiaListResponse<{ id: number; name: string; name_en: string; boxes?: number }>>("/drillcores/", {
    query: {
      locality: route.params.id,
      fields: "id,name,name_en,boxes",
      limit: 1,
    },
  });

  const lasFilePromise = $solrFetch<{ response: { docs: { uuid_filename: string }[] } }>("/attachment", {
    query: {
      q: `locality_id:${route.params.id} AND uuid_filename:*.las`,
      fl: "uuid_filename",
      rows: 1,
      sort: "id asc",
    },
  });

  const [drillcoreResponse, lasFileResponse] = await Promise.all([
    drillcorePromise,
    lasFilePromise,
  ]);
  const drillcore
    = drillcoreResponse.results.length > 0
      ? drillcoreResponse.results[0]
      : null;

  const hydratedTabs = await hydrateTabs(tabs, {
    props: {
      general: { locality },
      boxes: { drillcore: drillcore?.id },
      analysis_results: {
        localityObject: locality,
        attachment: lasFileResponse.response.docs[0]?.uuid_filename,
      },
    },
    ctx: { drillcore },
  });

  hydratedTabs.analysis_results.count
    = hydratedTabs.analysis_results.count
      + hydratedTabs.locality_description.count
      + hydratedTabs.sample.count
      + (lasFileResponse.response.docs[0]?.uuid_filename ? 1 : 0);

  const visibleTabs = filterHydratedTabs(hydratedTabs, [
    "general",
    "locality_reference",
    "locality_description",
    "attachment_link",
    "sample",
    "boxes",
    "fossils",
    "specimen",
    "locality_synonym",
    "stratigraphy_stratotype",
    "analysis",
    "analysis_results",
  ]);
  hydratedTabs.general.props = {
    locality,
    relatedTabs: visibleTabs.filter(tab => tab.type === "dynamic"),
    drillcore,
  };

  const imagesRes = await $apiFetch<GeoloogiaListResponse>(`/localities/${route.params.id}/locality-images/`, {
    query: {
      limit: 1,
      expand: "attachment",
      fields: "attachment.filename,attachment.image_width,attachment.image_height",
      ordering: "sort",
    },
  }).catch(() => ({ results: [] }));

  return {
    locality,
    drillcore,
    tabs: visibleTabs,
    images: imagesRes.results,
  };
}, {
  default: () => ({
    locality: null,
    drillcore: null,
    tabs: [] as HydratedTab[],
    images: [],
  }),
});

if (detailError.value) {
  const statusCode = detailError.value.statusCode ?? 503;
  throw createError({
    statusCode,
    message: statusCode === 404
      ? t("error.notFound")
      : t("portal.specimenSearch.failed"),
    fatal: true,
  });
}

const activeTabProps = computed(() => {
  return getCurrentTabRouteProps(data.value?.tabs ?? []);
});

const title = computed(() =>
  $translate({
    et: data.value?.locality!.name,
    en: data.value?.locality!.name_en,
  }),
);
redirectInvalidTab({
  redirectRoute: localePath({
    name: "locality-id",
    params: { id: route.params.id },
  }),
  tabs: data.value?.tabs ?? [],
});

const img = useImage();

useHead({
  title: `${title.value} | ${t("locality.pageTitle")}`,
});

const sharePhoto = computed(() => {
  const photo = data.value?.images[0]?.attachment;
  return photo?.filename && photo.image_width && photo.image_height
    ? photo
    : undefined;
});
useSeoMeta({
  ogImage: () => sharePhoto.value
    ? img(sharePhoto.value.filename, {}, { provider: "geocollections" })
    : img("logos/emaapou_short.png"),
  ogImageWidth: () => sharePhoto.value?.image_width ?? 200,
  ogImageHeight: () => sharePhoto.value?.image_height ?? 200,
});
</script>

<template>
  <TemplateDetail :show-similar="false" :top-padding="0">
    <template #title>
      <div class="relative isolate overflow-hidden bg-portal-background">
        <div class="portal-content-width">
          <div class="relative pt-5 pb-8">
            <svg
              viewBox="0 0 480 120"
              class="pointer-events-none absolute right-0 bottom-0 h-auto w-48 opacity-35 sm:w-[22rem] sm:opacity-50 lg:w-[33rem]"
              fill="none"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
              focusable="false"
            >
              <path d="M12 116q62-9 111-8t94-15q34-11 65-10l26-3 19-17 56-3 19-22 78-6v74q-71-8-132 2t-122 5q-91-6-160 5Z" class="fill-locality-limestone/75" />
              <path d="m275 85 34-7 17-17 55-4 19-22 80-7v6l-77 7-19 22-55 3-18 17Z" class="fill-locality-grass/65" />
              <path d="M108 112q65 2 113-13t90-10l23-15 58-5 18-18 70-6m-249 60q32-9 65-8l21-2 23-13 57-5 20-17 63-4" class="stroke-locality-strata" />
              <path d="m358 73-3 5 1 3m74-31-3 5 2 3" class="stroke-locality-hatching/65" />
              <path d="M38 120q63-11 126-5t121-4q73-15 129-11t66-4v24Z" class="fill-locality-water/75" />
              <path d="M153 117q40 4 72 0m47-1q33-7 52-8m19-1 18-2m57 0 28-2" class="stroke-locality-ripple" />
            </svg>
            <nav class="relative mb-5 flex flex-wrap items-center gap-2 text-[13px] text-portal-muted" :aria-label="$t('common.locality')">
              <ULink :to="localePath('/')" class="text-portal-link no-underline hover:underline">
                {{ $t("portal.common.home") }}
              </ULink>
              <span aria-hidden="true">/</span>
              <ULink :to="localePath({ path: '/locality', query: getQueryParams() })" class="text-portal-link no-underline hover:underline">
                {{ $t("common.locality") }}
              </ULink>
              <span aria-hidden="true">/</span>
              <span aria-current="page" class="text-portal-text">{{ title }}</span>
            </nav>
            <div class="relative flex flex-wrap items-end justify-between gap-6 border-l-[3px] border-portal-primary pl-5 sm:pl-7">
              <div class="min-w-0">
                <h1 class="m-0 text-[34px] leading-[1.1] font-semibold tracking-[-0.035em] text-portal-heading sm:text-[44px]">
                  <span class="align-baseline tracking-normal text-portal-link">{{ $t("common.locality") }}</span>&nbsp;<span>{{ title }}</span>
                </h1>
              </div>
              <UButton
                size="lg"
                color="neutral"
                variant="outline"
                :ui="{ base: 'border-portal-border bg-portal-background text-portal-link hover:bg-portal-mint' }"
                class="relative min-w-45 shrink-0 justify-center rounded-full px-6 py-3 text-center font-semibold transition-colors"
                @click="$openEdit('locality', route.params.id as string)"
              >
                <svg
                  viewBox="0 0 24 24"
                  class="absolute left-4 size-5"
                  aria-hidden="true"
                ><path :d="mdiSquareEditOutline" fill="currentColor" /></svg>
                <span class="block w-full text-center">{{ $t("common.linkToEdit") }}</span>
              </UButton>
            </div>
          </div>
        </div>
      </div>
    </template>
    <NuxtPage v-bind="activeTabProps" />
  </TemplateDetail>
</template>
