<script setup lang="ts" generic="T extends { id: number }">
import type { RouteLocationRaw } from "vue-router";

const props = withDefaults(
  defineProps<{
    results: T[];
    page: number;
    perPage?: number;
    totalResults: number;
    searchRoute: RouteLocationRaw;
    getResultRoute: (item: T) => RouteLocationRaw;
    showCheck?: boolean;
  }>(),
  { perPage: 10, showCheck: true },
);

const emit = defineEmits<{
  "page:previous": [page: number];
  "page:next": [page: number];
  "select": [value: { index: number; id: number }];
}>();

const itemRefs = ref<Record<number, any>>({});

const route = useRoute();
const hasNext = computed(() => props.page * props.perPage < props.totalResults);

onMounted(() => {
  nextTick(() => {
    scrollToCurrent();
  });
});

watch(() => props.results, () => {
  nextTick(() => {
    scrollToCurrent();
  });
});

function scrollToCurrent() {
  if (!Object.keys(itemRefs.value).includes(route.params.id as string))
    return;
  itemRefs.value[Number.parseInt(route.params.id as string)]?.$el?.scrollIntoView({ block: "center" });
}
</script>

<template>
  <div class="space-y-2">
    <UButton
      :to="searchRoute"
      variant="ghost"
      icon="i-lucide-arrow-left"
    >
      <slot name="parentTitle">
        {{ $t('common.similar') }}
      </slot>
    </UButton>
    <template v-for="position in ['top', 'bottom']" :key="position">
      <div class="flex items-center justify-between">
        <UButton
          variant="ghost"
          icon="i-lucide-chevron-left"
          :aria-label="$t('portal.common.previousPage')"
          :disabled="page <= 1"
          @click="emit('page:previous', page - 1)"
        />
        <span>{{ page }}</span>
        <UButton
          variant="ghost"
          icon="i-lucide-chevron-right"
          :aria-label="$t('portal.common.nextPage')"
          :disabled="!hasNext"
          @click="emit('page:next', page + 1)"
        />
      </div>
      <nav v-if="position === 'top'" class="grid divide-y divide-portal-border">
        <ULink
          v-for="(item, index) in results"
          :key="item.id"
          :ref="(el: any) => itemRefs[item.id] = el"
          class="block rounded p-2 text-sm"
          active-class="bg-portal-selected"
          :to="getResultRoute(item)"
          @click="emit('select', { index, id: item.id })"
        >
          <slot
            name="itemTitle"
            :item="item"
            :index="index"
          />
          <div class="text-portal-muted">
            <slot
              name="itemSubtitle"
              :item="item"
              :index="index"
            />
          </div>
          <UIcon v-if="showCheck && String(item.id) === route.params.id" name="i-lucide-check" />
        </ULink>
      </nav>
    </template>
  </div>
</template>
