<script
	setup
	lang="ts"
>
import { useBackgroundStore } from '@/stores/background.store';
import { wait } from '@/utils/miscUtils';
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';

const canvasRef = ref<HTMLCanvasElement | null>(null);

const backgroundStore = useBackgroundStore();
const currentPosterUrl = ref('');

function getCanvasCtx() {
	if (!canvasRef.value) {
		return null;
	}
	return canvasRef.value.getContext('2d');
}

watch(() => backgroundStore.posterUrl, async (newUrl) => {
	if (!canvasRef.value) {
		return;
	}

	changePoster(newUrl).catch((err) => {
		console.error('Error drawing poster:', err);
	});
});


// do changes to canvas in timeout so they can be cancelled.
// Removing an in-place photo always waits for the fade animation
// Once fully faded the next photo is immediate so it can fade back in
let canvasTimer = 0;
let fadingPromise: Promise<void>;
const hideBackground = ref(true);

async function clearPoster() {
	// ALWAYS clear with an animation
	// Keep track of when fading is done
	hideBackground.value = true;

	clearTimeout(canvasTimer);
	fadingPromise = new Promise((res) => {
		canvasTimer = setTimeout(() => {
			const ctx = getCanvasCtx();
			if (!canvasRef.value || !ctx) {
				return;
			}
			if (ctx) {
				ctx.clearRect(0, 0, canvasRef.value.width, canvasRef.value.height);
				canvasRef.value.classList.remove('drawn');
			}
			res();
		}, 600);
	});
}

/**
 * Draws an image, as a gradient applied to it, above another image.
 */
async function changePoster(url: string | null) {
	const ctx = getCanvasCtx();
	if (!canvasRef.value || !ctx) {
		return;
	}

	// 1: initiate fade and schedule canvas clear
	if (currentPosterUrl.value) {
		clearPoster();
		await fadingPromise;
	}
	
	currentPosterUrl.value = url || '';
	if (currentPosterUrl) {
		const gradImg = await loadImage(url);

		const STANDARD_WIDTH = 1280;
		const adjustedImageHeight = Math.floor((gradImg.height / gradImg.width) * STANDARD_WIDTH);
		const width = Math.floor(STANDARD_WIDTH);
		const height = Math.floor(adjustedImageHeight);

		canvasRef.value.width = width;
		canvasRef.value.height = height;

		ctx.drawImage(gradImg, 0, 0, width, height);

		const shapeCoefficient = backgroundStore.posterShape === 'square' ? 0.5 : 0.8;
		const yOffset = 0 - height * shapeCoefficient; // to lift gradient into area
		const gradient = ctx.createRadialGradient(width, yOffset, width * .5, width, yOffset, width);
		gradient.addColorStop(0, 'rgba(255, 255, 255, 0)');
		gradient.addColorStop(.75, 'rgba(255, 255, 255, .75)');
		gradient.addColorStop(1, 'rgba(255, 255, 255, 1)');

		ctx.fillStyle = gradient;
		ctx.globalCompositeOperation = 'destination-out';
		ctx.fillRect(0, 0, width, height);
		canvasRef.value.classList.add('drawn');

		// initiate return animation
		hideBackground.value = false;
	}
};

/**
 * Loads an Image object via a Promise.
 * @param {String} url - Location of an image file
 * @return {Promise<Image>} Returns a promise that resolves to an Image.
 */
 function loadImage(url) {
	return new Promise<HTMLImageElement>((resolve, reject) => {
		const img = new Image();
		img.addEventListener('load', () => resolve(img));
		img.addEventListener('error', reject);
		img.src = url;
	});
};

const route = useRoute();
const isOnBackgroundRoute = computed(() => {
	return route?.name === 'browse' || route?.name === 'demo';
});

const backgroundImage = computed(() => currentPosterUrl.value ? `url('${currentPosterUrl.value}')` : undefined);

</script>

<template>
	<div :style="{ backgroundImage: (isOnBackgroundRoute && !hideBackground) ? backgroundImage : undefined }" class="app-background"></div>
	<div class="app-background-overlay"></div>
	<canvas ref="canvasRef" id="app-background-poster" :class="{ show: isOnBackgroundRoute && !hideBackground }"></canvas>
</template>

<style lang="scss">
	.app-background {
		position: fixed;
		top: 0;
		left: 0;
		right: 0;
		bottom: 0;
		background-size: cover;
		background-position: center 75%;
		background-repeat: no-repeat;
		background-image: url(@/assets/bg.jpg);
		filter: blur(50px) opacity(0.4);
		z-index: -1;
		transition: all 600ms;
	}
	.app-background-overlay {
		position: fixed;
		top: 0;
		left: 0;
		right: 0;
		bottom: 0;
		background-color: var(--color-background);
		opacity: 0.6;
		z-index: -1;
	}

	#app-background-poster {
		position: fixed;
		top: 0;
		right: 0;
		bottom: 0;
		width: 95%;
		z-index: -1;
		opacity: 0;
		transition: all 600ms;

		&.show {
			opacity: .7;
		}
	}
</style>
