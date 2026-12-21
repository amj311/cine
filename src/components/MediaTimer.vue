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
import MediaTimerTally from './MediaTimerTally.vue';
import { useScreenStore } from '@/stores/screen.store.js';

const { mediaEl, inPlayer = false } = defineProps<{
	mediaEl?: HTMLMediaElement;
	inPlayer?: boolean;
}>();

const loading = ref(true);

const timerState = ref({
	running: false,
	config: {
		maxTime_ms: 0,
		startTime_ms: 1,
		tapValue_ms: 0,
	},
	status: 'CLEAR',
	tallies: [{
		id: 'default',
		name: '',
		timeLeft_ms: 1,
		totalTime_ms: 1,
	}]
});

const pausedByTimer = ref(false);

async function fetchTimerState() {
	const { data } = await useApiStore().api.get('/timer');
	timerState.value = data.data;

	if (timerState.value.status === 'TIME_RAN_OUT') {
		pausedByTimer.value = true;
		await mediaEl?.pause();
	} else if (pausedByTimer.value) {
		pausedByTimer.value = false;
		mediaEl?.play();
	}
}

async function pauseTimer() {
	const { data } = await useApiStore().api.put('/timer/pause');
	timerState.value = data.data;
}

async function sendMediaStopped() {
	const { data } = await useApiStore().api.put('/timer/media/stopped');
	timerState.value = data.data;
}

async function sendMediaStarted() {
	const { data } = await useApiStore().api.put('/timer/media/started');
	timerState.value = data.data;
}


/** 1 Second Total time is used to indicate the timer in a neutral state */
const hasRun = computed(() => timerState.value.status !== 'CLEAR');

async function start() {
	const { data } = await useApiStore().api.put('/timer/start', { timeLeft_ms: timerState.value.config.startTime_ms });
	timerState.value = data.data;
}
async function reset() {
	const { data } = await useApiStore().api.put('/timer/reset');
	timerState.value = data.data;
}

async function updateConfig() {
	const { data } = await useApiStore().api.put('/timer/config', timerState.value.config);
	timerState.value = data.data;
}

async function addTime(id?: string) {
	const { data } = await useApiStore().api.put('/timer/add/'+id);
	timerState.value = data.data;
	mediaEl?.play();
}


async function addTally() {
	const tallies = timerState.value.tallies.concat({
		id: String(Math.random() * 100000),
		name: '',
		timeLeft_ms: timerState.value.config.startTime_ms,
		totalTime_ms: timerState.value.config.startTime_ms,
	});
	const { data } = await useApiStore().api.put('/timer/tallies/', tallies);
	timerState.value = data.data;
}

async function removeTally() {
	const tallies = timerState.value.tallies.slice(0, timerState.value.tallies.length - 1);
	const { data } = await useApiStore().api.put('/timer/tallies/', tallies);
	timerState.value = data.data;
}

let interval = null as any;

const timerRef = ref<HTMLElement>();
const mouseIn = ref(false);

onMounted(async () => {
	mediaEl?.addEventListener('pause', () => {
		sendMediaStopped();
	});
	mediaEl?.addEventListener('play', () => {
		sendMediaStarted();
	});
	mediaEl?.addEventListener('ended', () => {
		sendMediaStopped();
	});

	timerRef.value?.addEventListener('mouseenter', () => nextTick(() => mouseIn.value = true));
	timerRef.value?.addEventListener('mouseleave', () => mouseIn.value = false);

	await fetchTimerState();
	loading.value = false;

	interval = setInterval(fetchTimerState, 1000);

	requestWakeLock();
});


onUnmounted(() => {
	clearInterval(interval);
	releaseWakeLock();
});


const wakeLock = ref<WakeLockSentinel | null>(null);
const isWakeLockOn = computed(() => !wakeLock.value?.released);

async function requestWakeLock() {
	if ('wakeLock' in navigator) {
		try {
			wakeLock.value = await navigator.wakeLock.request('screen');
		}
		catch (e) {
			console.error("Failed to acquire wake lock", e);
			wakeLock.value = null;
		}
	}
}
async function releaseWakeLock() {
	if (wakeLock.value) {
		await wakeLock.value.release();
		wakeLock.value = null;
	}
}
async function toggleWakeLock() {
	if (wakeLock.value) {
		await releaseWakeLock();
	}
	else {
		await requestWakeLock();
	}
}

const buttonActive = ref(false);


async function handleClick(tally?: { id: string }) {
	if (inPlayer && !mouseIn.value) {
		return;
	}
	
	buttonActive.value = true;
	setTimeout(() => {
		buttonActive.value = false;
	}, 150);

	await addTime(tally?.id);
}


const showPhoneQR = ref(false);
const remoteUrl = computed(() => location.origin + '/remote');
const qrUrl = computed(() => getQrUrl(remoteUrl.value))


const showSettings = ref(false);

function statusIn(...statuses: Array<string>) {
	return statuses.includes(timerState.value.status);
}

</script>

<template>
	<div class="media-timer" ref="timerRef" :class="{ inPlayer, mouseIn }">
		<div class="tallies-wrapper">
			<div
				v-for="tally in timerState.tallies"
				:style="{ maxWidth: (useScreenStore().isSkinnyScreen && timerState.tallies.length > 1) ? '40vw' : '' }"
			>
				<Button class="tally-button"
					text
					:class="{ active: buttonActive }"
					@click="handleClick(tally)"
				>
					<MediaTimerTally v-bind="{ tally, status: timerState.status, condensed: inPlayer }" />
				</Button>
			</div>
		</div>

		<div class="other-buttons flex align-items-center gap-1">
			<Button v-if="inPlayer" @click="showPhoneQR = true" icon="pi pi-mobile" severity="secondary" size="large" />
			<Button v-if="statusIn('CLEAR')" @click="start" icon="pi pi-play" severity="secondary" size="large" label="Start" />
			<Button v-if="statusIn('TIMER_PAUSED')" @click="start" icon="pi pi-play" severity="secondary" size="large" label="Continue" />
			<Button v-if="!statusIn('CLEAR') && !statusIn('TIMER_PAUSED')" @click="pauseTimer" icon="pi pi-pause" severity="secondary" size="large" label="Pause" />
			<Button v-if="!statusIn('CLEAR')" @click="reset" icon="pi pi-stop" severity="secondary" size="large" label="Reset" />
		</div>

		<div class="non-media-buttons mt-6 w-full flex-col-center" style="order: 3; max-width: 25rem" v-if="!inPlayer">
			{{ timerState.status }}
			<Button text label="Settings" :icon="`pi pi-angle-${showSettings ? 'up' : 'down'}`" iconPos="right" class="w-full mb-4" severity="secondary" @click="showSettings = !showSettings" />
			<div
				class="settings w-full mb-4"
				:class="{ expanded: showSettings }"
			>
				<div 
					style="display: grid; grid-template-columns: 1fr auto; gap: 1em; align-items: center; min-width: 20rem;"
				>
					<label>Additional timers</label>
					<div>
						<div class="flex-row-center gap-1" >
							<Button severity="secondary" icon="pi pi-plus" @click="addTally" />
							<Button severity="secondary" icon="pi pi-minus" v-if="timerState.tallies.length > 1" @click="removeTally" />
						</div>
					</div>

					<label>Keep screen on</label>
					<div>
						<ToggleSwitch
							:modelValue="isWakeLockOn"
							@update:modelValue="toggleWakeLock"
						/>
					</div>

					<label>Tap value</label>
					<div>
						<DurationInput v-model="timerState.config.tapValue_ms" @change="updateConfig" :steppers="false" :units="['m', 's']" />
					</div>

					<label>Starting time</label>
					<div>
						<DurationInput v-model="timerState.config.startTime_ms" @change="updateConfig" :steppers="false" :units="['m', 's']" />
					</div>

					<label>Max time</label>
					<div>
						<DurationInput v-model="timerState.config.maxTime_ms" @change="updateConfig" :steppers="false" :units="['m', 's']" />
					</div>
				</div>
			</div>	
		</div>
	</div>

	<Dialog v-model:visible="showPhoneQR" modal header="Remote Control" :style="{ width: '25rem' }">
		<div>Scan to open the timer controls on your phone</div>
		<div class="w-full flex justify-content-center my-3">
			<img
				:src='qrUrl'
				id="remoteQR"
				class="w-full max-w-15rem square border-round-xl"
				style="border: 1em solid #fff"
			/>
		</div>
		
		<div>or visit <a :href="remoteUrl" target="_blank">{{remoteUrl}}</a></div>
	</Dialog>
</template>

<style
	lang="scss"
	scoped
>
.media-timer {
	display: flex;
	flex-direction: column;
	align-items: center;

	&.inPlayer {
		flex-direction: row-reverse;

		.other-buttons {
			order: 0;
			max-width: 0vw;
			overflow: hidden;
			white-space: nowrap;
			transition: 300ms;
		}

		&.mouseIn .other-buttons {
			max-width: 100vw;
		}

		.tally-button {
			max-width: 5rem;
		}
	}

	.tallies-wrapper {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: center;
	}

	.other-buttons {
		order: 2;
	}

	.settings {
		max-height: 0;
		overflow: hidden;
		transition: 300ms;

		&.expanded {
			max-height: 100vh;
		}
	}
}
</style>
