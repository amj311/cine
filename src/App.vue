<script
	setup
	lang="ts"
>
import { RouterView, useRoute } from 'vue-router'
import { useScreenStore } from './stores/screen.store';
import AppBackground from './components/AppBackground.vue';
import { computed, onMounted, ref, watchEffect } from 'vue';
import { useConfirm } from "primevue/useconfirm";
import { useToast } from "primevue/usetoast";
import { usePageTitleStore } from './stores/pageTitle.store';
import { useApiStore, type Host } from './stores/api.store';
import { useUserStore } from './stores/user.store';
import LoginPage from './views/LoginPage.vue';
import OfflinePage from './views/OfflinePage.vue';
import SharedPage from './components/NothingFound.vue';
import { useSettingsStore } from './stores/settings.store';
import ProgressBar from 'primevue/progressbar';
import { AuthService } from './services/AuthService';
import Logo from './components/Logo.vue';
import { useProfileStore } from './stores/profile.store';
import DemoView from './views/DemoView.vue';
import SurprisesOverlay from './components/SurprisesOverlay.vue';

const apiStore = useApiStore();

usePageTitleStore();
const tvNavigationStore = useScreenStore();
const showDebug = computed(() => useSettingsStore().localSettings.show_debug);

const profileStore = useProfileStore();
watchEffect(() => {
	const profileName = profileStore.activeProfile?.name;
	usePageTitleStore().setTitle(profileName ? `OlivePlex: ${profileName}` : 'OlivePlex');
});

const confirm = useConfirm();
const toast = useToast();

async function handleExitFullscreen() {
	return new Promise<boolean>((resolve) => {
		confirm.require({
			message: 'Oops - would you lke to go fullscreen again?',
			accept: () => resolve(true),
			reject: () => resolve(false),
		});
	});
}

function suggestTvMode() {
	return new Promise<boolean>((resolve) => {
		confirm.require({
			message: 'This looks like a TV environment. Do you want to enable TV navigation?',
			accept: () => resolve(true),
			reject: () => resolve(false),
		});
	});
}

async function alertTvDetected() {
	toast.add({
		severity: 'info',
		summary: 'TV detected',
		detail: 'TV Navigation has been enabled. You can use the arrow keys to navigate.',
		life: 5000,
	});
}

const lastKey = ref('');

const isInitializing = ref(true);

onMounted(async () => {
	window.addEventListener('keydown', (e)=>lastKey.value = e.key);

	// Allow auth some time to warm up and check for active session
	await useApiStore().connectToDomainHost();
	await AuthService.initialize();
	await new Promise(res => setTimeout(res, 500));
	await useUserStore().loadSessionData();

	// Honor ?profile=<id> query param — switch to the specified profile if it exists for this user
	const paramProfileId = new URLSearchParams(window.location.search).get('profile');
	if (paramProfileId) {
		const profileStore = useProfileStore();
		if (profileStore.profiles.some((p) => p.id === paramProfileId)) {
			profileStore.setActiveProfile(paramProfileId);
		}
	}

	isInitializing.value = false;
});

const route = useRoute();
const showNavbar = computed(() => {
	return !route?.path.startsWith('/play')
})

</script>

<template>
	<AppBackground />
	<div class="dark-app app-wrapper" :style="{ maxHeight: '100%', height: '100%', overflowY: 'hidden' }">
		<template v-if="isInitializing || apiStore.isInitializing || !useUserStore().hasLoadedSessionData">
			<div id="longLoading" class="flex-col-center gap-5 text-4xl">
				<Logo />
				<br />
				<i class="pi pi-spinner pi-spin" />
			</div>
		</template>

		<template v-else-if="!apiStore.selectedHost">
			<OfflinePage />
		</template>

		<template v-else-if="route.name === 'demo'">
			<DemoView />
		</template>

		<template v-else-if="!useUserStore().isLoggedIn">
			<LoginPage />
		</template>

		<template v-else>
			<div class="nav-wrapper" v-if="showNavbar">
				<NavBar />
			</div>
			<div class="body-wrapper">
				<RouterView v-slot="{ Component }">
					<KeepAlive :include="['BrowseView']">
						<component :is="Component" />
					</KeepAlive>
				</RouterView>
			</div>
		</template>
	</div>

	<div v-if="showDebug" class="debug-info">
		Last key: {{ lastKey }}<br />
		Last mouse move: {{ tvNavigationStore.lastMouseMove }}<br />
		Last mouse position: {{ tvNavigationStore.lastMousePosition }}<br />
		Last mouse move time: {{ tvNavigationStore.lastMouseMoveTime }}<br />
		Last direction: {{ tvNavigationStore.lastDetectedDirection }}<br />
		Focused: {{ tvNavigationStore.lastFocusedEl ? `${tvNavigationStore.lastFocusedEl.tagName}${tvNavigationStore.lastFocusedEl.id ? '#'+tvNavigationStore.lastFocusedEl.id : ''}.${Array.from(tvNavigationStore.lastFocusedEl.classList).join('.')}` : 'none' }}<br />
	</div>

	<ConfirmDialog
		class="tvNavigationFocusArea"
	/>
	<Toast>
		<template #message="{ message }">
			<div class="w-full flex flex-column gap-2">
				<h4 v-if="message.summary">{{ message.summary }}</h4>
				<div v-if="message.detail">{{ message.detail }}</div>
				<ProgressBar v-if="message.progressRef" :value="message.progressRef" :showValue="false" style="height: 8px" />
			</div>
		</template>
	</Toast>
	<SurprisesOverlay />
</template>

<style>

.app-wrapper {
	display: flex;
	flex-direction: column;
	height: 100%;

	padding-top: var(--safe-area-inset-top);
	padding-bottom: var(--safe-area-inset-bottom);

	.body-wrapper {
		flex-grow: 1;
		min-height: 0;
	}
}


#longLoading {
	position: fixed;
	top: 50%;
	left: 50%;
	translate: -50% -50%;
	padding: 1em;
	border-radius: 5px;
	z-index: 1000;
	display: flex;
	justify-content: center;
	align-items: center;
	gap: .5em;
}

.debug-info {
	position: fixed;
	top: 0;
	left: 0;
	color: white;
	padding: 1em;
	z-index: 10000;
	pointer-events: none;
	background-color: rgba(0, 0, 0, 0.5);
}

</style>
