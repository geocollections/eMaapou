<script setup lang="ts">
import type { Component } from "vue";

defineProps<{
  title: string;
  component: Component;
  componentProps?: Record<string, unknown>;
}>();

const expanded = ref(false);

function handleToggle(event: Event) {
  const element = event.currentTarget;
  if (element instanceof HTMLDetailsElement)
    expanded.value = element.open;
}
</script>

<template>
  <details
    class="overflow-hidden rounded-portal-card border border-portal-border bg-portal-background shadow-sm"
    @toggle="handleToggle"
  >
    <summary class="group flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 marker:hidden hover:bg-portal-subtle sm:px-6">
      <span class="min-w-0 font-semibold text-portal-heading">{{ title }}</span>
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
</template>
