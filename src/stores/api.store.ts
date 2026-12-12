import { computed, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import axios from 'axios';
import { AuthService } from '@/services/AuthService';
import { encodeMediaPath } from '@/utils/miscUtils';

export type Host = {
	hostname: string;
	baseUrl: string;
	appUrl?: string;
	status?: 'connected' | 'failed';
	isCustom?: boolean;
}

export const useApiStore = defineStore('Api', () => {
	const standardHosts: Array<Host> = [
		...(window.location.href.includes(':5') ? [{ hostname: 'Local', baseUrl: "http://localhost:5000", appUrl: "http://localhost:5173" }] : []),
		...(import.meta.env.VITE_DEV_HOST_URL ? [{ hostname: 'Dev', baseUrl: import.meta.env.VITE_DEV_HOST_URL, appUrl: import.meta.env.VITE_DEV_HOST_URL }] : []),
		{ hostname: 'Remote', baseUrl: import.meta.env.VITE_REMOTE_HOST_URL },
		{ hostname: 'LAN', baseUrl: import.meta.env.VITE_LAN_HOST_URL },
	];
	const additionalHosts = ref<Array<Host>>(loadCustomHosts());
	const availableHosts = computed(() => standardHosts.concat(additionalHosts.value));

	const isInitializing = ref(true);
	const selectedHost = ref<Host | null>(null);
	const baseUrl = computed(() => selectedHost.value?.baseUrl);
	const apiUrl = computed(() => selectedHost.value?.baseUrl + '/api');

	const api = computed(() => {
		const client = axios.create({
			baseURL: apiUrl.value,
			withCredentials: true,
		})

		client.interceptors.response.use(null, async (error) => {
			if (error.isAxiosError && error.response?.status === 401) {
				console.log("Received unauthenticated response. Logging out");
				await AuthService.signOut();
			}

			return Promise.reject(error);
		})

		return client;
	});

	async function testConnection(host: Host): Promise<boolean> {
		try {
			const response = await axios.get(host.baseUrl + '/health');
			const success = response.status === 200;
			host.status = success ? 'connected' : 'failed';
			return success;
		} catch (error) {
			host.status = 'failed';
			console.error(`Connection failed for ${host.hostname}:`, error);
			return false;
		}
	}

	async function connectToFirstAvailableHost() {
		let successfulHost;
		for (const host of availableHosts.value) {
			if (host.baseUrl) {
				const success = await testConnection(host);
				if (success) {
					successfulHost = host;
					break;
				}
			}
		}
		selectedHost.value = successfulHost || null;
		isInitializing.value = false;
	}
	// connectToFirstAvailableHost().catch((error) => {
	// 	console.error('Error connecting to first available host:', error);
	// });

	function hostMatchesLocation(host: Host) {
		return host.baseUrl.includes(location.origin.split(':5')[0]);
	}

	async function connectToDomainHost() {
		const domainHost = availableHosts.value.find(hostMatchesLocation);
		if (domainHost) {
			await connectToHost(domainHost);
		}
		isInitializing.value = false;
	}

	async function connectToHost(host: Host) {
		if (host.baseUrl) {
			const success = await testConnection(host);
			if (success) {
				selectedHost.value = host;
				if (!hostMatchesLocation(host)) {
					location.href = host.appUrl || host.baseUrl;
				}
				return true;
			}
		}
		return false;
	}


	function loadCustomHosts(): Array<Host> {
		return JSON.parse(localStorage.getItem('customHosts') || '[]');
	}

	function saveCustomHosts() {
		localStorage.setItem('customHosts', JSON.stringify(additionalHosts.value));
	}

	function addHost(name: string, baseUrl: string) {
		const newHost: Host = {
			hostname: name,
			baseUrl: baseUrl,
			isCustom: true,
		};
		additionalHosts.value.push(newHost);
		saveCustomHosts();
		return newHost;
	}

	function updateHost(name: string, data: Partial<Host>) {
		const host = additionalHosts.value.find((host) => host.hostname === name);
		if (host && host.isCustom) {
			Object.assign(host, data);
			saveCustomHosts();
		}
	}

	function removeHost(name: string) {
		const host = additionalHosts.value.find((host) => host.hostname === name);
		if (host && host.isCustom) {
			additionalHosts.value = additionalHosts.value.filter((h) => h.hostname !== name);
			saveCustomHosts();
		}
	}

	return {
		connectToDomainHost,
		isInitializing,
		selectedHost,
		baseUrl,
		apiUrl,
		api,
		availableHosts,
		connectToHost,
		addHost,
		updateHost,
		removeHost,

		resolve(path?: string) {
			if (!path) {
				return '';
			}
			if (!apiUrl.value) {
				throw new Error('No host selected');
			}
			let resolvedPath = path;
			if (path.startsWith('http')) {
				resolvedPath = path.replace(/\/api\//, '/');
			}
			else if (path.startsWith('/public')) {
				resolvedPath = path;
			}
			else if (path.startsWith('/')) {
				resolvedPath = apiUrl.value + path;
			}
			else {
				resolvedPath = apiUrl.value + '/' + path;
			}
			return resolvedPath;
		},

		getStreamUrl(mediaPath: string) {
			return apiUrl.value + '/stream?path=' + encodeMediaPath(mediaPath);
		},
	}
})
