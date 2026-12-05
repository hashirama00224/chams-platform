<template>
  <div class="form-group" :class="{ required }">
    <label v-if="label" :for="fieldId">
      {{ label }}
    </label>
    <input
      :id="fieldId"
      :type="type"
      :value="modelValue"
      :placeholder="placeholder"
      :disabled="disabled"
      :readonly="readonly"
      :required="required"
      :autocomplete="autocomplete"
      :aria-invalid="error ? 'true' : undefined"
      :aria-describedby="describedBy"
      :class="{ 'is-invalid': !!error }"
      @input="$emit('update:modelValue', $event.target.value)"
      @blur="$emit('blur', $event)"
      @keyup.enter="$emit('enter', $event)"
    />
    <span v-if="error" :id="`${fieldId}-error`" class="form-error">{{ error }}</span>
    <span v-else-if="hint" :id="`${fieldId}-hint`" class="form-hint">{{ hint }}</span>
  </div>
</template>

<script setup>
import { computed } from 'vue';

const props = defineProps({
  modelValue: { type: [String, Number], default: '' },
  label: { type: String, default: '' },
  type: { type: String, default: 'text' },
  placeholder: { type: String, default: '' },
  hint: { type: String, default: '' },
  error: { type: String, default: '' },
  required: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false },
  readonly: { type: Boolean, default: false },
  autocomplete: { type: String, default: 'off' },
  id: { type: String, default: '' },
});

defineEmits(['update:modelValue', 'blur', 'enter']);

const fieldId = computed(
  () => props.id || `field-${Math.random().toString(36).slice(2, 9)}`,
);
const describedBy = computed(() => {
  if (props.error) return `${fieldId.value}-error`;
  if (props.hint) return `${fieldId.value}-hint`;
  return undefined;
});
</script>
