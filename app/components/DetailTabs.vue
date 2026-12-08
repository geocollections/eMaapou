<script setup lang="ts">
import type { HydratedTab } from "~/composables/useTabs";

const props = defineProps<{
  tabs: HydratedTab[];
}>();

const localePath = useLocalePath();
const getRouteBaseName = useRouteBaseName();
const route = useRoute();
const { t } = useI18n();

const currentTab = computed(() => {
  return props.tabs.find((tab) => {
    return tab.routeName === getRouteBaseName(route);
  }) ?? props.tabs[0]!;
});

function translateTitle(tab: HydratedTab) {
  if (tab.type === "static")
    return t(tab.title);

  if (tab.type === "dynamic")
    return t(tab.title, { number: tab.count });
}
</script>

<template>
  <nav v-if="tabs.length" class="flex flex-wrap gap-1">
    <UButton
      v-for="item in tabs"
      :key="item.routeName"
      :to="localePath({ name: item.routeName, params: route.params })"
      :variant="item === currentTab ? 'soft' : 'ghost'"
      size="sm"
    >
      {{ translateTitle(item) }}
    </UButton>
  </nav>
</template>
