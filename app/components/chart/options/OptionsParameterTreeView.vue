<script setup lang="ts">
const props = defineProps<{
  parameters: any[];
  initialSelection: any[];
}>();

const emit = defineEmits<{
  input: [value: any[]];
}>();

const search = ref("");
const searchDebounced = refDebounced(search, 200);

const flatParameters = computed(() => props.parameters.flatMap((p) => {
  return p.children.flatMap((c: any) => {
    return { ...c, method: p.name, method_en: p.name };
  });
}));

const { $translate } = useNuxtApp();

const filteredParameters = computed(() => {
  return flatParameters.value?.filter((p) => {
    const name = $translate({ et: p.name, en: p.name_en ?? p.name });
    const method = $translate({ et: p.method, en: p.method_en });
    const lowercaseSearch = searchDebounced.value.toLowerCase();
    return name.toLowerCase().includes(lowercaseSearch)
      || method.toLowerCase().includes(lowercaseSearch);
  });
});

function handleInput(event: any) {
  if (isParameterSelected(event))
    emit("input", props.initialSelection.filter(p => p.id !== event.id));

  else
    emit("input", [...props.initialSelection, event]);
}

function isParameterSelected(parameter: any) {
  return props.initialSelection.some(p => p.id === parameter.id);
}
</script>

<template>
  <UPopover>
    <UButton
      icon="i-lucide-chart-line"
      variant="outline"
      size="sm"
    >
      {{ $t('common.parameters') }}
    </UButton>
    <template #content>
      <div class="grid w-96 max-w-[90vw] gap-3 p-4">
        <UInput
          v-model="search"
          type="search"
          :placeholder="$t('common.filter')"
          :aria-label="$t('common.filter')"
        />
        <div class="max-h-96 space-y-2 overflow-auto">
          <UCheckbox
            v-for="item in filteredParameters"
            :key="item.id"
            :model-value="isParameterSelected(item)"
            :label="`(${$translate({ et: item.method, en: item.method_en })}) ${item.name} (${item.count})`"
            @update:model-value="handleInput(item)"
          />
        </div>
      </div>
    </template>
  </UPopover>
</template>
