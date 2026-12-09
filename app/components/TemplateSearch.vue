<script setup lang="ts">
const desktop = useMediaQuery("(min-width: 960px)", { ssrWidth: 1024 });
const collapsed = ref(false);
const mobileOpen = ref(false);
const filtersId = useId();

function closeMobileSearch() {
  mobileOpen.value = false;
}

watch(desktop, (wide) => {
  if (wide)
    closeMobileSearch();
});
</script>

<template>
  <div class="flex min-h-dvh items-start gap-0 pb-16 min-[960px]:gap-5 min-[960px]:pb-10">
    <aside
      v-if="desktop"
      class="sticky top-20 hidden max-h-[calc(100dvh-6rem)] shrink-0 overflow-y-auto rounded-portal-card border border-portal-border bg-portal-subtle p-2 min-[960px]:block"
      :class="collapsed ? 'w-14' : 'w-[300px]'"
      :aria-label="$t('portal.common.filters')"
    >
      <UButton
        color="neutral"
        variant="ghost"
        :icon="collapsed ? 'i-lucide-chevrons-right' : 'i-lucide-chevrons-left'"
        :aria-expanded="!collapsed"
        :aria-controls="filtersId"
        :aria-label="collapsed ? $t('common.showFilters') : $t('common.hideFilters')"
        @click="collapsed = !collapsed"
      >
        <span v-if="!collapsed">{{ $t('common.hideFilters') }}</span>
      </UButton>
      <div
        v-show="!collapsed"
        :id="filtersId"
        class="mt-2"
      >
        <slot name="form" :close-mobile-search="closeMobileSearch" />
      </div>
    </aside>
    <div class="min-w-0 flex-1">
      <slot name="title" />
      <slot />
    </div>
    <USlideover
      v-if="!desktop"
      v-model:open="mobileOpen"
      side="bottom"
      :title="$t('common.showSearchFields')"
      :ui="{ content: 'z-[1200] max-h-[70dvh]', overlay: 'z-[1190]', body: 'overflow-y-auto' }"
    >
      <UButton
        icon="i-lucide-search"
        class="fixed bottom-4 left-1/2 z-20 min-h-11 -translate-x-1/2 rounded-full bg-portal-primary px-5 text-white shadow-md"
      >
        {{ $t('common.searchCommand') }}
      </UButton>
      <template #body>
        <slot name="form" :close-mobile-search="closeMobileSearch" />
      </template>
    </USlideover>
  </div>
</template>
