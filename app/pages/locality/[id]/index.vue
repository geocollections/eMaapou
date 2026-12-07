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
const { $apiFetch, $translate, $formatDate } = useNuxtApp();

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

const literatureUrl = computed(() => {
  const localityName = $translate({ et: props.locality.name, en: props.locality.name_en });
  return `https://kirjandus.geoloogia.info/reference/?localities=${encodeURIComponent(localityName ?? "")}`;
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

async function imageQuery({ item, rows, page }: { item: Locality; rows: number; page: number }) {
  const res = await $apiFetch<GeoloogiaListResponse>(`/localities/${item.id}/locality-images/`, {
    query: {
      expand: "attachment,attachment.author",
      fields: "attachment.id,attachment.filename,attachment.author.name,attachment.date_created,attachment.date_created_free",
      limit: rows,
      offset: rows * page,
      ordering: "sort,id",
    },
  });
  const newImages = res.results
    .map((image: any) => ({
      id: image.attachment.id,
      filename: image.attachment.filename,
      info: {
        author: image.attachment.author?.name,
        date: image.attachment.date_created,
        dateText: image.attachment.date_created_free,
      },
    })) as LocalityImage[];
  return { images: newImages, total: res.count, hasNext: !!res.next };
}

const { images, total, nextImages } = useImages(imageQuery);

async function getMoreImages() {
  await nextImages(props.locality);
}

await getMoreImages();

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
  <div class="mx-auto w-full max-w-360 space-y-5 px-4 pb-16 pt-8 sm:px-6 lg:px-10 lg:pt-10">
    <div
      class="grid grid-cols-1 items-start gap-5"
      :class="{ 'lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]': images.length > 0 }"
    >
      <UCard
        v-if="images.length > 0"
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
          <span class="text-sm tabular-nums text-portal-muted">
            {{ images.length }} / {{ total }}
          </span>
        </div>
        <div class="p-4 sm:p-5">
          <ImageBar
            :images="images"
            :total="total"
            @update="getMoreImages"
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
            </template>
          </ImageBar>
        </div>
      </UCard>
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
        <span class="shrink-0 font-mono text-[11px] tabular-nums text-portal-muted">
          {{ locality.latitude!.toFixed(4) }}, {{ locality.longitude!.toFixed(4) }}
        </span>
      </div>
      <div
        v-if="showMap"
        class="mx-5 mt-4 overflow-hidden rounded-portal-card border border-portal-border ring-0 sm:mx-6"
      >
        <MapDetail
          height="clamp(16rem, 42vh, 24rem)"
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
      <div class="grid gap-3">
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
        <LocalityRelatedDataBlock
          v-if="relatedCount('locality-id-attachments') > 0"
          :title="t('locality.attachments', { number: relatedCount('locality-id-attachments') })"
          :component="LocalityAttachments"
          :component-props="relatedProps('locality-id-attachments')"
        />
        <LocalityRelatedDataBlock
          v-if="relatedCount('locality-id-samples') > 0"
          :title="t('locality.samples', { number: relatedCount('locality-id-samples') })"
          :component="LocalitySamples"
          :component-props="relatedProps('locality-id-samples')"
        />
        <LocalityRelatedDataBlock
          v-if="relatedCount('locality-id-drillcore-boxes') > 0"
          :title="t('locality.drillcoreBoxes', { number: relatedCount('locality-id-drillcore-boxes') })"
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
        <LocalityRelatedDataBlock
          v-if="relatedCount('locality-id-graphs') > 0"
          :title="t('locality.graphs', { number: relatedCount('locality-id-graphs') })"
          :component="LocalityGraphs"
          :component-props="relatedProps('locality-id-graphs')"
        />
      </div>
    </section>
  </div>
</template>
