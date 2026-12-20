<script
	setup
	lang="ts"
>
import { useRouter } from 'vue-router';
import { computed, onBeforeMount, onBeforeUnmount, onUnmounted, reactive, ref, watch } from 'vue';
import { MetadataService } from '@/services/metadataService';
import { useBackgroundStore } from '@/stores/background.store';
import ExtrasList from '@/components/ExtrasList.vue';
import { useWatchProgressStore } from '@/stores/watchProgress.store';
import Skeleton from 'primevue/skeleton';
import { useApiStore } from '@/stores/api.store';
import { useScreenStore } from '@/stores/screen.store';
import LibraryItemActions from '@/components/LibraryItemActions.vue';
import { encodeMediaPath } from '@/utils/miscUtils';
import type ToggleButton from 'primevue/togglebutton';
import MediaCard from '@/components/MediaCard.vue';
import PeopleList from '@/components/PeopleList.vue';
import { useMediaStore } from '@/stores/media.store';
import { useUserStore } from '@/stores/user.store';
import type Message from 'primevue/message';
import LoanModal from '@/components/LoanModal.vue';
import { useToast } from 'primevue/usetoast';

const toast = useToast();
const router = useRouter();
const props = defineProps<{
	libraryItem: any; // libraryItem
}>();
const backgroundStore = useBackgroundStore();

const metadata = ref<any>(null);
const isLoadingMetadata = ref(false);

async function loadMetadata() {
	backgroundStore.clearPoster();

	try {
		isLoadingMetadata.value = true;
		metadata.value = await MetadataService.getMetadata(props.libraryItem, true);
		if (metadata.value) {
			backgroundStore.setPoster(metadata.value.background);
		}
	} catch (error) {
		console.error('Error loading metadata', error);
	} finally {
		isLoadingMetadata.value = false;
	}
}


// onBeforeMount(async () => {
// 	loadMetadata();
// });
watch(() => props.libraryItem.relativePath, loadMetadata, { immediate: true })
onBeforeUnmount(() => {
	backgroundStore.clearPoster();
});


const isSeries = computed(() => props.libraryItem.cinemaType === 'series');


function playVideo(path: string, startTime?: number) {
	useMediaStore().playMedia(path, { startTime: startTime });
}

function formatRuntime(minutes: number) {
	const hours = Math.floor(minutes / 60);
	const minutesOver = Math.floor(minutes % 60);
	if (hours === 0) {
		return `${minutesOver}min`;
	}
	return `${hours}hr ${minutesOver}min`;
}

/***************
 * SERIES SEASONS & EPISODES
 */

 // Combine libraryItem.season with matching metadata from metadata.seasons
const episodeToPlay = ref<any>(null);
const activeSeason = ref(metadata.value?.seasons[0] || null);

function episodeKey({ seasonNumber, episodeNumber }) {
	return `s${seasonNumber}:${episodeNumber}`;
}

const mergedSeasons = computed(() => {
	if (!isSeries.value ) {
		return [];
	}
	const seasons = props.libraryItem.seasons.map((season: any) => {
		const metadataSeason = metadata.value?.seasons.find((s: any) => s.seasonNumber === season.seasonNumber);
		const name = season.seasonNumber === 0 ? 'Specials' : (season.name || `Season ${ season.seasonNumber }`);
		const fileEpisodes = season.episodeFiles.flatMap((file: any) => file.episodes).map(episode => {
			const metadataEpisode = metadataSeason?.episodes.find((e: any) => e.episodeNumber === episode.episodeNumber);
			return {
				hasFile: true,
				...episode,
				...metadataEpisode,
				still_thumb: metadataEpisode?.still_thumb || episode.still_thumb,
			};
		});
		const missingEpisodes = metadataSeason?.episodes.filter(me => !fileEpisodes.some((e: any) => e.episodeNumber === me.episodeNumber)) || [];
		return {
			hasFile: false,
			...season,
			...metadataSeason,
			name,
			episodes: [...fileEpisodes, ...missingEpisodes].sort((a, b) => a.episodeNumber - b.episodeNumber),
		};
	});
	// Sort seasons by season number bu put specials last
	seasons.sort((a: any, b: any) => {
		if (a.seasonNumber === 0) {
			return 1;
		}
		if (b.seasonNumber === 0) {
			return -1;
		}
		return a.seasonNumber - b.seasonNumber;
	});
	return seasons;
});

const expandedAdditionalEpisodeKeys = reactive(new Set<string>());
function toggleMissingEpisode(episode) {
	const key = episodeKey(episode);
	if (expandedAdditionalEpisodeKeys.has(key)) {
		expandedAdditionalEpisodeKeys.delete(key);
	}
	else {
		expandedAdditionalEpisodeKeys.add(key);
	}
}
function isEpisodeExpanded(episode) {
	const allEpisodes = mergedSeasons.value.flatMap(s => s.episodes);
	let index = allEpisodes.findIndex(e => e.episodeNumber === episode.episodeNumber && e.seasonNumber === episode.seasonNumber);

	while (allEpisodes[index] && !allEpisodes[index].hasFile) {
		const key = episodeKey(allEpisodes[index]);
		if (expandedAdditionalEpisodeKeys.has(key)) {
			return true;
		}
		index--;
	}
	return false;
}

watch(() => mergedSeasons.value, determineEpisodeToPlay, { immediate: true, deep: true });

function determineEpisodeToPlay() {
	// Find the episode with the most recent watch time
	const allEps = mergedSeasons.value.flatMap((season: any) => season.episodes);
	const scored = allEps.map((episode: any, allEpsIdx) => {
		let score = 0;
		if (!episode.watchProgress) {
			score = 0;
		}
		else {
			score = episode.watchProgress?.watchedAt
		}
		return {
			...episode,
			score,
			allEpsIdx,
		};
	}).filter((episode: any) => episode.score > 0).sort((a,b) => b.score - a.score);
	
	const mostRecent = scored[0];
	const nextEpisode = mostRecent?.watchProgress?.percentage >= 90 ? allEps[mostRecent.allEpsIdx + 1] || null : null;
	
	// Fallback on first episode
	const episode = nextEpisode || mostRecent || allEps[0] || null;

	if (episode && episode === nextEpisode) {
		episode.isNext = true;
	}
	
	// Use this opportunity to update the active season based on the last watched episode
	activeSeason.value =
		mergedSeasons.value.find((season: any) => season.seasonNumber === episode?.seasonNumber)
		// Or select the first season that is not specials
		|| mergedSeasons.value.find((season: any) => season.seasonNumber !== 0)
		|| mergedSeasons.value[0];

	episodeToPlay.value = episode;
};


const resumable = computed(() => {
	return isSeries.value ? (episodeToPlay.value.isNext ? null : episodeToPlay.value) : props.libraryItem.movie;
})
const resumeTime = computed(() => {
	if (resumable.value?.watchProgress && resumable.value.watchProgress.percentage < 90) {
		return resumable.value?.watchProgress.time;
	}
	return 0;
});
const playText = computed(() => {
	if (isSeries.value) {
		return `${ resumeTime.value ? 'Resume' : 'Play' } S${ episodeToPlay.value?.seasonNumber }:E${ episodeToPlay.value?.episodeNumber }`;
	}
	return `${ resumeTime.value ? `Resume (${Math.round(resumable.value.watchProgress.percentage)}%)` : 'Play' }`;
});

watch(
	() => useWatchProgressStore().lastWatchProgress,
	(lastProgress) => {
		if (!lastProgress) return;

		let media;
		if (isSeries.value) {
			media = mergedSeasons.value.flatMap((season: any) => season.episodes).find((episode: any) => episode.relativePath === lastProgress?.relativePath);
		} else {
			// only update for the main movie, ot for extras
			media = lastProgress?.relativePath === resumable.value.relativePath ? resumable.value : null;
		}
		if (media) {
			media.watchProgress = lastProgress.progress;
			if (isSeries.value) {
				episodeToPlay.value = media;
			}
		}
	}
)

const ytAudio = ref<HTMLAudioElement | null>(null);
const ytCanPlay = ref(false);
const ytIsPlaying = ref(false);

function fadeIn(event: Event) {
	const el = event.target as HTMLAudioElement;
	if (!el) return;
	ytIsPlaying.value = true;
	el.volume = 0;
	el.muted = false;
	const maxVolume = 0.25; // Max volume level
	const fadeDuration = 10000; // Duration of the fade-in in milliseconds
	const stepDuration = 100; // Interval duration in milliseconds
	const stepAmount = (maxVolume / fadeDuration) * stepDuration;
	const interval = setInterval(() => {
		el.volume += stepAmount;
		if (el.volume >= maxVolume) {
			el.volume = maxVolume;
			clearInterval(interval);
		}
	}, stepDuration);
}

async function stopYtAudio() {
	if (ytAudio.value) {
		await ytAudio.value.pause();
		ytAudio.value.currentTime = 0;
		ytIsPlaying.value = false;
	}
}
async function playYtAudio() {
	if (ytAudio.value && ytCanPlay.value) {
		await ytAudio.value.play().catch(err => {
			console.warn("Error playing yt audio:", err);
		});
	}
}
onUnmounted(async () => {
	if (ytAudio.value) {
		ytAudio.value.volume = 0;
		await ytAudio.value.pause();
	}
});


/***********
 * LOANING
 */

const loan = computed(() => props.libraryItem.loan);
const loanModal = ref<InstanceType<typeof LoanModal>>();

const canStream = computed(() => {
	if (props.libraryItem.isPublic) return true;
	return loan.value ? loan.value.email === useUserStore().currentUser.email : useUserStore().isOwner;
})

function manageLoan() {
	loanModal.value?.open();
}

async function returnLoan() {
	try {
		await useApiStore().api.delete('/loan?path=' + encodeMediaPath(props.libraryItem.relativePath));
		props.libraryItem.loan = null;
		toast.add({
			life: 5000,
			severity: 'success',
			summary: 'Loan returned',
		})
	}
	catch (e) {
		toast.add({
			life: 5000,
			severity: 'error',
			summary: 'Failed to return loan',
		})
	}
}

</script>

<template>
	<Scroll>
		<div class="cinema-page pl-3 pr-3">
			<div class="top-wrapper">
				<div>
					<div class="poster-wrapper">
						<MediaCard
							:imageUrl="libraryItem?.poster || metadata?.poster_full"
							:progress="isSeries? undefined : resumable?.watchProgress"
							:loading="isLoadingMetadata"
						>
							<template #fallbackIcon>{{ isSeries ? "📺" : "🎞️" }}</template>
						</MediaCard>
					</div>
				</div>

				<div class="left-side" :style="{ flexGrow: 1 }">

					<h1 class="title line-clamp-2">{{ libraryItem.name }}</h1>
					<div style="display: flex; column-gap: 10px; flex-wrap: wrap; align-items: center;">
						<span v-if="libraryItem.year">{{ libraryItem.year }}</span>
						<span v-if="metadata?.runtime">{{ formatRuntime(metadata.runtime) }}</span>
						<span v-if="metadata?.content_rating">{{ metadata.content_rating }}</span>
					</div>

					<br />
					<StarRating :rating="metadata?.rating || 0" :votes="metadata?.votes || 0" />

					<br />
					<div class="flex-row-center flex-wrap">
						<div class="flex-row-center">
							<template v-if="canStream">
								<Button
									:size="'large'"
									class="play-button"
									@click="() => playVideo(resumable.relativePath, resumeTime)"
									data-focus-priority="1"
								>
									<i class="pi pi-play" />
									{{ playText }}
								</Button>
							</template>
							<template v-else>
								<Message size="large" severity="secondary">
									Unavailable
								</Message>
							</template>
						</div>
						
						<div class="flex-row-center">
							<Button
								v-if="resumeTime && canStream"
								:size="'large'"
								variant="text"
								severity="contrast"
								btn-blur-hover
								@click="() => playVideo(resumable.relativePath, resumable.startTime || 0)"
								icon="pi pi-replay"
							>
							</Button>
							<Button
								v-if="ytCanPlay"
								:icon="ytIsPlaying ? 'pi pi-volume-up pi-spin' : 'pi pi-volume-up'"
								:size="'large'"
								variant="text"
								severity="contrast"
								btn-blur-hover
								@click="() => (ytIsPlaying ? stopYtAudio() : playYtAudio())"
							/>
							<LibraryItemActions :libraryItem="libraryItem" :additionalItems="useUserStore().isOwner ? [{ matIcon: 'hand_package', label: 'Loan', command: manageLoan }] : undefined">
								<Button
									icon="pi pi-ellipsis-v"
									:size="'large'"
									variant="text"
									severity="contrast"
									btn-blur-hover
								/>
							</LibraryItemActions>
						</div>
					</div>
					

					<div class="hide-md" style="max-width: 50em;">
						<br />
						<template v-if="isLoadingMetadata">
							<Skeleton width="100%" height="20px" class="my-1" />
							<Skeleton width="100%" height="20px" class="my-1" />
							<Skeleton width="100%" height="20px" class="my-1" />
							<Skeleton width="33%" height="20px" class="my-1" />
						</template>
						<template v-else>
							<div class="line-clamp-3">{{ metadata?.overview }}</div>
							<div class="mt-2" v-if="metadata?.genres.length">Genres: <i>{{ metadata?.genres.join(', ') }}</i></div>
						</template>
					</div>
				</div>
			</div>

			<Message v-if="loan && (canStream || useUserStore().isOwner)" severity="warn" class="flex-row-center">
				<template #icon><i class="material-symbols-outlined text-2xl">hand_package</i></template>
				This title is on loan {{ loan.expires ? `until ${ new Date(loan.expires).toLocaleDateString() }` : 'indefinitely' }}
				<Button v-if="useUserStore().isOwner" text severity="info" @click="manageLoan">Manage Loan</Button>
				<Button v-else-if="canStream" text severity="info" @click="returnLoan">Return Loan</Button>
			</Message>
		
			<div class="show-sm">
				<template v-if="isLoadingMetadata">
					<Skeleton width="100%" height="20px" class="my-1" />
					<Skeleton width="100%" height="20px" class="my-1" />
					<Skeleton width="100%" height="20px" class="my-1" />
					<Skeleton width="33%" height="20px" class="my-1" />
				</template>
				<template v-else>
					<div>{{ metadata?.overview }}</div>
					<div class="mt-2" v-if="metadata?.genres.length">Genres: <i>{{ metadata?.genres.join(', ') }}</i></div>
				</template>
			</div>

			<div v-if="isSeries">
				<h2 class="mb-2">Seasons</h2>
				<div class="seasons-wrapper" :class="{ 'wide': !useScreenStore().isSkinnyScreen }">
					<div class="selection-wrapper">
						<div class="selection flex flex-column align-items-start gap-2">
							<div>
								<Button
									v-for="season in mergedSeasons"
									:key="season.seasonNumber"
									class="season-button"
									data-tvNavJumpRow="seasons"
									data-tvnav_noscroll="true"
									severity="contrast"
									:variant="activeSeason.seasonNumber === season.seasonNumber ? '' : 'text'"
									@click="() => activeSeason = season"
								>
									{{ season.name }}
								</Button>
							</div>
							
							<div v-if="activeSeason.overview">{{ activeSeason.overview }}</div>
						</div>
					</div>
					<div class="season-details flex flex-column gap-4" v-if="activeSeason">
						<div class="episodes-list flex flex-column gap-4">
							<template v-for="(episode, i) in activeSeason.episodes" :key="episode.relativePath">
								<div
									v-if="!episode.hasFile && (i === 0 || activeSeason.episodes[(i as number) - 1].hasFile)"
								>
									<Button
										@click="toggleMissingEpisode(episode)"
										small
										severity="secondary"
										btn-blur
										class="flex-row-center gap-3"
									>
										View missing episodes
										<span>
											<i class="pi" :class="expandedAdditionalEpisodeKeys.has(episodeKey(episode)) ? 'pi-chevron-down' : 'pi-chevron-right'" />
										</span>
									</Button>
								</div>

								<div class="episode-item" v-if="episode.hasFile || isEpisodeExpanded(episode)" :class="{ 'pl-5': isEpisodeExpanded(episode) }">
									<div class="episode-poster-wrapper">
										<MediaCard
											navJumpRow="seasons"
											:imageUrl="episode.still_thumb"
											:aspectRatio="'wide'"
											:playSrc="canStream ? episode.relativePath : undefined"
											:startTime="episode.startTime"
											:progress="episode.watchProgress"
											:loading="isLoadingMetadata"
											:tvNavable="true"
										>
											<template #fallbackIcon>📺</template>
											<template #poster v-if="!episode.hasFile">
												<i class="material-symbols-outlined h-full w-full flex-center-all text-6xl" style="background-image: radial-gradient(#000c, transparent 50%);">movie_off</i>
											</template>
										</MediaCard>
									</div>
									<div class="episode-info flex-grow-1">
										<div class="flex align-items-center gap-2">
											<div>
												<h3>{{ episode.name }}{{ episode.version ? ` (${episode.version})` : '' }}</h3>
												<div style="display: flex; gap: 10px; flex-wrap: wrap;">
													<span>Ep. {{ episode.episodeNumber }}</span>
													<span v-if="episode.runtime">{{ formatRuntime(episode.runtime) }}</span>
													<span v-if="episode.content_rating">{{ episode.content_rating }}</span>
												</div>
											</div>
											<LibraryItemActions v-if="episode.hasFile" :libraryItem="episode" />
										</div>
										
										<div class="mt-3 line-clamp-4">
											<template v-if="isLoadingMetadata">
												<Skeleton width="100%" height="20px" class="my-1" />
												<Skeleton width="33%" height="20px" class="my-1" />
											</template>
											<template v-else>
												{{ episode.overview }}
											</template>
										</div>
									</div>
								</div>
							</template>
						</div>
						
						<div v-if="activeSeason.extras?.length > 0">	
							<h3>{{ activeSeason.name }} Extras</h3>
							<ExtrasList :extras="activeSeason.extras" />
						</div>
					</div>
				</div>
			</div>

			<div v-if="isLoadingMetadata || metadata?.credits">
				<h2>Cast & Crew</h2>
				<PeopleList :loading="isLoadingMetadata" :credits="metadata?.credits" />
			</div>
			<div v-if="libraryItem.extras?.length > 0">	
				<h2>Extras</h2>
				<ExtrasList :extras="libraryItem.extras" :readonly="!canStream" />
			</div>

			<!-- <audio
				ref="ytAudio"
				:src="useApiStore().apiUrl + '/stream-yt-search?q=' + (`${libraryItem.name} ${libraryItem.year} music ost main theme`).replace(/[&?=/]/g, '')"
				controls
				:autoplay="useScreenStore().detectedTv"
				onloadeddata="this.volume = 0"
				@canplay="ytCanPlay = true"
				@play="fadeIn"
				@pause="ytIsPlaying = false"
				@ended="ytIsPlaying = false"
				muted
				hidden
				loop
			>
				Your browser does not support the audio element.
			</audio> -->
		</div>
		<br />

		<LoanModal ref="loanModal" v-model="libraryItem.loan" />
	</Scroll>
</template>

<style
	lang="scss"
	scoped
>

.show-sm {
	display: none;
}

@media screen and (max-width: 800px) {
	.hide-md {
		display: none;
	}
	.show-sm {
		display: block;
	}

	.title {
		font-size: 1.5em;
	}
}

.cinema-page {
	display: flex;
	flex-direction: column;
	gap: 30px;
    text-shadow: 0 0 8px #0006;
}

.top-wrapper {
	display: flex;
	align-items: end;
	gap: 20px;
}

.poster-wrapper {
	width: min(225px, 30vw, 47vh);
}

.episode-item {
	display: flex;
	gap: 1rem;
	max-width: 50rem;

	.episode-poster-wrapper {
		flex: 0 0 min(13rem, 35vw);
	}
}

.seasons-wrapper {
	display: flex;
	flex-direction: column;
	gap: 1rem;

	.season-details {
		flex: 1;
		overflow: hidden;
		--card-growth-margin: 0.65rem;
		padding-top: var(--card-growth-margin);
		padding-left: var(--card-growth-margin);
		padding-right: var(--card-growth-margin);
		margin-top: calc(-1 * var(--card-growth-margin));
		margin-left: calc(-1 * var(--card-growth-margin));
		margin-right: calc(-1 * var(--card-growth-margin));
	}

	&.wide {
		flex-direction: row;
		gap: 3rem;

		.selection-wrapper {
			flex: 0 0 max(20vw, 15rem);
		}

		.selection {
			position: sticky;
			top: 1rem;
		}
	}

}

</style>
