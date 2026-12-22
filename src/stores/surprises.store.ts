import { ref, watch } from 'vue'
import { defineStore } from 'pinia'
import { useApiStore } from './api.store';

export type Surprise = {
	relativePath: string,
	until: string,
	pin?: string,
	title?: string,
}

export const useSurprisesStore = defineStore('surprises', () => {
	const viewingSurpriseItems = ref<Array<Surprise>>([]);

	return {
		viewingSurpriseItems,
		viewSurprises(surprises: Surprise[]) {
			viewingSurpriseItems.value = surprises;
		},
		closeSurprises() {
			viewingSurpriseItems.value = [];
		}
	}
})
