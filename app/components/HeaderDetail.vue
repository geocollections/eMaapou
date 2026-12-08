<script setup lang="ts">
defineProps<{
  title?: string;
}>();
</script>

<template>
  <div
    class="w-full border-b border-portal-border bg-portal-background px-4"
  >
    <div class="px-2 py-4 md:px-4 md:py-6">
      <div class="mb-1">
        <slot name="prepend" />
      </div>
      <div class="flex flex-wrap items-start gap-2 text-3xl font-medium text-portal-heading md:text-4xl">
        <slot>
          {{ title }}
        </slot>
        <slot name="titleAppend" />
      </div>
      <div>
        <slot name="sub" />
      </div>
    </div>
    <slot name="tabs" />
  </div>
</template>
