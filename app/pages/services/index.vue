<script setup lang="ts">
import { SERVICES } from "~/constants";

definePageMeta({ layout: false });

const { t } = useI18n();
const localePath = useLocalePath();
const collectionImage = useCollectionImage();
const homeLabel = computed(() => t("portal.common.home"));
const servicesLabel = computed(() => t("portal.services.eServices"));
type ServiceId = typeof SERVICES.ids[number];

const groups = computed(() => {
  const copy: {
    introduction: string;
    external: string;
    browse: string;
    explore: string;
    photo: string;
    groups: {
      id: "collections" | "maps" | "research";
      title: string;
      description: string;
      ids: ServiceId[];
    }[];
  } = {
    introduction: t("portal.services.introduction"),
    external: t("portal.services.external"),
    browse: t("portal.services.browse"),
    explore: t("portal.services.explore"),
    photo: t("portal.services.photo"),
    groups: [
      {
        id: "collections",
        title: t("portal.services.groups.collections.title"),
        description: t("portal.services.groups.collections.description"),
        ids: [
          "geocollections",
          "kirjandus",
          "fossiilid",
          "kivid",
          "stratigraphy",
          "gmre",
          "geocase",
        ],
      },
      {
        id: "maps",
        title: t("portal.services.groups.maps.title"),
        description: t("portal.services.groups.maps.description"),
        ids: ["geologicalSurvey", "maardlad", "turba"],
      },
      {
        id: "research",
        title: t("portal.services.groups.research.title"),
        description: t("portal.services.groups.research.description"),
        ids: ["fond", "doi", "eurocore", "sarv"],
      },
    ],
  };

  return {
    ...copy,
    groups: copy.groups.map(group => ({
      ...group,
      services: group.ids.map(id => SERVICES[id]),
    })),
  };
});
</script>

<template>
  <div class="flex min-h-screen flex-col bg-portal-background font-sans text-portal-text">
    <AppBar />
    <main class="portal-content-width flex-1 pt-6 pb-10 lg:pb-12">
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
          />
          {{ homeLabel }}
        </ULink>
        <UIcon
          name="i-lucide-chevron-right"
          class="size-4"
          aria-hidden="true"
        />
        <span aria-current="page">{{ servicesLabel }}</span>
      </nav>

      <section
        aria-labelledby="services-title"
        class="relative isolate mb-8 grid items-center gap-6 overflow-hidden rounded-portal-card border border-portal-border bg-portal-mint/60 p-5 sm:p-7 md:grid-cols-[minmax(0,1fr)_minmax(0,.8fr)] lg:gap-12 lg:p-9"
      >
        <div>
          <h1
            id="services-title"
            class="mb-4 font-sans text-[32px] leading-[1.15] font-bold tracking-[-0.035em] text-portal-heading md:text-4xl"
          >
            {{ t("services.title") }}
          </h1>
          <p class="max-w-170 text-base leading-relaxed">
            {{ groups.introduction }}
          </p>
          <nav class="mt-6" :aria-label="groups.explore">
            <p class="mb-2 text-sm font-semibold text-portal-heading">
              {{ groups.explore }}
            </p>
            <ul class="flex list-none flex-wrap gap-2 p-0">
              <li v-for="group in groups.groups" :key="group.id">
                <ULink
                  raw
                  :to="`#services-${group.id}`"
                  class="header-focus inline-flex min-h-11 items-center gap-1 rounded-portal-control border border-portal-border bg-portal-background px-3 text-sm font-medium text-portal-link no-underline transition-colors hover:border-portal-border-hover hover:bg-portal-subtle"
                >
                  {{ group.title }}
                  <UIcon
                    name="i-lucide-chevron-right"
                    class="size-4 rotate-90"
                    aria-hidden="true"
                  />
                </ULink>
              </li>
            </ul>
          </nav>
        </div>
        <svg
          viewBox="0 0 320 48"
          class="pointer-events-none absolute right-0 bottom-0 -z-10 w-1/2 opacity-70 md:right-1/4 md:w-1/3"
          aria-hidden="true"
          focusable="false"
        >
          <g class="fill-none [stroke-linecap:round]">
            <path d="M3 42c41-23 74 9 111-10s57-33 88-19 57 19 115-8m-277 42c28-9 49 6 79-11s55-27 79-16 62 21 119-8m-203 34c37-16 52-28 79-16s73 17 124-9" class="stroke-locality-ripple" />
            <path d="m76 36 62-13 51 9 60-18" class="stroke-locality-bark [stroke-dasharray:3_5]" />
          </g>
          <g class="fill-locality-marker stroke-locality-reflection stroke-2">
            <circle
              cx="76"
              cy="36"
              r="4"
            /><circle
              cx="138"
              cy="23"
              r="4"
            /><circle
              cx="189"
              cy="32"
              r="4"
            /><circle
              cx="249"
              cy="14"
              r="4"
            />
          </g>
        </svg>
        <img
          :src="collectionImage('df1971c7-30f0-4cb5-bfc4-0839fe78edc0.jpg', 'medium')"
          :alt="groups.photo"
          width="2000"
          height="1333"
          class="aspect-[16/10] w-full max-w-[28rem] justify-self-center rounded-portal-card object-cover shadow-sm md:justify-self-end"
          fetchpriority="high"
        >
      </section>

      <div class="space-y-10">
        <section
          v-for="group in groups.groups"
          :id="`services-${group.id}`"
          :key="group.title"
          :aria-labelledby="`services-heading-${group.id}`"
          class="scroll-mt-24"
        >
          <div class="mb-4 grid grid-cols-[auto_1fr] items-center gap-x-4 border-b border-portal-border pb-3 sm:mb-5">
            <BrowseCategoryIllustration :category="group.id === 'maps' ? 'places' : group.id" class="row-span-2 h-14 w-[4.5rem]" />
            <h2
              :id="`services-heading-${group.id}`"
              class="mb-2 font-sans text-[22px] leading-snug font-semibold tracking-tight text-portal-heading md:text-2xl"
            >
              {{ group.title }}
            </h2>
            <p class="text-sm leading-relaxed text-portal-text">
              {{ group.description }}
            </p>
          </div>

          <ul class="grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
            <li v-for="service in group.services" :key="service.href">
              <ULink
                raw
                external
                :to="service.href"
                target="_blank"
                rel="noopener noreferrer"
                class="group flex h-full min-h-37 flex-col rounded-portal-card border border-portal-border bg-portal-background p-5 text-portal-text no-underline transition-colors hover:border-portal-border-hover hover:bg-portal-subtle focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-portal-focus"
              >
                <span class="flex items-start justify-between gap-4">
                  <span class="text-lg leading-snug font-semibold text-portal-heading group-hover:text-portal-link">
                    {{ t(service.title) }}
                  </span>
                  <UIcon
                    name="i-lucide-external-link"
                    class="mt-0.5 size-5 shrink-0 text-portal-link"
                    aria-hidden="true"
                  />
                </span>
                <span class="mt-2 text-sm leading-relaxed text-portal-text">
                  {{ t(service.description) }}
                </span>
                <span class="mt-auto inline-flex items-center gap-1 pt-4 text-sm font-medium text-portal-link">
                  {{ groups.browse }}
                  <UIcon
                    name="i-lucide-chevron-right"
                    class="size-4 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                  <span class="sr-only">({{ groups.external }})</span>
                </span>
              </ULink>
            </li>
          </ul>
        </section>
      </div>
    </main>
    <AppFooter />
  </div>
</template>
