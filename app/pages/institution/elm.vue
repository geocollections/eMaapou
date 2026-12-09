<script setup lang="ts">
const { data: page } = await useApiFetch<any>("/web-pages/64/");

const { $translate } = useNuxtApp();

useHead({
  title: $translate({
    et: page.value.title_et,
    en: page.value.title_en,
  }),
});
</script>

<template>
  <UCard
    v-if="page"
    as="article"
    variant="soft"
    :ui="{ root: 'bg-transparent', body: 'p-0 sm:p-0' }"
  >
    <h1 class="mb-4 text-3xl font-semibold text-portal-heading">
      {{ $translate({ et: page.title_et, en: page.title_en }) }}
    </h1>
    <div
      class="max-w-prose [&_p]:mb-4"
      v-html="$translate({ et: page.content_et, en: page.content_en })"
    />
  </UCard>
</template>
