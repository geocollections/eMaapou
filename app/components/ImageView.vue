<script setup lang="ts">
defineProps<{
  items: any[];
  count: number;
  options: DataTableOptions;
  loading?: boolean;
}>();

const emit = defineEmits<{
  "update": [payload: { options: DataTableOptions }];
  "click:row": [row: number];
}>();

const { t } = useI18n();
const localePath = useLocalePath();
const img = useImage();

const cropImages = ref(true);
const showOverlay = ref(false);
const initIndex = ref(0);
function openOverlay(index: number) {
  initIndex.value = index;
  showOverlay.value = true;
}

function updateOptions(event: DataTableOptions) {
  emit("update", { options: event });
}
</script>

<template>
  <div :aria-busy="loading">
    <div class="flex flex-wrap items-center justify-between gap-3 p-3">
      <USwitch v-model="cropImages" :label="t('common.containImages')" />
      <PortalPagination
        :options="options"
        :count="count"
        :loading="loading"
        images
        @update="updateOptions"
      />
    </div>
    <p v-if="!count && !loading" class="specimen-search__message">
      {{ t('portal.common.noResults') }}
    </p>
    <div class="grid grid-cols-2 gap-3 p-3 md:grid-cols-3 xl:grid-cols-4">
      <article
        v-for="(photo, index) in items"
        :key="photo.id"
        class="overflow-hidden rounded-portal-card border border-portal-border"
      >
        <UButton
          type="button"
          color="neutral"
          variant="ghost"
          class="flex aspect-square w-full items-center justify-center rounded-none bg-portal-mint p-0"
          :aria-label="t('portal.dataTable.openNamedRecord', { name: photo.image_number || photo.id })"
          @click="openOverlay(index)"
        >
          <img
            v-if="photo.uuid_filename"
            :src="img(photo.uuid_filename, { size: 'small' }, { provider: 'geocollections' })"
            :alt="$translate({ et: photo.title, en: photo.title_en }) || ''"
            loading="lazy"
            class="h-full w-full"
            :class="cropImages ? 'object-cover' : 'object-contain'"
          >
          <UIcon
            v-else
            name="i-lucide-image"
            class="size-8"
          />
        </UButton>
        <div class="p-3 text-sm">
          <NuxtLink class="text-link" :to="localePath({ name: 'file-id', params: { id: photo.id } })">
            {{ photo.image_number || photo.id }}
          </NuxtLink>
          <p>{{ $translate({ et: photo.title, en: photo.title_en }) }}</p>
          <p class="text-portal-muted">
            {{ [photo.agent || photo.author_free, photo.date_created?.split('T')[0] || photo.date_created_free].filter(Boolean).join(' · ') }}
          </p>
        </div>
      </article>
    </div>
    <PortalPagination
      v-if="count"
      :options="options"
      :count="count"
      :loading="loading"
      images
      @update="updateOptions"
    />
    <ImageOverlay
      v-model="showOverlay"
      :initial-slide="initIndex"
      :images="items"
      :total="items.length"
    />
  </div>
</template>
