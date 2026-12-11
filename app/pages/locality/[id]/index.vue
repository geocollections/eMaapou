<script setup lang="ts">
import type { Locality } from "../[id].vue";
import type { Image } from "~/components/ImageBar.vue";
import type { MapOverlay } from "~/components/map/MapDetail.client.vue";
import type { HydratedTab } from "~/composables/useTabs";
import { mdiBookOpenPageVariantOutline, mdiChartScatterPlot, mdiOpenInNew, mdiScrewMachineFlatTop } from "@mdi/js";
import LocalityAnalyses from "./analyses.vue";
import LocalityAttachments from "./attachments.vue";
import LocalityDescriptions from "./descriptions.vue";
import LocalityDrillcoreBoxes from "./drillcore-boxes.vue";
import LocalityFossils from "./fossils.vue";
import LocalityGraphs from "./graphs.vue";
import LocalityReferences from "./references.vue";
import LocalitySamples from "./samples.vue";
import LocalitySpecimens from "./specimens.vue";
import LocalityStratotypes from "./stratotypes.vue";
import LocalitySynonyms from "./synonyms.vue";

const props = defineProps<{
  locality: Locality;
  relatedTabs: HydratedTab[];
  drillcore?: { id: number; name: string; name_en: string } | null;
}>();

const localePath = useLocalePath();
const { t } = useI18n();
const { $solrFetch, $apiFetch, $translate, $formatDate } = useNuxtApp();

function relatedTab(routeName: string) {
  return props.relatedTabs.find(tab => tab.routeName === routeName);
}

function relatedCount(routeName: string) {
  const tab = relatedTab(routeName);
  return tab?.type === "dynamic"
    ? tab.count
    : 0;
}

function relatedProps(routeName: string) {
  return relatedTab(routeName)?.props ?? {};
}

const { data: previews } = await useAsyncData(
  () => `locality-related-previews-${props.locality.id}`,
  async () => {
    async function previewPhotos(core: string, field: string, limit: number, extraFilters: string[] = []) {
      const result = await $solrFetch<{ response: { docs: { filename: string; id: string }[] } }>(core, {
        query: {
          json: {
            query: `locality_id:${props.locality.id}`,
            filter: [`${field}:[* TO *]`, ...extraFilters],
            fields: `id,filename:${field}`,
            limit,
            sort: "id asc",
          },
        },
      });
      return [
        ...new Map(result.response.docs.filter(item => item.filename).map(item => [item.filename, item])).values(),
      ];
    }
    async function samplePhotos() {
      const result = await $solrFetch<{ response: { docs: { id: string }[] } }>("/sample", {
        query: {
          q: `locality_id:${props.locality.id} AND has_image:true`,
          fl: "id",
          rows: 8,
          sort: "id asc",
        },
      });
      const groups = await Promise.allSettled(result.response.docs.map(sample =>
        $apiFetch<GeoloogiaListResponse<{ id: number; filename: string; mime_type?: { content_type: string } }>>(`/samples/${sample.id}/attachments/`, {
          query: {
            mime_type__content_type__istartswith: "image",
            expand: "mime_type",
            fields: "id,filename,mime_type.content_type",
            limit: 8,
          },
        }),
      ));
      return groups.flatMap(group => group.status === "fulfilled"
        ? group.value.results.filter(file => file.filename && file.mime_type?.content_type.startsWith("image"))
        : []);
    }
    const [attachments, specimens, boxes, samples] = await Promise.allSettled([
      relatedCount("locality-id-attachments")
        ? previewPhotos("/attachment", "uuid_filename", 8, ["format_value:image*"])
        : undefined,
      relatedCount("locality-id-specimens")
        ? previewPhotos("/specimen_image", "image", 24)
        : undefined,
      props.drillcore && relatedCount("locality-id-drillcore-boxes")
        ? $apiFetch<GeoloogiaListResponse<{ id: number; image: string }>>(`/drillcores/${props.drillcore.id}/drillcore-boxes/`, {
            query: {
              image__isnull: false,
              fields: "id,image",
              ordering: "depth_start,id",
              limit: 24,
            },
          }).then(result => result.results.filter(box => box.image).map(box => ({ id: box.id, filename: box.image })))
        : undefined,
      relatedCount("locality-id-samples")
        ? samplePhotos()
        : undefined,
    ]);
    return {
      attachments: attachments.status === "fulfilled"
        ? attachments.value
        : undefined,
      specimens: specimens.status === "fulfilled"
        ? specimens.value
        : undefined,
      samples: samples.status === "fulfilled"
        ? samples.value
        : undefined,
      boxes: boxes.status === "fulfilled"
        ? boxes.value
        : undefined,
    };
  },
);

const failedAttachmentPhotos = reactive(new Set<string>());
const attachmentsOpen = ref(false);
const attachmentImages = computed(() => (previews.value?.attachments ?? [])
  .filter(photo => !failedAttachmentPhotos.has(photo.filename))
  .map(photo => ({
    id: Number(photo.id),
    filename: photo.filename,
    info: {
      title: t("locality.viewPhotoDetails"),
    },
  })));
const previewIndex = ref(0);
const previewOpen = ref(false);
function openAttachment(index: number) {
  previewIndex.value = index;
  previewOpen.value = true;
}

const literatureUrl = computed(() => {
  const localityName = $translate({ et: props.locality.name, en: props.locality.name_en });
  // The literature portal reads the locality filter from "localites".
  return `https://kirjandus.geoloogia.info/reference/?localites=${encodeURIComponent(localityName ?? "")}`;
});

const type = computed(() => props.locality.type);
const country = computed(() => props.locality.country);
const municipality = computed(() => props.locality.municipality);
const settlementUnit = computed(() => props.locality.settlement);
const coordinatePrecision = computed(() => props.locality.coordinate_precision);
const coordinateMethod = computed(() => props.locality.coordinate_method);
const coordinateAgent = computed(() => props.locality.coordinate_agent);
const stratigraphyTop = computed(() => props.locality.stratigraphy_top);
const stratigraphyBase = computed(() => props.locality.stratigraphy_base);

const showMap = computed(() => {
  return props.locality.latitude != null && props.locality.longitude != null;
});

interface LocalityDetailField {
  label: string;
  value: string | number | null | undefined;
  to?: string;
  external?: boolean;
}

const localityFields = computed<LocalityDetailField[]>(() => [
  {
    label: t("locality.name"),
    value: $translate({ et: props.locality.name, en: props.locality.name_en }),
  },
  {
    label: t("locality.number"),
    value: props.locality.number,
  },
  {
    label: t("locality.type"),
    value: type.value && $translate({ et: type.value.value, en: type.value.value_en }),
  },
  {
    label: t("locality.country"),
    value: country.value && $translate({ et: country.value.name, en: country.value.name_en }),
  },
  {
    label: t("locality.parish"),
    value: municipality.value && $translate({ et: municipality.value.name, en: municipality.value.name_en }),
  },
  {
    label: t("locality.settlement"),
    value: settlementUnit.value && $translate({ et: settlementUnit.value.name, en: settlementUnit.value.name_en }),
  },
  {
    label: t("locality.locationRemarks"),
    value: props.locality.remarks_location,
  },
  {
    label: t("locality.stratigraphyTop"),
    value: stratigraphyTop.value && $translate({ et: stratigraphyTop.value.name, en: stratigraphyTop.value.name_en }),
    to: stratigraphyTop.value
      ? localePath({
          name: "stratigraphy-id",
          params: { id: stratigraphyTop.value.id },
        })
      : undefined,
  },
  {
    label: t("locality.stratigraphyBase"),
    value: stratigraphyBase.value && $translate({ et: stratigraphyBase.value.name, en: stratigraphyBase.value.name_en }),
    to: stratigraphyBase.value
      ? localePath({
          name: "stratigraphy-id",
          params: { id: stratigraphyBase.value.id },
        })
      : undefined,
  },
  {
    label: t("locality.remarks"),
    value: props.locality.remarks,
  },
  {
    label: t("locality.linkLandBoard"),
    value: props.locality.land_board_id,
    to: props.locality.land_board_id
      ? externalUrl(`geoportaal.maaamet.ee/index.php?lang_id=1&action=viewPA&pa_id=${props.locality.land_board_id}&fr=o&bk=1&page_id=382`)
      : undefined,
    external: true,
  },
  {
    label: t("locality.dateAdded"),
    value: props.locality.date_added && $formatDate(props.locality.date_added),
  },
  {
    label: t("locality.dateChanged"),
    value: props.locality.date_changed && $formatDate(props.locality.date_changed),
  },
].filter(field => field.value !== null && field.value !== undefined && field.value !== ""));

const geographyFields = computed<LocalityDetailField[]>(() => [
  {
    label: t("locality.depth"),
    value: props.locality.depth,
  },
  {
    label: t("locality.elevation"),
    value: props.locality.elevation,
  },
  {
    label: t("locality.coordinates"),
    value: showMap.value
      ? `${props.locality.latitude}, ${props.locality.longitude}`
      : undefined,
  },
  {
    label: t("locality.coordinateSystem"),
    value: props.locality.coordinate_system,
  },
  {
    label: t("locality.coordinateX"),
    value: props.locality.coordx,
  },
  {
    label: t("locality.coordinateY"),
    value: props.locality.coordy,
  },
  {
    label: t("locality.coordinatePrecision"),
    value: coordinatePrecision.value?.value,
  },
  {
    label: t("locality.coordinateMethod"),
    value: coordinateMethod.value && $translate({ et: coordinateMethod.value.value, en: coordinateMethod.value.value_en }),
  },
  {
    label: t("locality.coordinateAgent"),
    value: coordinateAgent.value?.name,
  },
].filter(field => field.value !== null && field.value !== undefined && field.value !== ""));

type LocalityImage = Image<{
  author: string | null;
  date: string | null;
  dateText: string | null;
}>;

interface FeaturedAttachment {
  id: number;
  filename: string;
  author?: { name: string } | null;
  date_created?: string | null;
  date_created_free?: string | null;
}

async function fetchFeaturedPhotos(localityId: number) {
  const photos = new Map<number, LocalityImage>();
  let offset = 0;
  while (true) {
    const result = await $apiFetch<GeoloogiaListResponse<{ attachment: FeaturedAttachment | null }>>(`/localities/${localityId}/locality-images/`, {
      query: {
        expand: "attachment,attachment.author",
        fields: "attachment.id,attachment.filename,attachment.author.name,attachment.date_created,attachment.date_created_free",
        ordering: "sort,id",
        limit: 100,
        offset,
      },
    });
    for (const { attachment } of result.results) {
      if (attachment?.filename) {
        photos.set(attachment.id, {
          id: attachment.id,
          filename: attachment.filename,
          info: {
            author: attachment.author?.name ?? null,
            date: attachment.date_created ?? null,
            dateText: attachment.date_created_free ?? null,
          },
        });
      }
    }
    offset += result.results.length;
    if (!result.next || !result.results.length) {
      return [
        ...photos.values(),
      ];
    }
  }
}

interface GalleryAttachment {
  id: string;
  uuid_filename: string;
  agent?: string;
  author_free?: string;
  date_created?: string;
  date_created_free?: string;
}

let featuredPhotos: LocalityImage[] | undefined;
async function imageQuery({ item, rows, page }: { item: Locality; rows: number; page: number }) {
  featuredPhotos ??= await fetchFeaturedPhotos(item.id);
  const offset = page * rows;
  const images = featuredPhotos.slice(offset, offset + rows);
  return { images, total: featuredPhotos.length, hasNext: offset + images.length < featuredPhotos.length };
}

async function additionalImageQuery({ item, rows, page }: { item: Locality; rows: number; page: number }) {
  featuredPhotos ??= await fetchFeaturedPhotos(item.id);
  const offset = page * rows;
  const images: LocalityImage[] = [];
  const filter = [LOCALITY_PHOTO_QUERY];
  if (featuredPhotos.length)
    filter.push(`-id:(${featuredPhotos.map(photo => photo.id).join(" OR ")})`);

  const { response } = await $solrFetch<{ response: { numFound: number; docs: GalleryAttachment[] } }>("/attachment", {
    query: {
      json: {
        query: `locality_id:${item.id}`,
        filter,
        fields: "id,uuid_filename,agent,author_free,date_created,date_created_free",
        sort: "id asc",
        offset,
        limit: rows,
      },
    },
  });
  for (const photo of response.docs) {
    images.push({
      id: Number(photo.id),
      filename: photo.uuid_filename,
      info: {
        author: photo.agent ?? photo.author_free ?? null,
        date: photo.date_created ?? null,
        dateText: photo.date_created_free ?? null,
      },
    });
  }
  const total = response.numFound;
  return { images, total, hasNext: offset + images.length < total };
}

const gallery = useTemplateRef("gallery");
const missingPhotoCount = ref(0);
const { images, total, nextImages } = useImages(imageQuery);

const photoLoadFailed = ref(false);
async function getMoreImages() {
  photoLoadFailed.value = false;
  try {
    await nextImages(props.locality);
  }
  catch {
    photoLoadFailed.value = true;
  }
}

await getMoreImages();

const { images: additionalImages, total: additionalTotal, nextImages: nextAdditionalImages } = useImages(additionalImageQuery);
const additionalPhotoLoadFailed = ref(false);
async function getMoreAdditionalImages() {
  additionalPhotoLoadFailed.value = false;
  try {
    await nextAdditionalImages(props.locality);
  }
  catch {
    additionalPhotoLoadFailed.value = true;
  }
}

await getMoreAdditionalImages();

const mapBaseLayer = computed(() => {
  if (country.value?.iso_3166_1_alpha_2 === "EE")
    return "Estonian map";

  return "OpenStreetMap";
});

const mapOverlays = computed(() => {
  const overlays: MapOverlay[] = [];
  if (country.value?.iso_3166_1_alpha_2 === "EE")
    overlays.push("Estonian bedrock");

  return overlays;
});

const localityCardUi = {
  root: "overflow-hidden rounded-portal-card border border-portal-border bg-white shadow-sm ring-0 divide-y-0",
  body: "p-0",
};
const relatedCardUi = {
  root: "overflow-hidden rounded-portal-card border border-portal-border ring-0 divide-y-0",
  body: "flex min-h-24 min-w-0 items-center gap-3 p-4",
} as const;
</script>

<template>
  <div class="portal-content-width space-y-5 pb-16 pt-8 lg:pt-10">
    <div
      class="grid grid-cols-1 items-start gap-5"
      :class="{ 'lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]': images.length > 0 && total > missingPhotoCount }"
    >
      <PortalLoadError
        v-if="photoLoadFailed && !images.length"
        :message="$t('portal.specimenGallery.failed')"
        @retry="getMoreImages"
      />
      <UCard
        v-if="images.length > 0 && total > missingPhotoCount"
        as="section"
        :ui="localityCardUi"
        class="min-w-0"
      >
        <div class="flex items-end justify-between gap-4 border-b border-portal-border bg-portal-mint/60 px-5 py-4 sm:px-6">
          <div>
            <p class="mb-1 text-[11px] font-semibold tracking-[0.12em] text-portal-muted uppercase">
              {{ $t("locality.pageTitle") }}
            </p>
            <h2 class="m-0 text-[19px] font-semibold tracking-[-0.015em] text-portal-heading">
              {{ $t("portal.specimenDetail.photographs") }}
            </h2>
          </div>
          <div v-if="total - missingPhotoCount > 1" class="flex items-center gap-1">
            <UButton
              type="button"
              color="neutral"
              variant="ghost"
              square
              icon="i-lucide-chevron-left"
              class="flex! size-9! min-h-9! w-9! items-center! justify-center! rounded-portal-control! bg-transparent! p-0! text-portal-muted hover:bg-portal-subtle hover:text-portal-heading"
              :aria-label="t('portal.specimenDetail.previousImage')"
              :disabled="gallery?.navigating || (!gallery?.selected && images.length < total)"
              @click="gallery?.showRelativeImage(-1)"
            />
            <span class="min-w-12 text-center text-xs tabular-nums text-portal-muted">
              {{ (gallery?.selected ?? 0) + 1 }} / {{ total - missingPhotoCount }}
            </span>
            <UButton
              type="button"
              color="neutral"
              variant="ghost"
              square
              icon="i-lucide-chevron-right"
              class="flex! size-9! min-h-9! w-9! items-center! justify-center! rounded-portal-control! bg-transparent! p-0! text-portal-muted hover:bg-portal-subtle hover:text-portal-heading"
              :aria-label="t('portal.specimenDetail.nextImage')"
              :disabled="gallery?.navigating"
              @click="gallery?.showRelativeImage(1)"
            />
          </div>
          <span v-else class="text-sm tabular-nums text-portal-muted">1</span>
        </div>
        <div class="p-4 sm:p-5">
          <ImageBar
            ref="gallery"
            :load-next-page="getMoreImages"
            featured
            :images="images"
            :total="total"
            @update="getMoreImages"
            @missing="missingPhotoCount = $event"
          >
            <template #tooltipInfo="{ item }">
              <div v-if="item.info.author">
                <span class="font-bold">{{ $t("locality.author") }}: </span>
                <span>{{ item.info.author }}</span>
              </div>
              <div v-if="item.info.date || item.info.dateText">
                <span class="font-bold">{{ $t("locality.date") }}: </span>
                <span v-if="item.info.date">
                  {{ $formatDate(item.info.date) }}
                </span>
                <span v-else>{{ item.info.dateText }}</span>
              </div>
              <NuxtLink
                :to="localePath({ name: 'file-id', params: { id: item.id } })"
                class="header-focus mt-2 inline-flex items-center gap-1 text-sm font-semibold text-portal-link underline underline-offset-2"
              >
                {{ $t("locality.viewPhotoDetails") }}
              </NuxtLink>
            </template>
            <template #overlayInfo="{ item }">
              <div v-if="item.info.author">
                <span class="font-bold">{{ $t("locality.author") }}: </span>
                <span>{{ item.info.author }}</span>
              </div>
              <div v-if="item.info.date || item.info.dateText">
                <span class="font-bold">{{ $t("locality.date") }}: </span>
                <span v-if="item.info.date">
                  {{ $formatDate(item.info.date) }}
                </span>
                <span v-else>{{ item.info.dateText }}</span>
              </div>
              <NuxtLink
                :to="localePath({ name: 'file-id', params: { id: item.id } })"
                class="header-focus mt-2 inline-flex items-center gap-1 text-sm font-semibold text-portal-link underline underline-offset-2"
              >
                {{ $t("locality.viewPhotoDetails") }}
              </NuxtLink>
            </template>
          </ImageBar>
          <PortalLoadError
            v-if="photoLoadFailed"
            :message="$t('portal.specimenGallery.failed')"
            @retry="getMoreImages"
          />
        </div>
      </UCard>
      <div class="grid min-w-0 gap-4">
        <UCard
          as="section"
          :ui="localityCardUi"
          class="min-w-0"
        >
          <div class="border-b border-portal-border bg-portal-selected px-5 py-4 sm:px-6">
            <p class="mb-1 text-[11px] font-semibold tracking-[0.12em] text-portal-muted uppercase">
              {{ $t("portal.specimenDetail.recordDetails") }}
            </p>
            <h2 class="m-0 text-[19px] font-semibold tracking-[-0.015em] text-portal-heading">
              {{ $t("locality.general") }}
            </h2>
          </div>
          <dl class="m-0 grid grid-cols-1 px-5 sm:grid-cols-2 sm:gap-x-8 sm:px-6">
            <div
              v-for="field in localityFields"
              :key="field.label"
              class="min-w-0 border-b border-portal-border py-3 last:border-b-0"
            >
              <dt class="text-xs text-portal-muted">
                {{ field.label }}
              </dt>
              <dd class="m-0 whitespace-pre-line wrap-anywhere text-sm text-portal-text">
                <BaseLinkExternal
                  v-if="field.external && field.to"
                  :to="field.to"
                >
                  {{ field.value }}
                </BaseLinkExternal>
                <ULink
                  v-else-if="field.to"
                  :to="field.to"
                  class="text-portal-link underline underline-offset-2"
                >
                  {{ field.value }}
                </ULink>
                <template v-else>
                  {{ field.value }}
                </template>
              </dd>
            </div>
          </dl>
        </UCard>
      </div>
    </div>

    <UCard
      v-if="showMap || geographyFields.length"
      as="section"
      :ui="localityCardUi"
    >
      <div class="flex items-start justify-between gap-4 border-b border-portal-border bg-portal-subtle px-5 py-4 sm:px-6">
        <div>
          <p class="mb-1 text-[11px] font-semibold tracking-[0.12em] text-portal-muted uppercase">
            {{ $t("portal.specimenDetail.geographicContext") }}
          </p>
          <h2 class="m-0 text-[19px] font-semibold tracking-[-0.015em] text-portal-heading">
            {{ $t("portal.specimenDetail.localityGeology") }}
          </h2>
        </div>
        <span v-if="country" class="mt-1 text-right text-xs text-portal-muted">
          {{ $translate({ et: country.name, en: country.name_en }) }}
        </span>
      </div>
      <div v-if="showMap" class="flex items-center justify-between gap-4 px-5 pt-4 sm:px-6">
        <ULink
          :to="localePath({ name: 'locality-id', params: { id: locality.id } })"
          class="text-sm font-semibold text-portal-link underline underline-offset-2"
        >
          {{ $translate({ et: locality.name, en: locality.name_en }) }}
        </ULink>
      </div>
      <div
        v-if="showMap"
        class="mx-5 mt-4 overflow-hidden rounded-portal-card border border-portal-border ring-0 sm:mx-6"
      >
        <MapDetail
          height="clamp(12rem, 26vh, 17rem)"
          :base-layer="mapBaseLayer"
          :overlays="mapOverlays"
          click-to-zoom
          :center="{
            latitude: locality.latitude!,
            longitude: locality.longitude!,
          }"
          :markers="[
            {
              latitude: locality.latitude!,
              longitude: locality.longitude!,
              text: $translate({ et: locality.name, en: locality.name_en })!,
              route: localePath({ name: 'locality-id', params: { id: locality.id } }),
            },
          ]"
        />
      </div>
      <dl
        v-if="geographyFields.length"
        class="m-0 grid grid-cols-1 px-5 py-3 sm:grid-cols-2 sm:gap-x-8 sm:px-6"
      >
        <div
          v-for="field in geographyFields"
          :key="field.label"
          class="min-w-0 border-b border-portal-border py-3"
        >
          <dt class="text-xs text-portal-muted">
            {{ field.label }}
          </dt>
          <dd class="m-0 whitespace-pre-line wrap-anywhere text-sm text-portal-text">
            {{ field.value }}
          </dd>
        </div>
      </dl>
    </UCard>

    <section v-if="relatedTabs.length || drillcore" class="pt-3">
      <div class="mb-4 flex items-center gap-3">
        <span aria-hidden="true" class="h-1 w-10 rounded-full bg-portal-primary" />
        <h2 class="m-0 text-[20px] font-semibold tracking-[-0.015em] text-portal-heading">
          {{ t("portal.specimenDetail.exploreRelatedData") }}
        </h2>
      </div>
      <div
        v-if="drillcore || relatedCount('locality-id-graphs') > 0 || relatedCount('locality-id-references') > 0"
        class="mb-4 grid gap-3 md:grid-cols-3"
      >
        <UCard
          v-if="drillcore"
          as="article"
          :ui="relatedCardUi"
          class="group bg-portal-mint/60 transition-[border-color,background-color] hover:border-portal-primary/40 focus-within:border-portal-focus"
        >
          <div class="grid size-12 shrink-0 place-items-center rounded-portal-card bg-portal-background/80 text-portal-primary" aria-hidden="true">
            <svg
              viewBox="0 0 24 24"
              fill="currentColor"
              class="size-6"
            ><path :d="mdiScrewMachineFlatTop" /></svg>
          </div>
          <div class="min-w-0 flex-1">
            <p class="m-0 mb-1 text-xs text-portal-muted">
              {{ t("locality.drillcore") }}
            </p>
            <ULink
              :to="localePath({ name: 'drillcore-id', params: { id: drillcore.id } })"
              class="font-semibold text-portal-link underline underline-offset-2 group-hover:text-portal-primary"
            >
              {{ $translate({ et: drillcore.name, en: drillcore.name_en }) }}
            </ULink>
          </div>
          <span aria-hidden="true" class="text-lg text-portal-muted">→</span>
        </UCard>
        <UCard
          v-if="relatedCount('locality-id-graphs') > 0"
          as="article"
          :ui="relatedCardUi"
          class="group bg-portal-subtle transition-[border-color,background-color] hover:border-portal-primary/40 focus-within:border-portal-focus"
        >
          <div class="grid size-12 shrink-0 place-items-center rounded-portal-card bg-portal-background/80 text-portal-primary" aria-hidden="true">
            <svg
              viewBox="0 0 24 24"
              fill="currentColor"
              class="size-6"
            ><path :d="mdiChartScatterPlot" /></svg>
          </div>
          <div class="min-w-0 flex-1">
            <p class="m-0 mb-1 text-xs text-portal-muted">
              {{ t("locality.analyses", { number: relatedCount("locality-id-graphs") }) }}
            </p>
            <ULink
              :to="localePath({ path: '/analytical-data', query: { locality: locality.id } })"
              class="font-semibold text-portal-link underline underline-offset-2 group-hover:text-portal-primary"
            >
              {{ t("locality.linkToAnalyticalData") }}
            </ULink>
          </div>
          <span aria-hidden="true" class="text-lg text-portal-muted">→</span>
        </UCard>
        <UCard
          v-if="relatedCount('locality-id-references') > 0"
          as="article"
          :ui="relatedCardUi"
          class="group bg-portal-selected transition-[border-color,background-color] hover:border-portal-primary/40 focus-within:border-portal-focus"
        >
          <div class="grid size-12 shrink-0 place-items-center rounded-portal-card bg-portal-background/80 text-portal-primary" aria-hidden="true">
            <svg
              viewBox="0 0 24 24"
              fill="currentColor"
              class="size-6"
            ><path :d="mdiBookOpenPageVariantOutline" /></svg>
          </div>
          <div class="min-w-0 flex-1">
            <p class="m-0 mb-1 text-xs text-portal-muted">
              {{ t("locality.references", { number: relatedCount("locality-id-references") }) }}
            </p>
            <ULink
              :to="literatureUrl"
              external
              target="_blank"
              rel="noopener noreferrer"
              class="font-semibold text-portal-link underline underline-offset-2 group-hover:text-portal-primary"
            >
              {{ t("locality.linkGeoscienceLiterature") }}
            </ULink>
          </div>
          <PortalIcon
            end
            :path="mdiOpenInNew"
            class="text-portal-muted"
          />
        </UCard>
      </div>
      <div class="grid min-w-0 gap-3">
        <LocalityRelatedDataBlock
          v-if="relatedCount('locality-id-references') > 0"
          :title="t('locality.references', { number: relatedCount('locality-id-references') })"
          :component="LocalityReferences"
          :component-props="relatedProps('locality-id-references')"
        />
        <LocalityRelatedDataBlock
          v-if="relatedCount('locality-id-descriptions') > 0"
          :title="t('locality.descriptions', { number: relatedCount('locality-id-descriptions') })"
          :component="LocalityDescriptions"
          :component-props="relatedProps('locality-id-descriptions')"
        />

        <section v-if="relatedCount('locality-id-attachments') > 0" class="overflow-hidden rounded-portal-card border border-portal-border bg-portal-background shadow-sm">
          <div class="relative flex items-center gap-4 px-5 py-4 sm:px-6">
            <button
              type="button"
              class="header-focus shrink-0 font-semibold text-portal-heading after:absolute after:inset-0"
              :aria-expanded="attachmentsOpen"
              aria-controls="locality-attachments-panel"
              @click="attachmentsOpen = !attachmentsOpen"
            >
              {{ t('locality.attachments', { number: relatedCount('locality-id-attachments') }) }}
            </button>
            <div class="relative flex min-w-0 items-center gap-2 overflow-x-auto p-1">
              <button
                v-for="(photo, index) in attachmentImages"
                :key="photo.id"
                type="button"
                class="header-focus shrink-0 cursor-zoom-in overflow-hidden rounded-portal-control"
                :aria-label="`${t('portal.photoViewer.imagePreview')} ${index + 1}`"
                @click="openAttachment(index)"
              >
                <NuxtImg
                  provider="geocollections"
                  :src="photo.filename"
                  :modifiers="{ size: 'medium' }"
                  alt=""
                  class="h-20 w-28 object-cover"
                  @error="failedAttachmentPhotos.add(photo.filename)"
                />
              </button>
            </div>
            <span class="pointer-events-none ml-auto flex shrink-0 items-center" aria-hidden="true">
              <UIcon
                name="i-lucide-chevron-down"
                class="text-portal-muted transition-transform"
                :class="{ 'rotate-180': attachmentsOpen }"
              />
            </span>
          </div>
          <div
            v-show="attachmentsOpen"
            id="locality-attachments-panel"
            class="border-t border-portal-border p-4"
          >
            <LocalityAttachments v-if="attachmentsOpen" />
          </div>
          <PortalPhotoViewer
            v-if="previewOpen"
            v-model="previewOpen"
            large-preview
            :images="attachmentImages"
            :initial-slide="previewIndex"
          >
            <template #info="{ item }">
              <NuxtLink
                v-if="item"
                :to="localePath({ name: 'file-id', params: { id: item.id } })"
                class="text-portal-link underline"
              >
                {{ t('locality.viewPhotoDetails') }}
              </NuxtLink>
            </template>
          </PortalPhotoViewer>
        </section>
        <LocalityRelatedDataBlock
          v-if="relatedCount('locality-id-samples') > 0"
          :title="t('locality.samples', { number: relatedCount('locality-id-samples') })"
          :photos="previews?.samples"
          :component="LocalitySamples"
          :component-props="relatedProps('locality-id-samples')"
        />
        <LocalityRelatedDataBlock
          v-if="relatedCount('locality-id-drillcore-boxes') > 0"
          :title="t('locality.drillcoreBoxes', { number: relatedCount('locality-id-drillcore-boxes') })"
          :photos="previews?.boxes"
          thumbnail-size="small"
          :component="LocalityDrillcoreBoxes"
          :component-props="relatedProps('locality-id-drillcore-boxes')"
        />
        <LocalityRelatedDataBlock
          v-if="relatedCount('locality-id-fossils') > 0"
          :title="t('locality.fossils', { number: relatedCount('locality-id-fossils') })"
          :component="LocalityFossils"
          :component-props="relatedProps('locality-id-fossils')"
        />
        <LocalityRelatedDataBlock
          v-if="relatedCount('locality-id-specimens') > 0"
          :title="t('locality.specimens', { number: relatedCount('locality-id-specimens') })"
          :photos="previews?.specimens"
          :component="LocalitySpecimens"
          :component-props="relatedProps('locality-id-specimens')"
        />
        <LocalityRelatedDataBlock
          v-if="relatedCount('locality-id-synonyms') > 0"
          :title="t('locality.synonyms', { number: relatedCount('locality-id-synonyms') })"
          :component="LocalitySynonyms"
          :component-props="relatedProps('locality-id-synonyms')"
        />
        <LocalityRelatedDataBlock
          v-if="relatedCount('locality-id-stratotypes') > 0"
          :title="t('locality.stratotypes', { number: relatedCount('locality-id-stratotypes') })"
          :component="LocalityStratotypes"
          :component-props="relatedProps('locality-id-stratotypes')"
        />
        <LocalityRelatedDataBlock
          v-if="relatedCount('locality-id-analyses') > 0"
          :title="t('locality.analyses', { number: relatedCount('locality-id-analyses') })"
          :component="LocalityAnalyses"
          :component-props="relatedProps('locality-id-analyses')"
        />
      </div>
      <div class="mt-4">
        <LocalityGraphs
          v-if="relatedCount('locality-id-graphs') > 0"
          v-bind="relatedProps('locality-id-graphs')"
          :locality-object="locality"
          embedded
          aria-labelledby="locality-graphs-title"
          class="min-w-0 overflow-hidden rounded-portal-card border border-portal-border bg-portal-background"
        >
          <h3 id="locality-graphs-title" class="m-0 flex items-center gap-3 border-b border-portal-border bg-portal-mint/60 px-5 py-4 font-semibold text-portal-heading">
            <UIcon
              name="i-lucide-chart-no-axes-combined"
              class="size-5 text-portal-primary"
              aria-hidden="true"
            />
            {{ t('locality.graphs', { number: relatedCount('locality-id-graphs') }) }}
          </h3>
        </LocalityGraphs>
      </div>
    </section>
    <UCard
      v-if="additionalImages.length || additionalPhotoLoadFailed"
      as="section"
      :ui="localityCardUi"
      aria-labelledby="locality-additional-photos-title"
    >
      <div class="flex items-center justify-between gap-4 border-b border-portal-border bg-portal-mint/60 px-5 py-4 sm:px-6">
        <h2 id="locality-additional-photos-title" class="m-0 text-[19px] font-semibold tracking-[-0.015em] text-portal-heading">
          {{ t('locality.otherPhotos') }}
        </h2>
        <span class="text-sm tabular-nums text-portal-muted">{{ additionalTotal }}</span>
      </div>
      <div class="p-4 sm:p-5">
        <ImageBar
          large-preview
          :images="additionalImages"
          :total="additionalTotal"
          @update="getMoreAdditionalImages"
        >
          <template #tooltipInfo="{ item }">
            <div v-if="item.info.author">
              <span class="font-bold">{{ $t("locality.author") }}: </span>
              <span>{{ item.info.author }}</span>
            </div>
            <div v-if="item.info.date || item.info.dateText">
              <span class="font-bold">{{ $t("locality.date") }}: </span>
              <span v-if="item.info.date">
                {{ $formatDate(item.info.date) }}
              </span>
              <span v-else>{{ item.info.dateText }}</span>
            </div>
            <NuxtLink
              :to="localePath({ name: 'file-id', params: { id: item.id } })"
              class="header-focus mt-2 inline-flex items-center gap-1 text-sm font-semibold text-portal-link underline underline-offset-2"
            >
              {{ $t("locality.viewPhotoDetails") }}
            </NuxtLink>
          </template>
          <template #overlayInfo="{ item }">
            <div v-if="item.info.author">
              <span class="font-bold">{{ $t("locality.author") }}: </span>
              <span>{{ item.info.author }}</span>
            </div>
            <div v-if="item.info.date || item.info.dateText">
              <span class="font-bold">{{ $t("locality.date") }}: </span>
              <span v-if="item.info.date">
                {{ $formatDate(item.info.date) }}
              </span>
              <span v-else>{{ item.info.dateText }}</span>
            </div>
            <NuxtLink
              :to="localePath({ name: 'file-id', params: { id: item.id } })"
              class="header-focus mt-2 inline-flex items-center gap-1 text-sm font-semibold text-portal-link underline underline-offset-2"
            >
              {{ $t("locality.viewPhotoDetails") }}
            </NuxtLink>
          </template>
        </ImageBar>
        <PortalLoadError
          v-if="additionalPhotoLoadFailed"
          :message="t('portal.specimenGallery.failed')"
          @retry="getMoreAdditionalImages"
        />
      </div>
    </UCard>
  </div>
</template>
