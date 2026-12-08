<script setup lang="ts">
const props = defineProps<{
  src: string;
  type: Nullable<string>;
}>();

const emit = defineEmits<{
  "click": [];
  "click:image": [];
}>();

const isImage = computed(() => props.type?.startsWith("image"));
const isVideo = computed(() => props.type?.startsWith("video"));
</script>

<template>
  <div class="py-2 flex justify-center">
    <ThumbnailImage
      v-if="isImage && src"
      :src="src"
      @click="emit('click:image')"
    />
    <UButton
      v-else
      variant="ghost"
      :icon="isImage ? 'i-lucide-image' : isVideo ? 'i-lucide-video' : 'i-lucide-file'"
      :aria-label="$t('common.clickToOpen')"
      @click="emit('click')"
    />
  </div>
</template>
