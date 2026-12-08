<script setup lang="ts">
defineProps<{ message: string }>();
defineEmits<{ retry: [] }>();
</script>

<template>
  <div role="alert" class="flex flex-wrap items-center gap-3 rounded-portal-card border border-portal-border p-4 text-sm">
    <span>{{ message }}</span>
    <UButton
      variant="outline"
      size="sm"
      @click="$emit('retry')"
    >
      {{ $t('portal.common.retry') }}
    </UButton>
  </div>
</template>
