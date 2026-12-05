<template>
  <div class="form-group" :class="{ required }">
    <label v-if="label" :for="fieldId">{{ label }}</label>
    <select
      :id="fieldId"
      :value="modelValue"
      :disabled="disabled"
      :required="required"
      :aria-invalid="error ? 'true' : undefined"
      :aria-describedby="describedBy"
      :class="{ 'is-invalid': !!error }"
      @change="$emit('update:modelValue', $event.target.value)"
    >
      <option v-if="placeholder" value="" disabled>{{ placeholder }}</option>
      <option v-for="opt in normalizedOptions" :key="opt.value" :value="opt.value">
        {{ opt.label }}
      </option>
    </select>
    <span v-if="error" :id="`${fieldId}-error`" class="form-error">{{ error }}</span>
    <span v-else-if="hint" :id="`${fieldId}-hint`" class="form-hint">{{ hint }}</span>
  </div>
</template>

<script setup>
import { computed } from 'vue';

const props = defineProps({
  modelValue: { type: [String, Number], default: '' },
  label: { type: String, default: '' },
  options: { type: Array, default: () => [] },
  placeholder: { type: String, default: '' },
  hint: { type: String, default: '' },
  error: { type: String, default: '' },
  required: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false },
  id: { type: String, default: '' },
});

defineEmits(['update:modelValue']);

const fieldId = computed(
  () => props.id || `select-${Math.random().toString(36).slice(2, 9)}`,
);
const describedBy = computed(() => {
  if (props.error) return `${fieldId.value}-error`;
  if (props.hint) return `${fieldId.value}-hint`;
  return undefined;
});

const normalizedOptions = computed(() =>
  props.options.map((o) =>
    typeof o === 'object' ? o : { value: o, label: String(o) },
  ),
);
</script>
