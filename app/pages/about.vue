<script setup lang="ts">
import { SERVICES } from "~/constants";

definePageMeta({ layout: false });
const { t } = useI18n();
const localePath = useLocalePath();
const collectionImage = useCollectionImage();
const text = computed(() => ({
  home: t("portal.common.home"),
  about: t("portal.about.about"),
  title: t("portal.about.title"),
  subtitle: t("portal.about.subtitle"),
  intro: t("portal.about.intro"),
  dataDescription: t("portal.about.dataDescription"),
  searchDescription: t("portal.about.searchDescription"),
  photo: t("portal.about.photo"),
  explore: t("portal.about.explore"),
  collections: t("portal.about.collections"),
  collectionsText: t("portal.about.collectionsText"),
  collectionsAction: t("portal.about.collectionsAction"),
  research: t("portal.about.research"),
  researchText: t("portal.about.researchText"),
  researchAction: t("portal.about.researchAction"),
  places: t("portal.about.places"),
  placesText: t("portal.about.placesText"),
  placesAction: t("portal.about.placesAction"),
  sarv: t("portal.about.sarv"),
  sarvText: t("portal.about.sarvText"),
  institutions: t("portal.about.institutions"),
  institutionAction: t("portal.about.institutionAction"),
  providers: t("portal.about.providers"),
  providersNote: t("portal.about.providersNote"),
  website: t("portal.about.website"),
  resources: t("portal.about.resources"),
  browse: t("portal.about.browse"),
  browseText: t("portal.about.browseText"),
  browseAction: t("portal.about.browseAction"),
  services: t("portal.about.services"),
  servicesText: t("portal.about.servicesText"),
  servicesAction: t("portal.about.servicesAction"),
  externalNote: t("portal.about.externalNote"),
}));
const groups = computed(() => [
  {
    category: "collections" as const,
    title: text.value.collections,
    description: text.value.collectionsText,
    action: text.value.collectionsAction,
    path: "/specimen",
  },
  {
    category: "research" as const,
    title: text.value.research,
    description: text.value.researchText,
    action: text.value.researchAction,
    path: "/sample",
  },
  {
    category: "places" as const,
    title: text.value.places,
    description: text.value.placesText,
    action: text.value.placesAction,
    path: "/locality",
  },
]);
const institutions = computed(() => [
  {
    title: t("portal.about.taltechDepartmentOfGeology"),
    path: "/institution/git",
  },
  {
    title: t("portal.about.universityOfTartuNaturalHistoryMuseum"),
    path: "/institution/tug",
  },
  {
    title: t("portal.about.universityOfTartuDepartmentOfGeology"),
    path: "/institution/tugo",
  },
  {
    title: t("portal.about.estonianMuseumOfNaturalHistory"),
    path: "/institution/elm",
  },
]);
const providers = computed(() => [
  {
    title: t("portal.about.geologicalSurveyOfEstonia"),
    href: "https://egt.ee",
  },
  {
    title: t("portal.about.estonianLandBoard"),
    href: "https://maaamet.ee",
  },
  {
    title: t("portal.about.environmentalBoard"),
    href: "https://keskkonnaamet.ee",
  },
]);
useHead(() => ({ title: text.value.title }));
useSeoMeta({
  description: () => text.value.intro,
});
</script>

<template>
  <div class="flex min-h-screen flex-col bg-portal-background font-sans text-portal-text">
    <AppBar />
    <main
      class="portal-content-width flex-1 pt-6 pb-10 lg:pb-12"
    >
      <nav
        :aria-label="t('portal.common.breadcrumb')"
        class="mb-6 flex items-center gap-2 text-[13px] text-portal-muted"
      >
        <ULink
          :to="localePath('/')"
          raw
          class="header-focus inline-flex min-h-6 items-center gap-2 text-portal-text hover:text-portal-link"
        >
          <UIcon
            name="i-lucide-house"
            class="size-4"
            aria-hidden="true"
          />{{ text.home }}
        </ULink>
        <UIcon
          name="i-lucide-chevron-right"
          class="size-4"
          aria-hidden="true"
        /><span aria-current="page">{{ text.about }}</span>
      </nav>
      <section
        aria-labelledby="about-title"
        class="relative isolate mb-8 grid items-center gap-6 overflow-hidden rounded-portal-card border border-portal-border bg-portal-mint/60 p-5 sm:p-7 md:grid-cols-[minmax(0,1fr)_minmax(0,.8fr)] lg:gap-12 lg:p-9"
      >
        <div>
          <h1
            id="about-title"
            class="mb-4 font-sans text-[32px] leading-[1.15] font-bold tracking-[-0.035em] text-portal-heading md:text-4xl"
          >
            {{ text.title }}
          </h1>
          <p
            class="mb-4 max-w-lg text-xl leading-snug tracking-tight text-portal-link md:text-[22px]"
          >
            {{ text.subtitle }}
          </p>
          <div class="max-w-170 space-y-4 text-base leading-relaxed">
            <p>{{ text.intro }}</p>
            <p>{{ text.dataDescription }}</p>
            <p>{{ text.searchDescription }}</p>
          </div>
        </div>
        <svg
          viewBox="0 0 320 48"
          class="pointer-events-none absolute right-0 bottom-0 -z-10 w-1/2 opacity-70 md:right-1/4 md:w-1/3"
          aria-hidden="true"
          focusable="false"
        >
          <path d="M3 47q54-4 86-17t61-8q42 6 79-12t88-8v22q-41-1-71 9t-90 3q-38-4-70 5T3 47Z" class="fill-locality-limestone" />
          <path d="M35 47q33-3 62-14t56-7q42 6 78-10t87-9m-219 31q31-10 59-7t62-6m17-6 28-9m-92 21-4 5m92-25-3 4" class="fill-none stroke-locality-strata" />
        </svg>
        <img
          :src="collectionImage('6198cc14-5312-4fb4-8e4c-1b9820d6cd46.jpg', 'medium')"
          :alt="text.photo"
          width="3320"
          height="2136"
          class="aspect-[16/10] w-full max-w-[28rem] justify-self-center rounded-portal-card object-cover shadow-sm md:justify-self-end"
          fetchpriority="high"
        >
      </section>
      <section aria-labelledby="explore-title" class="mb-10 lg:mb-12">
        <h2
          id="explore-title"
          class="mb-5 font-sans text-[22px] leading-snug font-semibold tracking-tight text-portal-heading md:text-2xl"
        >
          {{ text.explore }}
        </h2>
        <div class="grid gap-4 md:grid-cols-3">
          <ULink
            v-for="group in groups"
            :key="group.path"
            :to="localePath(group.path)"
            raw
            class="about-card group bg-portal-subtle md:min-h-40 md:flex-col md:p-6"
          >
            <div class="flex min-w-0 flex-1 flex-col">
              <BrowseCategoryIllustration :category="group.category" class="mb-3 h-14 w-[4.5rem]" />
              <h3 class="about-card-title tracking-tight">
                {{ group.title }}
              </h3>
              <p class="mb-4 flex-1 text-sm leading-relaxed">
                {{ group.description }}
              </p>
              <span class="about-card-action">{{ group.action
              }}<UIcon
                name="i-lucide-chevron-right"
                class="size-4"
                aria-hidden="true"
              /></span>
            </div>
          </ULink>
        </div>
      </section>
      <section aria-labelledby="sarv-title" class="mb-10 lg:mb-12">
        <h2
          id="sarv-title"
          class="mb-3 font-sans text-[22px] leading-snug font-semibold tracking-tight text-portal-heading md:text-2xl"
        >
          {{ text.sarv }}
        </h2>
        <p class="mb-8 max-w-210 text-base leading-relaxed">
          {{ text.sarvText }}
        </p>
        <div class="grid gap-8 lg:grid-cols-[1.7fr_1fr] lg:gap-10">
          <section class="min-w-0 py-2" aria-labelledby="institutions-title">
            <h3
              id="institutions-title"
              class="mb-5 font-sans text-lg leading-snug font-semibold text-portal-heading"
            >
              {{ text.institutions }}
            </h3>
            <div class="grid gap-4 sm:grid-cols-2">
              <ULink
                v-for="institution in institutions"
                :key="institution.path"
                :to="localePath(institution.path)"
                raw
                class="about-card group min-h-24 items-center border border-portal-border p-5"
              >
                <div>
                  <h4
                    class="mb-2 font-sans text-sm leading-snug font-semibold text-portal-heading"
                  >
                    {{ institution.title }}
                  </h4>
                  <span class="about-card-action">{{ text.institutionAction
                  }}<UIcon
                    name="i-lucide-chevron-right"
                    class="size-4"
                    aria-hidden="true"
                  /></span>
                </div>
              </ULink>
            </div>
          </section>
          <section
            class="rounded-portal-card bg-portal-subtle p-5 md:p-6"
            aria-labelledby="providers-title"
          >
            <p class="mb-2 text-[13px] font-medium text-portal-link">
              {{ text.providersNote }}
            </p>
            <h3
              id="providers-title"
              class="mb-4 font-sans text-lg leading-snug font-semibold text-portal-heading"
            >
              {{ text.providers }}
            </h3>
            <div class="grid gap-2">
              <ULink
                v-for="provider in providers"
                :key="provider.href"
                :to="provider.href"
                target="_blank"
                rel="noopener noreferrer"
                raw
                class="about-card group items-center gap-3 p-3"
              >
                <div>
                  <h4
                    class="mb-1 font-sans text-sm leading-snug font-semibold text-portal-heading"
                  >
                    {{ provider.title }}
                  </h4>
                  <span class="about-card-action">{{ text.website
                  }}<UIcon
                    name="i-lucide-external-link"
                    class="size-4"
                    aria-hidden="true"
                  /></span>
                </div>
              </ULink>
            </div>
          </section>
        </div>
      </section>
      <section aria-labelledby="resources-title" class="pt-0">
        <h2
          id="resources-title"
          class="mb-5 font-sans text-[22px] leading-snug font-semibold tracking-tight text-portal-heading md:text-2xl"
        >
          {{ text.resources }}
        </h2>
        <div class="grid gap-4 md:grid-cols-2">
          <ULink
            :to="localePath('/specimen')"
            raw
            class="about-card group bg-portal-subtle"
          >
            <div>
              <h3 class="about-card-title tracking-tight">
                {{ text.browse }}
              </h3>
              <p class="mb-2 text-sm leading-relaxed">
                {{ text.browseText }}
              </p>
              <span class="about-card-action">{{ text.browseAction
              }}<UIcon
                name="i-lucide-chevron-right"
                class="size-4"
                aria-hidden="true"
              /></span>
            </div>
          </ULink>
          <UPopover
            :content="{ align: 'end', collisionPadding: 16 }"
            :ui="{
              content: 'header-panel z-[1200] w-[min(600px,calc(100vw-32px))]',
            }"
          >
            <UButton
              color="neutral"
              variant="ghost"
              class="about-card group w-full bg-portal-subtle items-start justify-start p-5 text-left font-normal"
            >
              <span><span class="about-card-title block">{{ text.services }}</span><span class="mb-2 block text-sm leading-relaxed">{{
                text.servicesText
              }}</span><span class="about-card-action">{{ text.servicesAction
              }}<UIcon
                name="i-lucide-chevron-right"
                class="size-4"
                aria-hidden="true"
              /></span></span>
            </UButton>
            <template #content>
              <div class="max-h-[65dvh] overflow-y-auto p-6">
                <h3 class="header-menu-heading">
                  {{ text.services }}
                </h3>
                <p class="header-menu-description">
                  {{ text.externalNote }}
                </p>
                <div class="grid sm:grid-cols-2">
                  <UButton
                    v-for="id in SERVICES.ids"
                    :key="id"
                    :href="SERVICES[id].href"
                    target="_blank"
                    rel="noopener noreferrer"
                    variant="ghost"
                    color="neutral"
                    class="header-menu-link"
                  >
                    {{ $t(SERVICES[id].title)
                    }}<UIcon
                      name="i-lucide-external-link"
                      class="size-4 shrink-0"
                      aria-hidden="true"
                    />
                  </UButton>
                </div>
              </div>
            </template>
          </UPopover>
        </div>
      </section>
    </main>
    <AppFooter />
  </div>
</template>
