<script setup lang="ts">
import ProgressBar from '@/components/ProgressBar.vue'
import { useApiStore } from '@/stores/api.store';
import Button from 'primevue/button';
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import InputText from 'primevue/inputtext';
import NavModal from './utils/NavModal.vue';
import { useMediaStore } from '@/stores/media.store';
import { wait } from '@/utils/miscUtils.js';
import NavTrigger from './utils/NavTrigger/NavTrigger.vue';
import type Dialog from 'primevue/dialog';
const router = useRouter();

const props = defineProps<{
	surprise?: {
		relativePath: string,
		until: string,
		pin?: string,
		title?: string,
	},
}>();



const surpriseModal = ref<InstanceType<typeof NavModal>>();
const revealedSurprise = ref(false);
const ignoreSurprise = ref(false);
const showPinInput = ref(false);
const draftPin = ref('');
function bypassSurprise() {
	if (!props.surprise?.pin || draftPin.value === props.surprise?.pin) {
		goToSurprise();
	}
}
async function goToSurprise() {
	ignoreSurprise.value = true;
	await surpriseModal.value?.close();
	// TODO navigate!
	ignoreSurprise.value = false;
	draftPin.value = '';
	showPinInput.value = false;
}
const canRevealSurprise = computed(() => {
	if (!props.surprise || !props.surprise.until) return;
	const revealDateStr = new Date(props.surprise.until).toISOString().slice(0, 10); // 2025-12-25
	const nowDateStr = new Date().toISOString().slice(0, 10); // 2025-12-25
	return nowDateStr >= revealDateStr;
})

async function revealSurprise() {
	if (!props.surprise) return;
	revealedSurprise.value = true;
	void useApiStore().api.post('/surprise', {
		path: props.surprise.relativePath,
		record: null
	});
	await wait(3000);
	goToSurprise();
}
 
</script>

<template>
	<Dialog
		ref="surpriseModal"
		:closeable="false"
		class="surprise-modal"
		:class="{ revealed: revealedSurprise }"
	>
		<Button v-if="!revealedSurprise" size="large" text severity="secondary" icon="pi pi-times" rounded @click="surpriseModal?.close" data-focus-priority="1" class="absolute top-0 right-0 m-3" />
		<div class="flex flex-column align-items-center gap-4 pt-3">
			<div class="gift-wrapper square w-full relative" style="max-height: calc(100vh - 25rem);">
				<div
					class="surprise-image flex-grow-1 w-full square"
					:class="{ 'stretch-bounce': canRevealSurprise && !revealedSurprise }"
					style="max-height: calc(100vh - 25rem);"
					tabindex="0"
					@click="showPinInput = true"
				/>
				<div class="absolute-center">
					<InputText v-model="draftPin" v-if="showPinInput" @keydown.enter="bypassSurprise" placeholder="Enter PIN" @keyup.escape="showPinInput = false" />
				</div>
			</div>

			<template v-if="!revealedSurprise">
				<h2 class="">{{ surprise?.title || 'Surprise!' }}</h2>
				
				<Button v-if="canRevealSurprise" label="OPEN NOW!" data-focus-priority="2" severity="secondary" size="large" @click="revealSurprise" />
				<div v-else class="flex-col-center gap-2">
					<div>This media will open in...</div>
					<div class="text-5xl"><Countdown :endMs="new Date(surprise!.until).getTime()" /></div>
				</div>
			</template>
		</div>
	</Dialog>
</template>

<style lang="scss">
.media-card {
	transition: transform 50ms ease-in-out;
	user-select: none;
	border-radius: 5px;
	overflow: hidden;

	&.clickable {
		padding: 5px;
	}

	&.clickable:hover, &.clickable:focus-visible, &[tv-focus] {
		cursor: pointer;
		// transform: scale(1.03);
	}

	&:not(.clickable) {
		cursor: default;
		pointer-events: none;
	}

	.overlay {
		display: none;
	}

	&:hover, &[tv-focus] {
		.overlay {
			display: flex;
			position: absolute;
			top: 0;
			left: 0;
			width: 100%;
			height: 100%;
			background: rgba(0, 0, 0, 0.3);

			.play-button {
				margin: auto auto;
				color: white;
				zoom: 2;
			}
		}

		.fallback-icon {
			background-color: var(--color-background-mute);	
		}
	}
}

.poster-image {
	position: absolute;
	top: 0;
	left: 0;
	width: 100%;
	height: 100%;
	object-fit: cover;
	object-position: center;
}

.poster {
	position: relative;
	background-position: center;
	background-size: cover;
	background-repeat: no-repeat;
	border-radius: 5px;
	overflow: hidden;

	&.tall {
		aspect-ratio: 2/3;
	}
	&.wide {
		aspect-ratio: 3/2;
	}
	&.square {
		aspect-ratio: 1/1;
	}

	.poster-content {
		position: absolute;
		width: 100%;
		height: 100%;
	}

	.custom-poster {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		bottom: 0;
	}

	.fallback-icon {
		display: flex;
		justify-content: center;
		align-items: center;
		width: 100%;
		height: 100%;
		font-size: 3rem;
	}

	.progress-bar-wrapper {
		position: absolute;
		bottom: 0;
		width: 100%;
	}



	&.surprise {
		.poster-content {
			opacity: 0;
		}

		.surprise-gift img {
			position: absolute;
			top: 50%;
			left: 50%;
			width: 100%;
			height: 100%;
			object-fit: contain;
			object-position: center center;
			max-width: 8em;
			translate: -50% -50%;
			transform: scale(1);
		}
	}
}

.title, .subtitle {
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
	font-size: .85rem;
}


.p-dialog.surprise-modal {
	.surprise-image {
		background: url(@/assets/gift.png) center / contain no-repeat;
		position: absolute;
		top: 50%;
		left: 50%;
		translate: -50% -50%;
	}

	.p-dialog-content {
		display: flex;
		flex-direction: column;
		justify-content: center;
		flex-grow: 1;
	}

	&.revealed {
		transition: 3000ms;
		width: 150vw !important;
		height: 150vh !important;
		max-height: 200vh !important;
		background: #000;
		border-radius: 0;
		overflow: hidden;


		.surprise-image {
			animation: hide-gift 1000ms ease-in forwards;
			animation-delay: 2000ms;
		}
	}
}


@keyframes hide-gift {
	0% {
		transform: translate(0, 0) scale(1);
	}
	

	50% {
		transform: translate(0, 0) scale(1.1);
	}

	100% {
		transform: translate(0, -200vh) scale(1.1);
	}
}

	// .info-button-wrapper {
	// 	position: absolute;
	// 	bottom: 8px;
	// 	right: 8px;
	// 	width: 2rem;
	// 	height: 2rem;
	// 	display: flex;
	// 	align-items: center;
	// 	justify-content: center;
	// 	border-radius: 50%;
	// 	background: rgba(0, 0, 0, 0.6);
	// 	color: white;
	// 	font-size: 0.9rem;
	// 	cursor: pointer;
	// 	transition: background 200ms ease-in-out;
	// 	z-index: 2;

	// 	&:hover,
	// 	&[tv-focus] {
	// 		background: rgba(0, 0, 0, 0.85);
	// 	}
	// }



.stretch-bounce {
	animation: stretch-bounce 2000ms ease-out infinite;
	transform-origin: bottom center;
}

@keyframes stretch-bounce {
	0% {
		transform: translate(0, -0%) scale(1, 1);
	}
	
	10% {
		transform: translate(0, -0%) scale(1, 0.92);
	}

	20% {
		transform: translate(0, -5%) scale(0.96, 1);
	}

	35% {
		transform: translate(0, -0%) scale(1, 0.98);
	}

	45% {
		transform: translate(0, -4%) scale(0.96, 1);
	}

	// finished at 60, pause before restarting
	60% {
		transform: translate(0, -0%) scale(1, 1);
	}

	100% {
		transform: translate(0, -0%) scale(1, 1);
	}
}

</style>