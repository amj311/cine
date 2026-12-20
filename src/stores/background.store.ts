import { ref, watch } from 'vue'
import { defineStore } from 'pinia'
import { useApiStore } from './api.store';

// const DEFAULT_BG = "https://wallpaperaccess.com/full/4477509.jpg";
// const DEFAULT_BG = '/assets/bg.jpg';

export const useBackgroundStore = defineStore('Background', () => {
	const posterUrl = ref<string | null>(null);
	const posterShape = ref<string>('wide');

	function setPoster(url: string, options = { shape: 'wide' }) {
		if (!url) {
			posterUrl.value = null;
			return;
		}
		posterUrl.value = useApiStore().resolve(url) || null;
		posterShape.value = options.shape || 'wide';
	}

	return {
		posterUrl,
		posterShape,
		setPoster,
		clearPoster() {
			setPoster('');
		}
	}
})
