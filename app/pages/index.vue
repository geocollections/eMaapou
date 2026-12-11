<script setup lang="ts">
import {
  mdiChevronRight,
  mdiMagnify,
  mdiOpenInNew,
} from "@mdi/js";
import {
  BROWSE_GEOLOGY_LIST,
  BROWSE_LAB_LIST,
  BROWSE_TAXON_LIST,
  SERVICES,
} from "~/constants";

definePageMeta({ layout: false });
const { t } = useI18n();
const localePath = useLocalePath();
const query = ref("");
const { data: homePhotos } = await useHomePhotos();

const photoGroups = computed(() => ({
  collections: homePhotos.value.filter(photo => photo.category === "collections"),
  places: homePhotos.value.filter(photo => photo.category === "places"),
  research: homePhotos.value.filter(photo => photo.category === "research"),
}));
function photoRound(index: number) {
  return [photoGroups.value.places[index], photoGroups.value.collections[index], photoGroups.value.research[index]]
    .filter((photo): photo is NonNullable<typeof photo> => !!photo);
}
const heroBackgrounds = [
  { id: 195377, filename: "1029d5d9-c4b5-4c67-bad6-a840cea12e53.jpg" },
  { id: 195098, filename: "ed97029a-45eb-4abc-86e1-ef8d22dc0da2.jpg" },
  { id: 121555, filename: "c33b841e-c7d8-4951-bd9a-3cdc18e4e343.jpg" },
  { id: 121466, filename: "8c7b44a7-3dc4-4e50-8554-8b745f846514.jpg" },
];
const heroPhotoIndex = useState("home-hero-photo", () => Math.floor(Math.random() * heroBackgrounds.length));
const heroBackground = computed(() => heroBackgrounds[heroPhotoIndex.value]!);
const closingPhotos = computed(() => [
  ...photoRound(0),
  ...photoRound(1),
  ...photoRound(2),
].slice(0, 8));
const closingLayout = [
  "col-span-2 row-span-2 md:col-span-3",
  "md:col-span-2",
  "md:row-span-2",
  "col-span-2 md:col-span-2",
  "row-span-2 md:col-span-2",
  "md:col-span-2",
  "md:col-span-2 md:row-span-2",
  "col-span-2 md:col-span-2",
];
const copy = computed(() => ({
  title: t("portal.home.title"),
  intro: t("portal.home.intro"),
  search: t("portal.common.searchAll"),
  placeholder: t("portal.home.placeholder"),
  submit: t("portal.home.submit"),
  browse: t("portal.home.browse"),
  collections: t("portal.home.collections"),
  collectionsText: t("portal.home.collectionsText"),
  research: t("portal.home.research"),
  researchText: t("portal.home.researchText"),
  places: t("portal.home.places"),
  placesText: t("portal.home.placesText"),
  services: t("portal.home.services"),
  allServices: t("portal.home.allServices"),
  external: t("portal.home.external"),
  repositoryText: t("portal.home.repositoryText"),
  literatureText: t("portal.home.literatureText"),
}));
const categories = computed(() => [
  {
    id: "collections" as const,
    image: "7c0d136d-4a38-4a86-95fb-b56d7cbf061d.jpg",
    title: copy.value.collections,
    description: copy.value.collectionsText,
    route: "specimen",
    links: BROWSE_TAXON_LIST.filter(
      item => item.routeName !== "stratigraphy",
    ),
  },
  {
    id: "research" as const,
    image: "3a0956da-0d73-4289-be89-a3b15639f23d.jpg",
    title: copy.value.research,
    description: copy.value.researchText,
    route: "sample",
    links: BROWSE_LAB_LIST.filter(item =>
      ["sample", "analytical-data", "dataset"].includes(item.routeName),
    ),
  },
  {
    id: "places" as const,
    image: "65487425-ab4e-4949-b30b-a4f67cab2e68.jpg",
    title: copy.value.places,
    description: copy.value.placesText,
    route: "locality",
    links: [
      ...BROWSE_GEOLOGY_LIST.filter(item =>
        ["locality", "drillcore"].includes(item.routeName),
      ),
      ...BROWSE_TAXON_LIST.filter(item => item.routeName === "stratigraphy"),
    ],
  },
]);
const featuredServices = computed(() => [
  {
    id: "kirjandus",
    service: SERVICES.kirjandus,
    description: copy.value.literatureText,
  },
  {
    id: "maavara",
    service: SERVICES.maavara,
    description: t(SERVICES.maavara.description),
  },
  {
    id: "doi",
    service: SERVICES.doi,
    description: copy.value.repositoryText,
  },
]);
async function search() {
  const value = query.value.trim();
  if (value) {
    await navigateTo(localePath({
      name: "search",
      query: { q: value },
    }));
  }
}
useHead(() => ({
  title: t("portal.home.geoscienceDataEstonia"),
}));
useSeoMeta({
  description: () => copy.value.intro,
});
</script>

<template>
  <div
    class="flex min-h-screen flex-col bg-portal-background font-sans text-portal-text"
  >
    <AppBar />
    <main
      class="portal-content-width pt-8 pb-4 lg:pt-10 lg:pb-6"
    >
      <section
        aria-labelledby="home-title"
        class="relative isolate overflow-hidden rounded-portal-card bg-portal-heading"
      >
        <NuxtImg
          :key="heroBackground.id"
          provider="geocollections"
          :src="heroBackground.filename"
          :modifiers="{ size: 'large' }"
          alt=""
          fetchpriority="high"
          loading="eager"
          class="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div class="pointer-events-none absolute inset-0 bg-gradient-to-t from-portal-heading via-portal-heading/65 to-portal-heading/10 lg:bg-gradient-to-r lg:from-portal-heading/95 lg:via-portal-heading/65 lg:to-transparent" aria-hidden="true" />
        <div class="relative px-6 pt-48 pb-24 sm:px-10 sm:pt-56 lg:w-[62%] lg:px-14 lg:py-24 xl:w-[57%] xl:px-16">
          <h1 id="home-title" class="mb-5 text-white">
            <span class="block text-5xl leading-none font-bold tracking-[-.055em] sm:text-6xl lg:text-7xl">{{ t('portal.site.brand') }}</span>
            <span class="mt-3 block text-xl leading-tight font-medium tracking-tight sm:text-2xl lg:text-3xl">{{ copy.title.split('\n')[1] }}</span>
          </h1>
          <p class="mb-7 max-w-[50ch] text-base leading-relaxed text-white/90 lg:mb-8">
            {{ copy.intro }}
          </p>
          <form
            role="search"
            :aria-label="copy.search"
            class="flex w-full max-w-[38rem] items-center gap-2 rounded-xl border border-portal-border bg-portal-background p-1 shadow-[0_8px_28px_-16px_rgba(16,33,58,0.3)] focus-within:outline-3 focus-within:outline-offset-3 focus-within:outline-portal-focus"
            @submit.prevent="search"
          >
            <label class="sr-only" for="home-search">{{ copy.search }}</label>
            <UInput
              id="home-search"
              v-model="query"
              type="search"
              :placeholder="copy.placeholder"
              required
              color="neutral"
              variant="none"
              class="min-w-0 flex-1"
              :ui="{
                base: 'h-11 rounded-portal-control bg-transparent pl-10 text-base text-portal-text placeholder:text-portal-muted ring-0 focus-visible:ring-0',
                leading: 'pl-3',
              }"
            >
              <template #leading>
                <svg
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                  class="size-5 text-portal-muted"
                >
                  <path :d="mdiMagnify" /></svg>
              </template>
            </UInput>
            <UButton
              type="submit"
              color="neutral"
              variant="solid"
              class="header-focus h-11 shrink-0 justify-center rounded-portal-control bg-portal-primary px-5 text-sm font-semibold text-white hover:bg-portal-primary-hover"
            >
              {{ copy.submit }}
            </UButton>
          </form>
        </div>
        <div class="absolute right-6 bottom-6 z-10 flex items-center gap-2 rounded-full bg-portal-heading/30 px-3 py-2 backdrop-blur-sm sm:right-8">
          <button
            v-for="(photo, index) in heroBackgrounds"
            :key="photo.id"
            type="button"
            :aria-label="`${t('common.image')} ${index + 1}`"
            :aria-pressed="heroPhotoIndex === index"
            class="header-focus flex size-9 items-center justify-center rounded-full"
            @click="heroPhotoIndex = index"
          >
            <span class="block h-2 rounded-full transition-all" :class="heroPhotoIndex === index ? 'w-6 bg-white' : 'w-2 bg-white/50'" />
          </button>
        </div>
        <svg
          viewBox="0 0 1400 65"
          preserveAspectRatio="none"
          class="pointer-events-none absolute inset-x-0 bottom-0 h-12 w-full opacity-25"
          aria-hidden="true"
        >
          <path d="M0 55C250 5 400 80 700 35S1100 5 1400 40M0 65C250 15 400 90 700 45S1100 15 1400 50" class="fill-none stroke-white" />
        </svg>
      </section>

      <section aria-labelledby="home-browse-title" class="mt-10 lg:mt-14">
        <h2
          id="home-browse-title"
          class="mb-5 text-[22px] leading-snug font-semibold tracking-tight text-portal-heading md:text-2xl"
        >
          {{ copy.browse }}
        </h2>
        <div class="grid gap-4 md:grid-cols-3">
          <UCard
            v-for="category in categories"
            :key="category.id"
            as="article"
            :ui="{
              root: 'h-full rounded-portal-card border border-portal-ocean-border shadow-none ring-0 transition-[border-color,box-shadow] duration-200 hover:border-portal-primary/40 hover:shadow-[0_12px_32px_-24px_rgba(16,33,58,0.35)] focus-within:border-portal-focus bg-portal-ocean-light',
              body: 'flex h-full flex-col p-6 sm:p-7',
            }"
          >
            <NuxtLink
              :to="localePath({ name: category.route })"
              :aria-label="category.title"
              class="header-focus group relative mb-5 block h-48 overflow-hidden rounded-portal-card bg-portal-background sm:h-56"
            >
              <NuxtImg
                provider="geocollections"
                :src="category.image"
                :modifiers="{ size: 'medium' }"
                :alt="category.title"
                loading="lazy"
                class="absolute inset-0 h-full w-full object-cover transition-transform duration-500 motion-safe:group-hover:scale-105"
              />
            </NuxtLink>
            <ULink
              raw
              :to="localePath({ name: category.route })"
              class="header-focus group flex min-h-11 items-center gap-3 rounded-portal-control text-portal-heading no-underline"
            >
              <BrowseCategoryIllustration :category="category.id" class="h-14 w-[4.5rem] shrink-0" />
              <h3
                class="text-xl leading-snug font-semibold tracking-tight group-hover:text-portal-link group-hover:underline group-hover:underline-offset-4"
              >
                {{ category.title }}
              </h3>
            </ULink>
            <p
              class="mt-2 mb-5 flex-1 text-sm leading-relaxed text-portal-muted"
            >
              {{ category.description }}
            </p>
            <nav
              :aria-label="category.title"
              class="flex flex-wrap items-center gap-2"
            >
              <ULink
                v-for="item in category.links"
                :key="item.routeName"
                raw
                :to="localePath({ name: item.routeName })"
                class="header-focus inline-flex min-h-11 items-center rounded-portal-control bg-portal-background/80 px-3 text-sm font-medium text-portal-link transition-colors hover:bg-portal-primary hover:text-white focus-visible:bg-portal-primary focus-visible:text-white"
              >
                {{ $t(item.label) }}
              </ULink>
            </nav>
          </UCard>
        </div>
      </section>

      <div
        class="mt-12 grid items-stretch gap-8 lg:mt-16 lg:grid-cols-[1.1fr_1fr] lg:gap-10"
      >
        <TheNewsCard />
        <UCard
          as="section"
          aria-labelledby="home-services-title"
          :ui="{
            root: 'h-full rounded-portal-card border border-portal-border bg-portal-subtle p-6 shadow-none ring-0 divide-portal-border sm:p-7',
            header: 'p-0 pb-4 sm:p-0 sm:pb-4',
            body: 'p-0 pt-2 sm:p-0 sm:pt-2',
          }"
        >
          <template #header>
            <div class="flex flex-wrap items-center justify-between gap-x-3">
              <h2
                id="home-services-title"
                class="text-[22px] font-semibold tracking-tight text-portal-heading md:text-2xl"
              >
                {{ copy.services }}
              </h2>
              <UButton
                :to="localePath({ name: 'services' })"
                color="neutral"
                variant="ghost"
                class="header-focus min-h-11 gap-1 rounded-portal-control px-0 text-sm font-medium text-portal-link hover:bg-transparent hover:underline"
              >
                {{ copy.allServices }}
                <svg
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                  class="size-4"
                >
                  <path :d="mdiChevronRight" />
                </svg>
              </UButton>
            </div>
          </template>
          <ul class="m-0 list-none space-y-1 p-0">
            <li v-for="item in featuredServices" :key="item.id">
              <ULink
                raw
                :href="item.service.href"
                target="_blank"
                rel="noopener noreferrer"
                class="header-focus group -mx-3 flex min-h-11 items-start gap-3 rounded-portal-control px-3 py-4 text-portal-text no-underline transition-colors hover:bg-portal-subtle"
              >
                <div class="min-w-0 flex-1">
                  <h3
                    class="mb-1 text-base leading-snug font-semibold tracking-tight text-portal-heading group-hover:text-portal-link md:text-lg"
                  >
                    {{ $t(item.service.title) }}
                  </h3>
                  <p class="text-sm leading-relaxed">
                    {{ item.description }}
                  </p>
                </div>
                <svg
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                  class="mt-1 size-4 shrink-0 text-portal-muted"
                >
                  <path :d="mdiOpenInNew" /></svg><span class="sr-only">({{ copy.external }})</span>
              </ULink>
            </li>
          </ul>
        </UCard>
      </div>
      <section
        v-if="closingPhotos.length"
        aria-labelledby="home-photos-title"
        class="mt-12 mb-6 overflow-hidden rounded-portal-card border border-portal-ocean-border bg-portal-ocean-light text-portal-heading lg:mt-16"
      >
        <div class="flex flex-wrap items-end justify-between gap-4 px-5 py-7 sm:px-8 lg:px-10 lg:py-10">
          <div>
            <p class="mb-2 text-xs font-semibold tracking-widest text-portal-primary uppercase">
              {{ t('portal.site.brand') }}
            </p>
            <h2 id="home-photos-title" class="m-0 text-2xl font-semibold tracking-tight text-portal-heading sm:text-3xl">
              {{ t('portal.home.photoJourney') }}
            </h2>
            <p class="mt-2 mb-0 max-w-xl text-sm leading-relaxed text-portal-text">
              {{ t('portal.home.photoJourneyText') }}
            </p>
          </div>
          <UButton
            :to="localePath({ name: 'search-photos' })"
            variant="outline"
            color="neutral"
            trailing-icon="i-lucide-arrow-up-right"
            class="border-portal-primary text-portal-primary hover:border-portal-primary-hover hover:bg-portal-primary hover:text-white"
          >
            {{ t('portal.home.explorePhotos') }}
          </UButton>
        </div>
        <div class="grid auto-rows-[9rem] grid-cols-2 gap-1 md:auto-rows-[10rem] md:grid-cols-6 lg:auto-rows-[12rem]">
          <HomePhotoTile
            v-for="(photo, index) in closingPhotos"
            :key="photo.id"
            :photo="photo"
            collage
            :class="closingLayout[index]"
          />
        </div>
      </section>
    </main>
    <AppFooter />
  </div>
</template>
