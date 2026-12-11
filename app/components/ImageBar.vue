<script setup lang="ts" generic="T">
export interface Image<T> {
  id: number;
  filename: string;
  info: T;
}

const props = defineProps<{ images: Image<T>[]; total: number; featured?: boolean; largePreview?: boolean; loadNextPage?: () => Promise<void> }>();
const emit = defineEmits<{
  update: [];
  missing: [count: number];
}>();
const imageUrl = useImage();
const failedUrls = ref(new Set<string>());
function previewUrl(filename: string, size: "small" | "medium") {
  return ([
    size,
    undefined,
    size === "small"
      ? "medium"
      : "small",
  ] as const)
    .map(candidate => imageUrl(filename, candidate
      ? { size: candidate }
      : {}, { provider: "geocollections" }))
    .find(url => !failedUrls.value.has(url));
}
const visibleImages = computed(() => props.featured
  ? props.images.filter(item => item.filename && previewUrl(item.filename, "small"))
  : props.images);
const missingCount = computed(() => props.images.length - visibleImages.value.length);
const selectedId = ref<number>();
const selected = computed(() => Math.max(0, visibleImages.value.findIndex(item => item.id === selectedId.value)));
const featuredImage = computed(() => visibleImages.value[selected.value]);

const navigating = ref(false);
const direction = ref(1);
function markFailed(event: Event) {
  const url = (event.target as HTMLImageElement).getAttribute("src");
  const current = featuredImage.value;
  const position = selected.value;
  if (!url)
    return;
  failedUrls.value.add(url);
  if (current && !previewUrl(current.filename, "small")) {
    const next = direction.value > 0
      ? position
      : position - 1;
    selectedId.value = visibleImages.value[Math.max(0, Math.min(next, visibleImages.value.length - 1))]?.id;
  }
}
async function showRelativeImage(offset: number) {
  if (navigating.value || !visibleImages.value.length)
    return;
  direction.value = offset;
  const next = selected.value + offset;
  if (next === visibleImages.value.length && props.images.length < props.total && props.loadNextPage) {
    navigating.value = true;
    try {
      await props.loadNextPage();
      await nextTick();
      if (visibleImages.value[next])
        selectedId.value = visibleImages.value[next].id;
    }
    finally {
      navigating.value = false;
    }
    return;
  }
  const count = visibleImages.value.length;
  selectedId.value = visibleImages.value[(next + count) % count]?.id;
}

defineExpose({ selected, navigating, showRelativeImage });

watch(missingCount, count => emit("missing", count));
const showOverlay = ref(false);
function loadMore() {
  emit("update");
}
const initIndex = ref(0);
function openOverlay(index: number) {
  initIndex.value = index;
  showOverlay.value = true;
}

function handleEnd() {
  loadMore();
}
</script>

<template>
  <div v-if="featured && featuredImage" class="space-y-3">
    <button
      v-if="previewUrl(featuredImage.filename, 'medium')"
      type="button"
      class="header-focus relative flex w-full cursor-zoom-in justify-center overflow-hidden rounded-portal-card bg-portal-subtle"
      :aria-label="$t('common.clickToOpen')"
      @click="openOverlay(selected)"
    >
      <img
        :src="previewUrl(featuredImage.filename, 'medium')"
        class="h-[clamp(16rem,42vw,31rem)] w-full object-contain"
        alt=""
        @error="markFailed"
      >
      <span aria-hidden="true" class="pointer-events-none absolute right-3 bottom-3 grid size-9 place-items-center rounded-portal-control border border-portal-border bg-portal-background text-portal-heading shadow-sm">
        <UIcon name="i-lucide-expand" class="size-5" />
      </span>
    </button>
    <div v-if="total - missingCount > 1" class="flex items-center gap-2 overflow-x-auto p-1">
      <button
        v-for="(item, index) in visibleImages"
        :key="item.id"
        type="button"
        class="header-focus shrink-0 overflow-hidden rounded-portal-control"
        :class="{ 'ring-2 ring-portal-primary ring-offset-2': selected === index }"
        :aria-pressed="selected === index"
        :aria-label="`${$t('common.image')} ${index + 1} / ${total - missingCount}`"
        @click="selectedId = item.id"
      >
        <img
          :src="previewUrl(item.filename, 'small')"
          alt=""
          class="h-14 w-20 object-cover"
          @error="markFailed"
        >
      </button>
      <UButton
        v-if="images.length < total"
        variant="outline"
        icon="i-lucide-plus"
        :aria-label="$t('common.showMore')"
        @click="loadMore"
      />
    </div>
    <div class="text-sm text-portal-muted">
      <slot name="tooltipInfo" :item="featuredImage" />
    </div>
  </div>
  <UButton
    v-else-if="featured && images.length < total"
    variant="outline"
    icon="i-lucide-plus"
    :aria-label="$t('common.showMore')"
    @click="loadMore"
  />
  <div v-else-if="!featured" class="portal-image-strip">
    <div
      v-for="(item, index) in images"
      :key="item.id"
      class="portal-image-strip-item"
    >
      <slot name="image" :item="item">
        <UTooltip>
          <template #content>
            <slot name="tooltipInfo" :item="item" />
          </template><UButton
            color="neutral"
            variant="ghost"
            class="portal-image-trigger"
            :aria-label="$t('common.clickToOpen')"
            @click="openOverlay(index)"
          >
            <NuxtImg
              :src="item.filename"
              provider="geocollections"
              :modifiers="{ size: 'small' }"
              height="175"
              class="portal-image-thumbnail"
            />
          </UButton>
        </UTooltip>
      </slot>
    </div><UButton
      v-if="images.length < total"
      color="neutral"
      variant="outline"
      icon="i-lucide-plus"
      :aria-label="$t('common.showMore')"
      @click="loadMore"
    />
  </div>
  <PortalPhotoViewer
    v-if="showOverlay"
    v-model="showOverlay"
    :large-preview="featured || largePreview"
    :initial-slide="initIndex"
    :images="visibleImages"
    :total="total - missingCount"
    @end="handleEnd"
  >
    <template #info="{ item }">
      <slot name="overlayInfo" :item="item" />
    </template>
  </PortalPhotoViewer>
</template>
