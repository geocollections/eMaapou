<script setup lang="ts">
import type { HomePhoto } from "~/composables/useHomePhotos";

const props = defineProps<{ photo: HomePhoto; priority?: boolean; collage?: boolean }>();
const { t, locale } = useI18n();
const localePath = useLocalePath();
const failed = ref(false);
const title = computed(() => (locale.value === "en"
  ? props.photo.title_en || props.photo.locality_en || props.photo.title
  : props.photo.title || props.photo.locality)
|| t(`portal.home.photoCategories.${props.photo.category}`));
</script>

<template>
  <NuxtLink
    :to="localePath({ name: 'file-id', params: { id: photo.id } })"
    :aria-label="`${t('locality.viewPhotoDetails')}: ${title}`"
    class="header-focus group relative block min-h-0 min-w-0 overflow-hidden bg-portal-subtle"
    :class="collage ? 'rounded-none' : 'rounded-portal-card'"
  >
    <NuxtImg
      v-if="!failed"
      provider="geocollections"
      :src="photo.uuid_filename"
      :modifiers="{ size: 'medium' }"
      :alt="title"
      :loading="priority ? 'eager' : 'lazy'"
      :fetchpriority="priority ? 'high' : 'auto'"
      class="absolute inset-0 h-full w-full object-cover transition-transform duration-500 motion-safe:group-hover:scale-105"
      @error="failed = true"
    />
    <div v-else-if="!collage" class="flex h-full items-center justify-center p-4 text-portal-muted">
      {{ title }}
    </div>
    <div v-if="!collage" class="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent px-3 pt-10 pb-3 text-white sm:px-4">
      <p class="m-0 line-clamp-2 text-sm leading-snug font-medium">{{ title }}</p>
      <p v-if="photo.agent" class="m-0 mt-1 truncate text-[11px] text-white/80">{{ photo.agent }}</p>
    </div>
  </NuxtLink>
</template>
