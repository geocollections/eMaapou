<script setup lang="ts">
import type { Component } from "vue";
import type { Sample } from "../[id].vue";

import type { MapOverlay } from "~/components/map/MapDetail.client.vue";
import SampleAnalyses from "./analyses.vue";
import SampleAnalysisResults from "./analysis-results.vue";
import SampleAttachments from "./attachments.vue";
import SampleGraphs from "./graphs.vue";
import SamplePreparations from "./preparations.vue";
import SampleReferences from "./references.vue";
import SampleTaxa from "./taxa.vue";

const props = defineProps<{
  sample: Sample;
  relatedTabs: HydratedTab[];
}>();

const sections: Record<string, { component: Component; icon: string }> = {
  "sample-id-analyses": { component: SampleAnalyses, icon: "i-lucide-flask-conical" },
  "sample-id-analysis-results": { component: SampleAnalysisResults, icon: "i-lucide-chart-column" },
  "sample-id-preparations": { component: SamplePreparations, icon: "i-lucide-microscope" },
  "sample-id-taxa": { component: SampleTaxa, icon: "i-lucide-leaf" },
  "sample-id-attachments": { component: SampleAttachments, icon: "i-lucide-paperclip" },
  "sample-id-references": { component: SampleReferences, icon: "i-lucide-book-open" },
  "sample-id-graphs": { component: SampleGraphs, icon: "i-lucide-chart-scatter" },
};

const localePath = useLocalePath();
const { $formatDate, $solrFetch } = useNuxtApp();

const sampleImageFunc = useSampleImageFunction();
const { images, total, nextImages } = useImages(sampleImageFunc);

async function getMoreImages() {
  await nextImages(props.sample);
}

const photoLoadFailed = ref(false);
async function loadPhotos() {
  photoLoadFailed.value = false;
  try {
    await getMoreImages();
  }
  catch {
    photoLoadFailed.value = true;
  }
}
await loadPhotos();

// The search gallery can also use the image indexed directly on the sample.
const { data: indexedPhoto } = await useAsyncData(`sample-cover-${props.sample.id}`, async () => {
  const result = await $solrFetch<SolrResponse<{ image?: string }>>("/sample", {
    query: { q: `id:${props.sample.id}`, fl: "image", rows: 1 },
  });
  return result.response.docs[0]?.image ?? "";
});
const additionalCover = computed(() => indexedPhoto.value && !images.value.some(photo => photo.filename === indexedPhoto.value)
  ? [
      {
        id: -props.sample.id,
        filename: indexedPhoto.value,
        info: { author: null, date: null, dateText: null },
      },
    ]
  : []);
const gallery = computed(() => [
  ...additionalCover.value,
  ...images.value,
]);

const parentSpecimen = computed(() => props.sample.specimen);
const parent = computed(() => props.sample.parent);
const project = computed(() => props.sample.project);
const database = computed(() => props.sample.database);
const owner = computed(() => props.sample.owner);
const classificationRock = computed(() => props.sample.classification_rock);
const samplePurpose = computed(() => props.sample.purpose);
const collector = computed(() => props.sample.collector);
const lithostratigraphy = computed(() => props.sample.lithostratigraphy);
const stratigraphy = computed(() => props.sample.stratigraphy);
const site = computed(() => props.sample.site);
const series = computed(() => props.sample.sample_series);
const locality = computed(() => props.sample.locality);

const showMap = computed(() => {
  return (
    (locality.value && locality.value.latitude && locality.value.longitude)
    || (site.value && site.value.latitude && site.value.longitude)
  );
});

const mapCenter = computed(() => {
  if (locality.value?.latitude && locality.value?.longitude) {
    return {
      latitude: locality.value.latitude,
      longitude: locality.value.longitude,
    };
  }
  if (site.value?.latitude && site.value?.longitude) {
    return {
      latitude: site.value.latitude,
      longitude: site.value.longitude,
    };
  }
  return undefined;
});
const { $translate } = useNuxtApp();

const mapMarkers = computed(() => {
  if (locality.value?.latitude && locality.value?.longitude) {
    return [
      {
        latitude: locality.value.latitude,
        longitude: locality.value.longitude,
        text: $translate({
          et: locality.value.name,
          en: locality.value.name_en,
        }),
        route: localePath({
          name: "locality-id",
          params: { id: locality.value.id },
        }),
      },
    ];
  }
  if (site.value?.latitude && site.value?.longitude) {
    return [
      {
        latitude: site.value.latitude,
        longitude: site.value.longitude,
        text: site.value.name,
        route: localePath({
          name: "site-id",
          params: { id: site.value.id },
        }),
      },
    ];
  }
  return [];
});

const mapBaseLayer = computed(() => {
  if (locality.value?.country?.iso_3166_1_alpha_2 === "EE")
    return "Estonian map";

  return "OpenStreetMap";
});

const mapOverlays = computed(() => {
  const overlays: MapOverlay[] = [];
  if (locality.value?.country?.iso_3166_1_alpha_2 === "EE")
    overlays.push("Estonian bedrock");

  return overlays;
});
</script>

<template>
  <div class="portal-content-width space-y-5 pt-8 pb-16">
    <PortalLoadError
      v-if="photoLoadFailed"
      :message="$t('portal.specimenGallery.failed')"
      @retry="loadPhotos"
    />
    <div v-if="gallery.length" class="min-w-0 overflow-hidden rounded-portal-card border border-portal-border bg-portal-background shadow-sm">
      <h2 class="m-0 border-b border-portal-border bg-portal-mint/60 px-5 py-4 text-[19px] font-semibold text-portal-heading">
        {{ $t("portal.specimenDetail.photographs") }}
      </h2>
      <div class="p-4">
        <ImageBar
          featured
          :images="gallery"
          :total="total + additionalCover.length"
          @update="loadPhotos"
        >
          <template #tooltipInfo="{ item }">
            <div v-if="item.info.author">
              <span class="font-bold">{{ $t("photo.author") }}: </span>
              <span>{{ item.info.author }}</span>
            </div>
            <div v-if="item.info.date || item.info.dateText">
              <span class="font-bold">{{ $t("photo.date") }}: </span>
              <span v-if="item.info.date">
                {{ $formatDate(item.info.date) }}
              </span>
              <span v-else>{{ item.info.dateText }}</span>
            </div>
          </template>
          <template #overlayInfo="{ item }">
            <div v-if="item.info.author">
              <span class="font-bold">{{ $t("photo.author") }}: </span>
              <span>{{ item.info.author }}</span>
            </div>
            <div v-if="item.info.date || item.info.dateText">
              <span class="font-bold">{{ $t("photo.date") }}: </span>
              <span v-if="item.info.date">
                {{ $formatDate(item.info.date) }}
              </span>
              <span v-else>{{ item.info.dateText }}</span>
            </div>
          </template>
        </ImageBar>
      </div>
    </div>
    <div class="grid items-start gap-5" :class="{ 'lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]': showMap }">
      <div
        class="min-w-0 overflow-hidden rounded-portal-card border border-portal-border bg-portal-background shadow-sm"
      >
        <h2 class="m-0 border-b border-portal-border bg-portal-mint/60 px-5 py-4 text-[19px] font-semibold text-portal-heading">
          {{ $t("sample.general") }}
        </h2>
        <table class="w-full text-left text-sm [&_td]:px-5 [&_td]:py-2 [&_th]:px-5 [&_tr+tr]:border-t [&_tr+tr]:border-portal-border">
          <tbody>
            <TableRow
              :title="$t('sample.number')"
              :value="sample.number"
            />
            <TableRow
              v-if="parent"
              :title="$t('sample.parent')"
              :value="parent"
            >
              <template #value="{ value }">
                <BaseLink
                  :to="
                    localePath({
                      name: 'sample-id',
                      params: { id: value.id },
                    })
                  "
                >
                  {{
                    value.number
                  }}
                </BaseLink>
              </template>
            </TableRow>
            <TableRow
              v-if="parentSpecimen"
              :title="$t('sample.parentSpecimen')"
              :value="parentSpecimen"
            >
              <template #value="{ value }">
                <BaseLink
                  :to="
                    localePath({
                      name: 'specimen-id',
                      params: { id: value.id },
                    })
                  "
                >
                  {{
                    value.number
                  }}
                </BaseLink>
              </template>
            </TableRow>
            <TableRow
              :title="$t('sample.parentSpecimen')"
              :value="sample.igsn"
            >
              <template #value="{ value }">
                <BaseLinkExternal
                  :to="externalUrl(`igsn.org/${value}`, 'http:')"
                >
                  {{ value }}
                </BaseLinkExternal>
              </template>
            </TableRow>
            <TableRow
              :title="$t('sample.numberAdditional')"
              :value="sample.number_additional"
            />
            <TableRow
              :title="$t('sample.numberField')"
              :value="sample.number_field"
            />
            <template v-if="locality">
              <TableRow
                :title="$t('locality.locality')"
                :value="locality"
              >
                <template #value="{ value }">
                  <BaseLink
                    :to="
                      localePath({
                        name: 'locality-id',
                        params: { id: value.id },
                      })
                    "
                  >
                    {{
                      $translate({
                        et: value.name,
                        en: value.name_en,
                      })
                    }}
                  </BaseLink>
                </template>
              </TableRow>
              <TableRow
                :title="$t('sample.localityFree')"
                :value="sample.locality_text"
              />
              <TableRow
                v-if="locality.country"
                :title="$t('locality.country')"
                :value="
                  $translate({
                    et: locality.country.name,
                    en: locality.country.name_en,
                  })
                "
              />
              <TableRow
                :title="$t('locality.coordinates')"
                :value="`${locality.latitude}, ${locality.longitude}`"
              />
              <TableRow
                :title="$t('locality.elevation')"
                :value="locality.elevation"
              />
            </template>
            <template v-if="site">
              <TableRow
                :title="$t('sample.site')"
                :value="site"
              >
                <template #value="{ value }">
                  <BaseLink
                    :to="
                      localePath({
                        name: 'site-id',
                        params: { id: value.id },
                      })
                    "
                  >
                    {{
                      value.name
                    }}
                  </BaseLink>
                </template>
              </TableRow>
              <TableRow
                :title="$t('locality.coordinates')"
                :value="`${site.latitude}, ${site.longitude}`"
              />
            </template>
            <TableRow
              :title="$t('sample.depth')"
              :value="sample.depth"
            />
            <TableRow
              :title="$t('sample.depthInterval')"
              :value="sample.depth_interval"
            />
            <TableRow
              v-if="stratigraphy"
              :title="$t('sample.stratigraphy')"
              :value="stratigraphy"
            >
              <template #value="{ value }">
                <BaseLink
                  :to="
                    localePath({
                      name: 'stratigraphy-id',
                      params: { id: value.id },
                    })
                  "
                >
                  {{
                    $translate({
                      et: value.name,
                      en: value.name_en,
                    })
                  }}
                </BaseLink>
              </template>
            </TableRow>
            <TableRow
              v-if="lithostratigraphy"
              :title="$t('sample.lithostratigraphy')"
              :value="lithostratigraphy"
            >
              <template #value="{ value }">
                <BaseLink
                  :to="
                    localePath({
                      name: 'stratigraphy-id',
                      params: { id: value.id },
                    })
                  "
                >
                  {{
                    $translate({
                      et: value.name,
                      en: value.name_en,
                    })
                  }}
                </BaseLink>
              </template>
            </TableRow>
            <TableRow
              :title="$t('sample.stratigraphyFree')"
              :value="sample.stratigraphy_text"
            />
            <TableRow
              :title="$t('sample.stratigraphyBed')"
              :value="sample.stratigraphy_bed"
            />
            <TableRow
              :title="$t('sample.dateCollected')"
              :value="sample.date_collected || sample.date_collected_text"
            />
            <TableRow
              v-if="collector || sample.collector_text"
              :title="$t('sample.agentCollected')"
              :value="collector?.name || sample.collector_text"
            />
            <TableRow
              :title="$t('sample.mass')"
              :value="sample.mass"
            />
            <TableRow
              v-if="series"
              :title="$t('sample.series')"
              :value="series.name"
            />
            <TableRow
              v-if="samplePurpose"
              :title="$t('sample.samplePurpose')"
              :value="
                $translate({
                  et: samplePurpose.value,
                  en: samplePurpose.value_en,
                })
              "
            />
            <TableRow
              :title="$t('sample.rock')"
              :value="
                $translate({
                  et: sample.rock_text,
                  en: sample.rock_text_en,
                })
              "
            />
            <TableRow
              v-if="classificationRock"
              :title="$t('sample.classificationRock')"
              :value="
                $translate({
                  et: classificationRock.name,
                  en: classificationRock.name_en,
                })
              "
            />
            <TableRow
              v-if="sample.is_palaeontology"
              :title="$t('sample.palaeontology')"
              :value="sample.is_palaeontology"
            >
              <template #value="{ value }">
                <BaseBoolean :model-value="value" />
              </template>
            </TableRow>
            <TableRow
              :title="$t('sample.fossils')"
              :value="sample.fossils"
            />
            <TableRow
              :title="$t('sample.remarks')"
              :value="sample.remarks"
            />
            <TableRow
              v-if="owner"
              :title="$t('sample.owner')"
              :value="owner.name"
            />
            <TableRow
              v-if="database"
              :title="$t('sample.database')"
              :value="database"
            >
              <template #value="{ value }">
                <BaseLink
                  :to="value.url"
                >
                  {{
                    $translate({
                      et: value.name,
                      en: value.name_en,
                    })
                  }}
                </BaseLink>
              </template>
            </TableRow>
            <TableRow
              v-if="project"
              :title="$t('sample.project')"
              :value="
                $translate({
                  et: project.name,
                  en: project.name_en,
                })
              "
            />
            <TableRow
              v-if="sample.date_added"
              :title="$t('sample.dateAdded')"
              :value="$formatDate(sample.date_added)"
            />
            <TableRow
              v-if="
                sample.date_changed && sample.date_changed !== sample.date_added
              "
              :title="$t('sample.dateChanged')"
              :value="$formatDate(sample.date_changed)"
            />
          </tbody>
        </table>
      </div>
      <div
        v-if="showMap"
        class="min-w-0 overflow-hidden rounded-portal-card border border-portal-border bg-portal-background shadow-sm"
      >
        <MapDetail

          :base-layer="mapBaseLayer"
          :overlays="mapOverlays"
          :center="mapCenter"
          :markers="mapMarkers"
        />
      </div>
    </div>
    <section v-if="relatedTabs.length" class="space-y-3 pt-3">
      <h2 class="mb-4 flex items-center gap-3 text-xl font-semibold text-portal-heading">
        <span aria-hidden="true" class="h-1 w-10 rounded-full bg-portal-primary" />
        {{ $t("portal.specimenDetail.exploreRelatedData") }}
      </h2>
      <LocalityRelatedDataBlock
        v-for="tab in relatedTabs"
        :key="tab.routeName"
        initially-open
        :title="$t(tab.title, { number: tab.type === 'dynamic' ? tab.count : 0 })"
        :icon="sections[tab.routeName]!.icon"
        :photos="tab.routeName === 'sample-id-attachments' ? images : undefined"
        :component="sections[tab.routeName]!.component"
        :component-props="tab.props"
      />
    </section>
  </div>
</template>
