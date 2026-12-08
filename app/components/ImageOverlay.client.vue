<script setup lang="ts" generic="T">
import type { Image } from "./ImageBar.vue";

withDefaults(defineProps<
  {
    modelValue: boolean;
    total: number;
    images: Image<T>[];
    initialSlide?: number;
  }
>(), {
  initialSlide: 0,
});

const emit = defineEmits<{
  "update:modelValue": [value: boolean];
  "end": [];
}>();

const version = ref(0);
defineExpose({
  reset: () => version.value++,
});
</script>

<template>
  <PortalPhotoViewer
    v-if="modelValue"
    :key="version"
    :model-value="modelValue"
    :images="images"
    :total="total"
    :initial-slide="initialSlide"
    large-preview
    @update:model-value="emit('update:modelValue', $event)"
    @end="emit('end')"
  >
    <template #info="{ item }">
      <slot name="overlayInfo" :item="item" />
    </template>
  </PortalPhotoViewer>
</template>
