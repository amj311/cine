import { ref, watch } from 'vue'
import { defineStore } from 'pinia'
import { useScreenStore } from './screen.store';
import { isTvDevice } from '@/utils/tvDevice';

const defaultSettings = {
	is_tv: false,
	tv_nav: false,
	is_tv_manual: false,
	tv_nav_manual: false,
	show_debug: false,
	use_mse_streaming: false,
}

export const useSettingsStore = defineStore('Settings', () => {
	const savedSettings = JSON.parse(localStorage.getItem('_op_localSettings') || '{}');
	const localSettings = ref({ ...defaultSettings, ...savedSettings });
	watch(() => localSettings.value, () => localStorage.setItem('_op_localSettings', JSON.stringify(localSettings.value)), { deep: true, immediate: true });

	watch(() => ({
		is_tv: localSettings.value.is_tv,
		tv_nav: localSettings.value.tv_nav,
	}), () => {
		useScreenStore().setAsTv(localSettings.value.is_tv);
		useScreenStore().setTvNavigation(localSettings.value.is_tv && localSettings.value.tv_nav);
	}, { immediate: true });

	async function applyDetectedTvDefaults() {
		if (!await isTvDevice()) {
			return;
		}

		if (!localSettings.value.is_tv_manual) {
			localSettings.value.is_tv = true;
		}
		if (!localSettings.value.tv_nav_manual) {
			localSettings.value.tv_nav = true;
		}
	}
	void applyDetectedTvDefaults().catch((error) => {
		console.error('Failed to detect TV device', error);
	});

	return {
		localSettings,
	}
})
