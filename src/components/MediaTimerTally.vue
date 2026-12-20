<script
	setup
	lang="ts"
>
import { useApiStore } from '@/stores/api.store';
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue';
import DurationInput from './utils/DurationInput.vue';
import { msToTimestamp } from '@/utils/miscUtils';
import ToggleSwitch from '@/components/utils/ToggleSwitch.vue';
import { getQrUrl } from '@/utils/qr';

const { tally, hasRun, loading, condensed } = defineProps<{
	loading?: boolean,
	tally: {
		timeLeft_ms: number;
		totalTime_ms: number,
	},
	hasRun: boolean,
	condensed: boolean,
	status: string,
}>();


function timerColor() {
	if (!hasRun) {
		return '#ffffff';
	}
	return tally.timeLeft_ms < (tally.totalTime_ms/4) ? 'red' : '#ffffff'
};
function remainingRatio(tally) {
	if (loading) {
		return 0;
	}
	if (!tally.timeLeft_ms) {
		// Show a full red circle when. no time is left
		return 1;
	}
	return (tally.timeLeft_ms / tally.totalTime_ms)
}

const strokeWidth = computed(() => condensed ? 25 : 10);


const showPhoneQR = ref(false);
const remoteUrl = computed(() => location.origin + '/remote');
const qrUrl = computed(() => getQrUrl(remoteUrl.value))
</script>

<template>
	<div class="svg-wrapper">
		<svg viewBox="0 0 200 200"
			preserve-aspect-ratio
		>
			<circle cx="100"
				cy="100"
				r="80"
				fill="#00000088"
				stroke-width="10" />
			<circle cx="100"
				cy="100"
				r="80"
				fill="none"
				:stroke="timerColor()"
				:stroke-width="strokeWidth"
				:stroke-dasharray="2 * Math.PI * 80"
				:stroke-dashoffset="2 * Math.PI * 80 * (1 - remainingRatio(tally))"
				transform="rotate(-90 100 100)" />
			<text
				v-if="!condensed"
				x="50%"
				y="51%"
				dominant-baseline="middle"
				text-anchor="middle"
				font-size="24"
				fill="var(--color-heading)"
			>
				<template v-if="loading"></template>
				<template v-else-if="status === 'unstarted'">Start</template>
				<template v-else-if="status === 'paused'">Continue</template>
				<template v-else-if="status === 'ended'">+ Add Time</template>
			</text>
			<g v-if="!condensed && status === 'running'">
				<text
					x="50%"
					y="50%"
					dominant-baseline="middle"
					text-anchor="middle"
					font-size="28"
					fill="var(--color-heading)"
				>
					{{ msToTimestamp(tally.timeLeft_ms, true) }}
				</text>
				<text
					x="50%"
					y="65%"
					dominant-baseline="middle"
					text-anchor="middle"
					font-size="12"
					fill="var(--color-heading)"
				>
					+ Add Time
				</text>
			</g>
		</svg>
		<!-- Small svg icons for player -->
		<!-- Can't display these icons in the svg -->
		<div class="absolute top-50 left-50" style="translate: -50% -50%; color: #fff">
			<div v-if="condensed">
				<template v-if="loading"></template>
				<template v-else-if="status === 'running' || status === 'ended'"><i class="pi pi-plus" /></template>
				<template v-else><i class="pi pi-play" /></template>
			</div>
			<template v-if="loading"><i class="pi pi-spin pi-spinner"></i></template>
		</div>
	</div>
</template>

<style
	lang="scss"
	scoped
>
.svg-wrapper {
	position: relative;
	user-select: none;
	aspect-ratio: 1;
	width: 100%;

	svg {
		transition: 250ms;
		width: 100%;
		aspect-ratio: 1;
	}
}
</style>
