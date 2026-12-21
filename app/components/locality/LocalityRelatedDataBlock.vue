<script setup lang="ts">
import type { Component } from "vue";

const props = defineProps<{
  title: string;
  initiallyOpen?: boolean;
  icon?: string;
  thumbnailSize?: "small" | "medium";
  photos?: { id: string | number; filename: string }[];
  component: Component;
  componentProps?: Record<string, unknown>;
}>();

const strip = ref<HTMLElement>();
const { width } = useElementSize(strip);
const unavailable = reactive(new Set<string>());
const gallery = computed(() => (props.photos ?? [])
  .filter(photo => !unavailable.has(photo.filename))
  .map(photo => ({
    id: Number(photo.id),
    filename: photo.filename,
    info: { title: props.title },
  })));
const visiblePhotos = computed(() => gallery.value.slice(0, Math.floor((width.value + 8) / 104)));
const previewOpen = ref(false);
const initialSlide = ref(0);
function openPreview(index: number) {
  initialSlide.value = index;
  previewOpen.value = true;
}

const expanded = ref(props.initiallyOpen === true);

function handleToggle(event: Event) {
  const element = event.currentTarget;
  if (element instanceof HTMLDetailsElement)
    expanded.value = element.open;
}
</script>

<template>
  <details
    :open="expanded"
    class="group overflow-hidden rounded-portal-card border border-portal-border bg-portal-background shadow-sm"
    @toggle="handleToggle"
  >
    <summary :class="{ 'bg-portal-mint/50': icon }" class="header-focus flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 marker:hidden hover:bg-portal-subtle sm:px-6">
      <span
        v-if="icon"
        class="grid size-11 shrink-0 place-items-center rounded-portal-card border border-portal-border bg-portal-background text-portal-primary"
        aria-hidden="true"
      >
        <UIcon :name="icon" class="size-5" />
      </span>
      <span v-if="photos?.length" class="flex min-w-0 flex-1 items-center gap-4">
        <span class="shrink-0 font-semibold text-portal-heading">{{ title }}</span>
        <span ref="strip" class="flex min-w-0 flex-1 gap-[8px]">
          <button
            v-for="(photo, index) in visiblePhotos"
            :key="photo.filename"
            type="button"
            class="header-focus shrink-0 cursor-zoom-in rounded-portal-control"
            :aria-label="`${$t('portal.photoViewer.imagePreview')} ${index + 1}`"
            @click.stop.prevent="openPreview(index)"
          >
            <NuxtImg
              provider="geocollections"
              :src="photo.filename"
              :modifiers="{ size: thumbnailSize ?? 'medium' }"
              alt=""
              loading="lazy"
              class="h-[80px] w-[96px] rounded-portal-control bg-portal-subtle object-contain"
              @error="unavailable.add(photo.filename)"
            />
          </button>
        </span>
      </span>
      <span v-else class="flex min-w-0 flex-1 flex-wrap items-center gap-4">
        <span class="min-w-0 font-semibold text-portal-heading">{{ title }}</span>
      </span>
      <span class="flex shrink-0 items-center">
        <UIcon
          name="i-lucide-chevron-down"
          class="text-portal-muted transition-transform group-open:rotate-180"
          aria-hidden="true"
        />
      </span>
    </summary>
    <div v-if="expanded" class="border-t border-portal-border p-4 sm:p-5">
      <component :is="component" v-bind="componentProps" />
    </div>
  </details>
  <PortalPhotoViewer
    v-if="previewOpen"
    v-model="previewOpen"
    :images="gallery"
    :initial-slide="initialSlide"
    large-preview
  />
</template>
