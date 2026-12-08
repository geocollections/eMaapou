<script setup lang="ts">
type EditModules
  = "analysis"
    | "area"
    | "attachment"
    | "collection"
    | "dataset"
    | "drillcore"
    | "drillcore_box"
    | "locality"
    | "preparation"
    | "sample"
    | "site"
    | "specimen"
    | "stratigraphy";

const props = defineProps<{ module: EditModules; id: string }>();

const { $openEdit } = useNuxtApp();

function handleClick() {
  $openEdit(props.module, props.id);
}
</script>

<template>
  <UTooltip :text="$t('common.linkToEdit')">
    <UButton
      icon="i-lucide-square-pen"
      variant="ghost"
      :aria-label="$t('common.linkToEdit')"
      @click="handleClick"
    />
  </UTooltip>
</template>
