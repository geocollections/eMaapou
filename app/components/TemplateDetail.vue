<script setup lang="ts">
defineProps<{ showSimilar?: boolean; topPadding?: number }>();
const collapsed = ref(false);
const mobileOpen = ref(false);
function closeMobileSearch() {
  mobileOpen.value = false;
}
</script>

<template>
  <div class="flex items-start">
    <aside
      v-if="showSimilar"
      class="sticky top-0 hidden max-h-dvh shrink-0 overflow-y-auto border-r border-portal-border p-2 lg:block"
      :class="collapsed ? 'w-14' : 'w-72'"
    >
      <UButton
        variant="ghost"
        :icon="collapsed ? 'i-lucide-panel-left-open' : 'i-lucide-panel-left-close'"
        :aria-expanded="!collapsed"
        :aria-label="$t(collapsed ? 'common.showSimilar' : 'common.hideSimilar')"
        @click="collapsed = !collapsed"
      />
      <div v-if="!collapsed">
        <slot name="drawer" :close-mobile-search="closeMobileSearch" />
      </div>
    </aside>
    <div
      class="min-w-0 flex-1 pb-10"
      :class="{ 'pt-12 lg:pt-22': topPadding === undefined }"
      :style="topPadding ? { paddingTop: `${topPadding}px` } : undefined"
    >
      <slot name="title" />
      <slot />
    </div>
    <USlideover
      v-if="showSimilar"
      v-model:open="mobileOpen"
      side="bottom"
      :title="$t('common.similar')"
    >
      <UButton class="fixed bottom-3 left-1/2 z-40 -translate-x-1/2 lg:hidden" icon="i-lucide-list">
        <slot name="mobileDrawerFabContent">
          {{ $t('common.similar') }}
        </slot>
      </UButton>
      <template #body>
        <slot name="drawer" :close-mobile-search="closeMobileSearch" />
      </template>
    </USlideover>
  </div>
</template>
