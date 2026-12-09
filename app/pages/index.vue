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
const heroImage
  = "https://files.geocollections.info/large/6d01a29b-e7b9-4fb0-be00-5565199307a1.jpg";
const photoAvailable = ref(true);
const heroPhoto = ref<HTMLImageElement | null>(null);
onMounted(() => {
  if (heroPhoto.value?.complete && !heroPhoto.value.naturalWidth)
    photoAvailable.value = false;
});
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
    title: copy.value.collections,
    description: copy.value.collectionsText,
    route: "specimen",
    links: BROWSE_TAXON_LIST.filter(
      item => item.routeName !== "stratigraphy",
    ),
  },
  {
    id: "research" as const,
    title: copy.value.research,
    description: copy.value.researchText,
    route: "sample",
    links: BROWSE_LAB_LIST.filter(item =>
      ["sample", "analytical-data", "dataset"].includes(item.routeName),
    ),
  },
  {
    id: "places" as const,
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
        class="relative isolate overflow-hidden rounded-portal-card border border-portal-border bg-portal-mint"
      >
        <div
          v-if="photoAvailable"
          class="pointer-events-none absolute inset-x-0 top-0 h-32 sm:h-40 md:inset-y-0 md:right-0 md:left-auto md:h-full md:w-[49%]"
          aria-hidden="true"
        >
          <img
            ref="heroPhoto"
            :src="heroImage"
            alt=""
            width="2000"
            height="1333"
            fetchpriority="high"
            class="h-full w-full object-cover object-[65%_50%] mask-[linear-gradient(to_bottom,black_50%,transparent)] md:mask-none"
            @error="photoAvailable = false"
          >
          <svg
            viewBox="0 0 120 400"
            preserveAspectRatio="none"
            class="absolute inset-y-0 -left-px hidden h-full w-[22%] md:block"
            aria-hidden="true"
          >
            <path d="M0 0h104c-9 49-46 61-42 105s27 59 12 104-50 73-43 113 20 55 15 78H0Z" class="fill-locality-limestone" />
            <path d="M0 0h92c-10 45-46 66-41 107s24 57 11 99-50 77-44 117 20 57 16 77H0Z" class="fill-locality-hillside" />
            <path d="M0 0h77c-8 43-45 67-40 110s26 57 12 96S4 277 6 317s16 61 12 83H0Z" class="fill-portal-mint" />
            <path
              d="M96 0c-8 45-46 65-41 106s26 59 12 100-49 77-43 116 21 59 16 78"
              class="fill-none stroke-locality-strata/65"
              vector-effect="non-scaling-stroke"
            />
          </svg>
        </div>
        <div
          class="relative px-5 pb-7 sm:px-8 sm:pb-9 md:w-[55%] md:py-10 lg:px-12 lg:py-14 xl:px-16"
          :class="photoAvailable ? 'pt-28 sm:pt-36' : 'pt-7 sm:pt-9'"
        >
          <h1 id="home-title" class="mb-5 text-portal-heading">
            <span class="block text-5xl leading-none font-bold tracking-[-.055em] sm:text-6xl lg:text-7xl">{{ t('portal.site.brand') }}</span>
            <span class="mt-3 block text-xl leading-tight font-medium tracking-tight sm:text-2xl lg:text-3xl">{{ copy.title.split('\n')[1] }}</span>
          </h1>
          <p class="mb-7 max-w-[50ch] text-base leading-relaxed text-portal-text lg:mb-8">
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
              root: 'h-full rounded-portal-card border border-portal-border shadow-none ring-0 transition-[border-color,box-shadow] duration-200 hover:border-portal-primary/40 hover:shadow-[0_12px_32px_-24px_rgba(16,33,58,0.35)] focus-within:border-portal-focus bg-portal-subtle',
              body: 'flex h-full flex-col p-6 sm:p-7',
            }"
          >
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
    </main>
    <AppFooter />
  </div>
</template>
