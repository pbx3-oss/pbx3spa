<script setup>
import FormField from '@/components/forms/FormField.vue'
import FormSelect from '@/components/forms/FormSelect.vue'
import {
  DIVERSION_CHOICES,
  FORMAT_CHOICES,
  IDENTITY_CHOICES
} from '@/utils/identityPolicy'

defineProps({
  modelValue: {
    type: Object,
    required: true
  },
  disabled: {
    type: Boolean,
    default: false
  }
})
const emit = defineEmits(['update:modelValue'])

function setField(model, key, value) {
  emit('update:modelValue', { ...model, [key]: value })
}
</script>

<template>
  <div class="identity-fields">
    <p class="identity-lead">
      Defaults follow the usual SIP-trunk recipe. Direct calls present the extension or tenant
      caller ID on From and the tenant caller ID on P-Asserted-Identity. Hairpin calls keep the
      original caller on From, put the tenant caller ID on P-Asserted-Identity, and send the
      diverting PBX caller ID on Diversion. Change these only when a carrier needs a different
      mapping.
    </p>
    <FormSelect
      id="identity-direct_from"
      :model-value="modelValue.direct_from"
      label="Direct call From"
      :options="IDENTITY_CHOICES"
      :disabled="disabled"
      hide-help
      @update:model-value="setField(modelValue, 'direct_from', $event)"
    />
    <FormSelect
      id="identity-direct_pai"
      :model-value="modelValue.direct_pai"
      label="Direct call P-Asserted-Identity"
      :options="IDENTITY_CHOICES"
      :disabled="disabled"
      hide-help
      @update:model-value="setField(modelValue, 'direct_pai', $event)"
    />
    <FormSelect
      id="identity-same_from"
      :model-value="modelValue.same_from"
      label="Same-carrier hairpin From"
      :options="IDENTITY_CHOICES"
      :disabled="disabled"
      hide-help
      @update:model-value="setField(modelValue, 'same_from', $event)"
    />
    <FormSelect
      id="identity-same_pai"
      :model-value="modelValue.same_pai"
      label="Same-carrier hairpin P-Asserted-Identity"
      :options="IDENTITY_CHOICES"
      :disabled="disabled"
      hide-help
      @update:model-value="setField(modelValue, 'same_pai', $event)"
    />
    <FormSelect
      id="identity-cross_from"
      :model-value="modelValue.cross_from"
      label="Cross-carrier hairpin From"
      :options="IDENTITY_CHOICES"
      :disabled="disabled"
      hide-help
      @update:model-value="setField(modelValue, 'cross_from', $event)"
    />
    <FormSelect
      id="identity-cross_pai"
      :model-value="modelValue.cross_pai"
      label="Cross-carrier hairpin P-Asserted-Identity"
      :options="IDENTITY_CHOICES"
      :disabled="disabled"
      hide-help
      @update:model-value="setField(modelValue, 'cross_pai', $event)"
    />
    <FormSelect
      id="identity-diversion"
      :model-value="modelValue.diversion"
      label="Diversion"
      :options="DIVERSION_CHOICES"
      :disabled="disabled"
      hide-help
      @update:model-value="setField(modelValue, 'diversion', $event)"
    />
    <FormField
      id="identity-from_number"
      :model-value="modelValue.from_number"
      label="Explicit From number"
      type="text"
      hide-help
      :disabled="disabled"
      @update:model-value="setField(modelValue, 'from_number', $event)"
    />
    <FormField
      id="identity-pai_number"
      :model-value="modelValue.pai_number"
      label="Explicit P-Asserted-Identity number"
      type="text"
      hide-help
      :disabled="disabled"
      @update:model-value="setField(modelValue, 'pai_number', $event)"
    />
    <FormField
      id="identity-carrier_clid"
      :model-value="modelValue.carrier_clid"
      label="Carrier caller ID"
      type="text"
      hide-help
      :disabled="disabled"
      @update:model-value="setField(modelValue, 'carrier_clid', $event)"
    />
    <FormSelect
      id="identity-from_format"
      :model-value="modelValue.from_format"
      label="From format"
      :options="FORMAT_CHOICES"
      :disabled="disabled"
      hide-help
      @update:model-value="setField(modelValue, 'from_format', $event)"
    />
    <FormSelect
      id="identity-pai_format"
      :model-value="modelValue.pai_format"
      label="P-Asserted-Identity format"
      :options="FORMAT_CHOICES"
      :disabled="disabled"
      hide-help
      @update:model-value="setField(modelValue, 'pai_format', $event)"
    />
    <FormSelect
      id="identity-diversion_format"
      :model-value="modelValue.diversion_format"
      label="Diversion format"
      :options="FORMAT_CHOICES"
      :disabled="disabled"
      hide-help
      @update:model-value="setField(modelValue, 'diversion_format', $event)"
    />
    <FormField
      id="identity-carrier_group"
      :model-value="modelValue.carrier_group"
      label="Carrier group"
      type="text"
      hide-help
      :disabled="disabled"
      hint="Trunks with the same group are treated as the same carrier for hairpin identity."
      @update:model-value="setField(modelValue, 'carrier_group', $event)"
    />
  </div>
</template>

<style scoped>
.identity-lead {
  margin: 0 0 1rem;
  max-width: 46rem;
}
</style>
