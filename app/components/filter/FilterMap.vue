<script setup lang="ts">
const props = withDefaults(defineProps<{
  modelValue: any | null;
  items?: any[];
  useCustomMarkers?: boolean;
}>(), {
  items: () => [] as any[],
  useCustomMarkers: false,
});

const emit = defineEmits<{
  "update:modelValue": [value: any | null];
}>();

const { t } = useI18n();
const open = ref(false);
const valueString = computed(() => {
  return `${props.modelValue?.geometry.type} ${props.modelValue?.geometry.coordinates}`;
});

function handleRemove() {
  emit("update:modelValue", null);
}
</script>

<template>
  <PortalFilterSection
    v-model:open="open"
    :title="t('filters.map')"
    :selected-count="modelValue !== null ? 1 : 0"
  >
    <template #selection>
      <PortalFilterChoice
        v-if="modelValue !== null"
        :label="valueString"
        :selected="true"
        @select="handleRemove"
      />
    </template>
    <ClientOnly>
      <MapSearch
        :model-value="modelValue"
        @update:model-value="emit('update:modelValue', $event)"
      />
    </ClientOnly>
  </PortalFilterSection>
</template>
