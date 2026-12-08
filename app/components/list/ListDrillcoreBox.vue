<script setup lang="ts">
import type { DataTableOptions } from "~/constants";
import type { DrillcoreBox } from "~/pages/drillcore/[id]/boxes.vue";

const props = withDefaults(
  defineProps<{
    items: DrillcoreBox[];
    options: DataTableOptions;
    count?: number;
    showSearch?: boolean;
    isLoading?: boolean;
  }>(),
  { count: 0, showSearch: true },
);

const emit = defineEmits<{
  update: [payload: { options: DataTableOptions; search: string }];
  click: [box: DrillcoreBox, position: number];
}>();

const { t } = useI18n();
const localePath = useLocalePath();

const previewBox = ref<DrillcoreBox>();
const layers = ["stratigraphy_top", "stratigraphy_base"] as const;
const search = ref("");
const searchDebounced = useDebounce(search, 250);
watch(searchDebounced, () => {
  handleSearch();
});

function handleChange(options: DataTableOptions) {
  emit("update", { options, search: search.value });
}

function handleSearch() {
  const options = { ...props.options, page: 1 };
  emit("update", { options, search: search.value });
}

function getPosition(index: number, page: number, perPage: number) {
  return (page - 1) * perPage + index;
}
</script>

<template>
  <div>
    <div class="flex flex-wrap items-center justify-between gap-3">
      <UInput
        v-if="showSearch"
        v-model="search"
        type="search"
        icon="i-lucide-search"
        :aria-label="t('common.search')"
        :placeholder="t('common.search')"
        color="neutral"
      />
      <PortalPagination
        :options="options"
        :count="count"
        :loading="isLoading"
        @update="handleChange"
      />
    </div>
    <div class="mt-3 grid items-start gap-4 lg:grid-cols-2" :aria-busy="isLoading">
      <article
        v-for="(box, index) in items"
        :key="box.id"
        class="min-w-0 overflow-hidden rounded-portal-card border border-portal-border bg-portal-background"
      >
        <header class="flex flex-wrap items-baseline justify-between gap-2 bg-portal-mint/60 px-4 py-3">
          <h4 class="m-0 font-semibold">
            <NuxtLink
              class="header-focus text-portal-link hover:underline"
              :to="localePath({ name: 'drillcore-box-id', params: { id: box.id } })"
              @click="emit('click', box, getPosition(index, options.page, options.itemsPerPage))"
            >{{ t('drillcoreBox.nr', { number: box.number }) }}</NuxtLink>
          </h4>
          <span v-if="box.depth_start != null && box.depth_end != null" class="text-sm font-medium tabular-nums text-portal-heading">
            {{ box.depth_start }}–{{ box.depth_end }} m
          </span>
          <span v-else-if="box.depth_start != null || box.depth_end != null" class="text-sm text-portal-muted">
            {{ t(box.depth_start != null ? 'drillcoreBox.depthStart' : 'drillcoreBox.depthEnd') }}: {{ box.depth_start ?? box.depth_end }}
          </span>
        </header>
        <button
          v-if="box.image"
          type="button"
          class="header-focus relative block w-full cursor-zoom-in bg-portal-subtle"
          :aria-label="`${t('portal.photoViewer.imagePreview')}: ${t('drillcoreBox.nr', { number: box.number })}`"
          @click="previewBox = box"
        >
          <NuxtImg
            :src="box.image"
            provider="geocollections"
            :modifiers="{ size: 'medium' }"
            loading="lazy"
            alt=""
            class="aspect-[2/1] w-full object-contain"
          />
          <UIcon
            name="i-lucide-expand"
            aria-hidden="true"
            class="absolute right-2 bottom-2 size-7 rounded bg-portal-background p-1.5 text-portal-link"
          />
        </button>
        <div v-if="box.stratigraphy_top || box.stratigraphy_base || box.depth_other || box.remarks" class="grid gap-3 px-4 py-3 text-sm sm:grid-cols-2">
          <template v-for="layer in layers" :key="layer">
            <div v-if="box[layer]">
              <p class="text-xs text-portal-muted">
                {{ t(layer === 'stratigraphy_top' ? 'drillcoreBox.stratigraphyTop' : 'drillcoreBox.stratigraphyBase') }}
              </p>
              <NuxtLink class="text-portal-link underline" :to="localePath({ name: 'stratigraphy-id', params: { id: box[layer].id } })">
                {{ $translate({ et: box[layer].name, en: box[layer].name_en }) }}
              </NuxtLink>
            </div>
          </template>
          <p v-if="box.depth_other">
            {{ t('drillcoreBox.depthOther') }}: {{ box.depth_other }}
          </p>
          <p v-if="box.remarks" class="sm:col-span-2">
            {{ t('drillcoreBox.remarks') }}: {{ box.remarks }}
          </p>
        </div>
        <footer class="border-t border-portal-border px-4 py-3">
          <NuxtLink
            class="header-focus inline-flex items-center gap-2 text-sm font-semibold text-portal-link underline underline-offset-2"
            :to="localePath({ name: 'drillcore-box-id', params: { id: box.id } })"
            @click="emit('click', box, getPosition(index, options.page, options.itemsPerPage))"
          >
            {{ t('drillcoreBox.viewDetails') }}
            <UIcon name="i-lucide-arrow-right" aria-hidden="true" />
          </NuxtLink>
        </footer>
      </article>
    </div>
    <UModal
      v-if="previewBox"
      :open="true"
      :title="t('drillcoreBox.nr', { number: previewBox.number })"
      :ui="{ content: 'portal-photo-preview-dialog' }"
      @update:open="open => { if (!open) previewBox = undefined }"
    >
      <template #body>
        <NuxtImg
          v-if="previewBox.image"
          :src="previewBox.image"
          provider="geocollections"
          :modifiers="{ size: 'medium' }"
          :alt="t('drillcoreBox.nr', { number: previewBox.number })"
          class="max-h-[78vh] w-full object-contain"
        />
      </template>
    </UModal>
  </div>
</template>
