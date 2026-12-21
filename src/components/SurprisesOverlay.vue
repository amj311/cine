<script setup lang="ts">
import { useApiStore } from '@/stores/api.store';
import Button from 'primevue/button';
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import InputText from 'primevue/inputtext';
import { useMediaStore } from '@/stores/media.store';
import { wait } from '@/utils/miscUtils.js';
import NavTrigger from './utils/NavTrigger/NavTrigger.vue';
import { useSurprisesStore } from '@/stores/surprises.store.js';
import type Dialog from 'primevue/dialog';
import type Card from 'primevue/card';
import { noFocusClass } from '@/stores/screen.store.js';

const surprisesStore = useSurprisesStore();
const surprises = computed(() => surprisesStore.viewingSurpriseItems);
const centeredSurpriseIdx = ref(0);

watch(() => surprises.value.length, (length) => {
	if (length) {
		centeredSurpriseIdx.value = 0;
		trigger.value?.open();
	}
})

function close() {
	useSurprisesStore().closeSurprises();
	ignoreSurprise.value = false;
	draftPin.value = '';
	showPinInput.value = false;
}

const props = defineProps<{
	imageUrl?: string;
	fallbackImage?: string,
	imagePosition?: 'top' | 'center' | 'bottom';
	aspectRatio?: 'tall' | 'wide' | 'square';
	width?: number;
	height?: number;
	title?: string;
	subtitle?: string;
	progress?: any; // Progress
	startTime?: number;
	playSrc?: string;
	tvNavable?: boolean;
	action?: () => void;
	infoAction?: () => void;
	loading?: boolean;
	surprise?: {
		relativePath: string,
		until: string,
		pin?: string,
		title?: string,
	},
	navJumpRow?: string,
}>();


function playVideo() {
	if (!props.playSrc) {
		return;
	}
	useMediaStore().playMedia(props.playSrc, {
		startTime: ((props.progress?.percentage < 90 ? props.progress?.time : null) || props.startTime) ?? undefined,
	})
}

const normalAction = computed(() => {
	if (props.action) {
		return props.action;
	}
	if (props.playSrc) {
		return playVideo;
	}
	return undefined;
})
const onClick = computed(() => {
	if (hideSurprise.value && !ignoreSurprise.value) {
		return async () => await trigger.value?.open();
	}
	return normalAction.value;
});

const trigger = ref<InstanceType<typeof NavTrigger>>();
const revealedSurprise = ref(false);
const hideSurprise = computed(() => props.surprise && !revealedSurprise.value);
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
	await trigger.value?.close();
	if (typeof normalAction.value === 'function') {
		normalAction.value();
	}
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
 
function centered(idx: number) {
	return idx === centeredSurpriseIdx.value;
}
</script>

<template>
<NavTrigger
	ref="trigger"
	:onClose="close"
>
	<template #default="{ show }">
		<Dialog
			:visible="show"
			blockScroll
			modal
		>
			<template #container>
				<div class="modals-wrapper">
					<Card
						v-for="surpriseItem, idx in surprises"
						class="surprise-modal"
						:class="{
							revealed: revealedSurprise,
							[noFocusClass]: idx !== centeredSurpriseIdx,
							centered: idx === centeredSurpriseIdx,
							left: idx === centeredSurpriseIdx - 1,
							moreLeft: idx < centeredSurpriseIdx - 1,
							right: idx === centeredSurpriseIdx + 1,
							moreRight: idx > centeredSurpriseIdx + 1
						}"
						visible
						:closable="false"
					>
						<template #content>
							<Button v-if="!revealedSurprise && centered(idx)" class="absolute top-0 right-0 m-2" size="large" text severity="secondary" icon="pi pi-times" rounded @click="trigger?.close" data-focus-priority="1" />
							
							<Button v-if="!revealedSurprise && centered(idx) && centeredSurpriseIdx > 0" class="absolute tab-button" size="large" text severity="secondary" icon="pi pi-chevron-left" rounded @click="centeredSurpriseIdx -= 1" data-focus-priority="1" style="top: 50%; left: -3rem" />
							<Button v-if="!revealedSurprise && centered(idx) && centeredSurpriseIdx < surprises.length - 1" class="absolute tab-button" size="large" text severity="secondary" icon="pi pi-chevron-right" rounded @click="centeredSurpriseIdx += 1" data-focus-priority="1" style="top: 50%; right: -3rem" />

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
										<InputText transparent v-model="draftPin" v-if="showPinInput && centered(idx)" @keydown.enter="bypassSurprise" placeholder="Enter PIN" @keyup.escape="showPinInput = false" />
									</div>
								</div>

								<template v-if="!revealedSurprise">
									<h2 class="">{{ surpriseItem?.title || 'Surprise!' }}</h2>
									
									<Button v-if="canRevealSurprise" label="OPEN NOW!" data-focus-priority="2" severity="secondary" size="large" @click="revealSurprise" />
									<div v-else class="flex-col-center gap-2">
										<div>This media will open in...</div>
										<div class="text-5xl"><Countdown :endMs="new Date(surpriseItem!.until).getTime()" /></div>
									</div>
								</template>
							</div>
						</template>
					</Card>
				</div>
			</template>
		</Dialog>
	</template>
</NavTrigger>

</template>

<style lang="scss">
.modals-wrapper {
	position: fixed;
	top: 0;
	left: 0;
	translate: -50% -50%;
	width: 100vw;
	max-width: 30rem;
}

.tab-button {
	z-index: 102;
}

.p-card.surprise-modal {
	position: absolute;
	top: 50%;
	left: 50%;
	translate: -50% -50%;
	background: rgba(52, 52, 52);
	box-shadow: 0 0 1rem #0005;

	width: calc(100vw - 5rem);
	max-width: 20rem;
	z-index: 100;
	transition: 500ms;

	pointer-events: none;

	&.moreLeft {
		transform: scale(0.7) translateX(-12rem);
		opacity: 0;
	}

	&.left {
		transform: scale(0.8) translateX(-6rem);
		opacity: 0.85;
		z-index: 101;
	}

	&.centered {
		z-index: 102;
		opacity: 1;
		pointer-events: all;
	}

	&.right {
		transform: scale(0.8) translateX(6rem);
		opacity: 0.85;
		z-index: 101;
	}

	&.moreRight {
		transform: scale(0.7) translateX(12rem);
		opacity: 0;
	}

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