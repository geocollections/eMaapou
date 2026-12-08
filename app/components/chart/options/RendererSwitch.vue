<script setup lang="ts">
import { Renderer } from "~/types/enums";

defineProps<{ renderer: Renderer }>();

const emit = defineEmits<{
  update: [renderer: Renderer];
}>();
</script>

<template>
  <div
    role="group"
    :aria-label="$t('common.render')"
    class="flex items-center gap-1"
  >
    <span class="mr-2 text-sm text-portal-muted">{{ $t('common.render') }}</span>
    <UButton
      v-for="mode in [Renderer.Canvas, Renderer.Svg]"
      :key="mode"
      size="sm"
      :variant="renderer === mode ? 'soft' : 'outline'"
      :aria-pressed="renderer === mode"
      @click="emit('update', mode)"
    >
      {{ mode === Renderer.Canvas ? 'Canvas' : 'SVG' }}
    </UButton>
  </div>
</template>
