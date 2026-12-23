<script setup lang="ts">
const props = defineProps<{ title: string; modelValue: string[] }>();
const emit = defineEmits<{ "update:modelValue": [value: string[]] }>();
const open = ref(false);
const draft = ref(props.modelValue.join(", "));

function terms(value: string) {
  return [
    ...new Set(value.split(",").map(term => term.trim()).filter(Boolean)),
  ];
}

watch(() => props.modelValue, (values) => {
  if (JSON.stringify(values) !== JSON.stringify(terms(draft.value)))
    draft.value = values.join(", ");
});

function update(value: string) {
  draft.value = value;
  emit("update:modelValue", terms(value));
}
</script>

<template>
  <PortalFilterSection
    v-model:open="open"
    :title="title"
    :selected-count="modelValue.length"
  >
    <UFormField :label="title" :description="$t('photo.textHint')">
      <UInput
        :model-value="draft"
        type="search"
        :maxlength="256"
        class="portal-full-field"
        @update:model-value="update(String($event))"
      />
    </UFormField>
  </PortalFilterSection>
</template>
