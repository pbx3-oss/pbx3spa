<script setup>
import { computed, ref } from 'vue'
import FieldHelpIcon from '@/components/FieldHelpIcon.vue'
import { deriveHelpPkeyFromFieldId } from '@/utils/formHelpPkey'

const inputRef = ref(null)
defineExpose({ focus: () => inputRef.value?.focus() })

const props = defineProps({
  /** When set, show a "?" help icon next to the label that opens a popover with tt_help_core content for this pkey. */
  helpPkey: {
    type: String,
    default: null
  },
  id: {
    type: String,
    required: true
  },
  label: {
    type: String,
    required: true
  },
  modelValue: {
    type: [String, Number],
    default: ''
  },
  type: {
    type: String,
    default: 'text'
  },
  placeholder: {
    type: String,
    default: ''
  },
  hint: {
    type: String,
    default: ''
  },
  error: {
    type: String,
    default: null
  },
  touched: {
    type: Boolean,
    default: false
  },
  required: {
    type: Boolean,
    default: false
  },
  disabled: {
    type: Boolean,
    default: false
  },
  inputmode: {
    type: String,
    default: null
  },
  pattern: {
    type: String,
    default: null
  },
  autocomplete: {
    type: String,
    default: 'off'
  },
  /**
   * Device/SIP/SMTP secrets: render as text with disc glyphs, never type=password.
   * Avoids Safari/Chrome Keychain treating admin secrets as site logins.
   */
  obscure: {
    type: Boolean,
    default: false
  },
  /** For type="time" or "datetime-local": step in seconds (e.g. 60 for whole minutes). */
  step: {
    type: [String, Number],
    default: null
  },
  /** When changed, the inner input is re-mounted (use after form reset so display updates). */
  inputKey: {
    type: [String, Number],
    default: null
  },
  /** If true, render a textarea for freeform multi-line text (e.g. code fragment). */
  multiline: {
    type: Boolean,
    default: false
  },
  /** Monospace datablock editor (provision streams, overlays, dialplan, file bodies). */
  datablock: {
    type: Boolean,
    default: false
  },
  /** Rows for textarea when multiline is true. */
  rows: {
    type: Number,
    default: 8
  },
  /** When true, hide the label (e.g. for grid/inline use). ariaLabel or label is used as the input aria-label. */
  hideLabel: {
    type: Boolean,
    default: false
  },
  /** When true, do not show contextual help (e.g. table rows covered by section-head help). */
  hideHelp: {
    type: Boolean,
    default: false
  },
  ariaLabel: {
    type: String,
    default: null
  },
  /** Optional HTML datalist id for typeahead suggestions (e.g. FQDN picker). */
  list: {
    type: String,
    default: null
  }
})

const emit = defineEmits(['update:modelValue', 'blur'])

/** When helpPkey is not set, derive from id (edit-*, ip-*, etc.); see formHelpPkey.js. */
const effectiveHelpPkey = computed(() =>
  props.hideHelp ? null : (props.helpPkey ?? deriveHelpPkeyFromFieldId(props.id))
)

const inputValue = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value)
})

const hasError = computed(() => props.error && props.touched)
const isValid = computed(
  () => !props.error && props.touched && String(props.modelValue ?? '').trim() !== ''
)
const errorId = computed(() => `${props.id}-error`)
const hintId = computed(() => `${props.id}-hint`)
/** Never emit type=password when obscure — password managers key off that. */
const inputType = computed(() => (props.obscure ? 'text' : props.type))
const inputAutocomplete = computed(() => (props.obscure ? 'off' : props.autocomplete))

function handleBlur() {
  emit('blur')
}
</script>

<template>
  <div class="form-field" :class="{ 'form-field-inline': hideLabel }">
    <label v-if="!hideLabel" :for="id" class="form-field-label">
      {{ label }}
      <FieldHelpIcon v-if="effectiveHelpPkey" :pkey="effectiveHelpPkey" />
      <span v-if="required" class="sr-only"> (required)</span>
    </label>
    <div class="form-field-input-wrapper">
      <input
        v-if="!multiline"
        :id="id"
        :key="inputKey ?? id"
        ref="inputRef"
        v-model="inputValue"
        :type="inputType"
        :placeholder="placeholder"
        :class="{
          'form-input': true,
          'form-input-obscure': obscure,
          'form-input-error': hasError,
          'form-input-valid': isValid
        }"
        :aria-invalid="hasError"
        :aria-label="hideLabel ? ariaLabel || label : null"
        :aria-describedby="hasError ? errorId : hint ? hintId : null"
        :aria-required="required"
        :required="required"
        :disabled="disabled"
        :inputmode="inputmode"
        :pattern="pattern"
        :autocomplete="inputAutocomplete"
        :list="list || undefined"
        :step="step != null && step !== '' ? step : undefined"
        @blur="handleBlur"
      />
      <textarea
        v-else
        :id="id"
        :key="inputKey ?? id"
        ref="inputRef"
        v-model="inputValue"
        :placeholder="placeholder"
        :rows="rows"
        :class="{
          'form-input': true,
          'form-input-textarea': true,
          'form-input-datablock': datablock,
          'form-input-error': hasError,
          'form-input-valid': isValid
        }"
        :aria-invalid="hasError"
        :aria-label="hideLabel ? ariaLabel || label : null"
        :aria-describedby="hasError ? errorId : hint ? hintId : null"
        :aria-required="required"
        :required="required"
        :disabled="disabled"
        @blur="handleBlur"
      />
      <p v-if="hasError" :id="errorId" class="form-field-error" role="alert">
        {{ error }}
      </p>
      <p v-else-if="hint" :id="hintId" class="form-field-hint">
        {{ hint }}
      </p>
    </div>
  </div>
</template>

<style scoped>
.form-field {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 2fr;
  gap: 0.375rem 1rem;
  align-items: start;
  margin-bottom: 0.75rem;
}
.form-field-inline {
  grid-template-columns: 1fr;
  margin-bottom: 0;
}

.form-field-label {
  font-weight: 500;
  color: var(--pbx-text-label);
  padding-top: 0.375rem;
  min-width: 0;
  white-space: normal;
}

.form-field-input-wrapper {
  min-width: 0;
}

.form-input {
  width: 100%;
  padding: 0.5rem 0.75rem;
  font-size: 0.9375rem;
  line-height: 1.5;
  color: var(--pbx-text);
  background-color: var(--pbx-panel);
  border: 1px solid var(--pbx-border);
  border-radius: 0.375rem;
  transition:
    border-color 0.15s ease,
    box-shadow 0.15s ease;
}

/* Disc glyphs without type=password (Keychain / AutoFill safe). */
.form-input-obscure {
  -webkit-text-security: disc;
  text-security: disc;
}

.form-input-textarea {
  min-height: 8em;
  resize: vertical;
  font-family: inherit;
}
.form-input-datablock {
  font-family: var(--pbx-font-mono);
}

.form-input:focus {
  outline: none;
  border-color: var(--pbx-accent-bright);
  box-shadow: 0 0 0 3px var(--pbx-focus-ring);
}

.form-input:disabled {
  background-color: var(--pbx-surface-subtle);
  color: var(--pbx-text-muted);
  cursor: not-allowed;
}

.form-input-error {
  border-color: var(--pbx-danger);
  border-width: 2px;
}

.form-input-error:focus {
  border-color: var(--pbx-danger);
  box-shadow: 0 0 0 3px rgba(220, 38, 38, 0.1);
}

.form-input-valid {
  border-color: #16a34a;
}

.form-input-valid:focus {
  border-color: #16a34a;
  box-shadow: 0 0 0 3px rgba(22, 163, 74, 0.1);
}

.form-field-error {
  color: var(--pbx-danger);
  font-size: 0.8125rem;
  margin: 0.25rem 0 0 0;
  display: flex;
  align-items: center;
  gap: 0.25rem;
}

.form-field-error::before {
  content: '⚠';
  font-size: 0.875rem;
  flex-shrink: 0;
}

.form-field-hint {
  color: var(--pbx-text-muted);
  font-size: 0.8125rem;
  margin: 0.25rem 0 0 0;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border-width: 0;
}
</style>
