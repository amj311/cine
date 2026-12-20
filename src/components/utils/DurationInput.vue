<script setup lang="ts">
import { MetadataService } from '@/services/metadataService';
import { msToTimeParts, timePartsToMs } from '@/utils/miscUtils';
import type Button from 'primevue/button';
import InputGroup from 'primevue/inputgroup';
import { ref, watch } from 'vue';

const { max, min = 0, units = ['h', 'm', 's', 'ms'], steppers = true } = defineProps<{
	max?: number,
	min?: number,
	units?: Array<'h'|'m'|'s'|'ms'>,
	steppers?: boolean,
}>();

const emit = defineEmits<{
	change: [value: number],
}>()

const msValue = defineModel<number>();
const parts = ref(msToTimeParts(msValue.value || 0));
watch(() => msValue.value, () => {
	parts.value = msToTimeParts(msValue.value || 0);
});
watch(() => [msValue.value, parts.value, min, max], () => {
	msValue.value = Math.max(min, Math.min(max || Infinity, timePartsToMs(parts.value)));
	emit('change', msValue.value);
}, { deep: true });

</script>

<template>
	<div class="duration-input flex align-items-center gap-1">
		<div v-if="steppers" class="flex justify-content-center flex-grow-1">
			<Button text severity="secondary" icon="pi pi-step-backward" @click="() => msValue! -= 500" />
		</div>
		<template v-if="units.includes('h')">
			<InputGroup class="vertical">
				<Button btn-blur icon="pi pi-angle-up" severity="secondary" @click="parts.h = Math.min(4, (parts.h || 0) + 1)"/>
				<InputNumber v-model="parts.h" :max="4" :min="0" transparent style="width: 3rem;" />
				<Button btn-blur icon="pi pi-angle-down" severity="secondary" @click="parts.h = Math.max(0, (parts.h || 0) - 1)"/>
			</InputGroup>
		</template>
		<template v-if="units.includes('h') && units.includes('m')">
			:
		</template>
		<template v-if="units.includes('m')">
			<InputGroup class="vertical">
				<Button btn-blur icon="pi pi-angle-up" severity="secondary" @click="parts.m = Math.min(59, (parts.m || 0) + 1)"/>
				<InputNumber v-model="parts.m" :max="59" :min="0" transparent style="width: 3rem;" />
				<Button btn-blur icon="pi pi-angle-down" severity="secondary" @click="parts.m = Math.max(0, (parts.m || 0) - 1)"/>
			</InputGroup>
		</template>
		<template v-if="units.includes('m') && units.includes('s')">
			:
		</template>
		<template v-if="units.includes('s')">
			<InputGroup class="vertical">
				<Button btn-blur icon="pi pi-angle-up" severity="secondary" @click="parts.s = Math.min(59, (parts.s || 0) + 1)"/>
				<InputNumber v-model="parts.s" :max="59" :min="0" transparent style="width: 3rem;" />
				<Button btn-blur icon="pi pi-angle-down" severity="secondary" @click="parts.s = Math.max(0, (parts.s || 0) - 1)"/>
			</InputGroup>
		</template>
		<template v-if="units.includes('s') && units.includes('ms')">
			.
		</template>
		<template v-if="units.includes('ms')">
			<InputGroup class="vertical">
				<Button btn-blur icon="pi pi-angle-up" severity="secondary" @click="parts.ms = Math.min(0, (parts.ms || 0) + 1)"/>
				<InputNumber v-model="parts.ms" :max="999" :min="0" :step="10" transparent style="width: 3rem;" />
				<Button btn-blur icon="pi pi-angle-down" severity="secondary" @click="parts.ms = Math.max(0, (parts.ms || 0) - 1)"/>
			</InputGroup>
		</template>
		<div v-if="steppers" class="flex justify-content-center flex-grow-1">
			<Button text severity="secondary" icon="pi pi-step-forward" @click="() => msValue! += 500" />
		</div>
	</div>
</template>

<style lang="css" scoped>
.duration-input {
	.p-inputnumber {
		width: 2.5em;
	}
	.p-inputnumber:last-of-type {
		width: 3em;
	}
}




.p-inputgroup.vertical {
  display: flex;
  flex-direction: column;
  width: min-content;
}


.p-inputgroup.vertical .p-component {
  border-start-start-radius: 0 !important;
  border-end-start-radius: 0 !important;
  border-start-end-radius: 0 !important;
  border-end-end-radius: 0 !important;

  width: 100%;
}


.p-inputgroup.vertical .p-component:first-child {
  border-start-start-radius: var(--p-inputgroup-addon-border-radius) !important;
  border-end-start-radius: 0 !important;
  border-start-end-radius: var(--p-inputgroup-addon-border-radius) !important;
  border-end-end-radius: 0 !important;
}


.p-inputgroup.vertical .p-component:last-child {
  border-start-start-radius: 0 !important;
  border-end-start-radius: var(--p-inputgroup-addon-border-radius) !important;
  border-start-end-radius: 0 !important;
  border-end-end-radius: var(--p-inputgroup-addon-border-radius) !important;
}
</style>