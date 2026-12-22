<script setup lang="ts">
import { useRouter } from 'vue-router';
import MediaCard from './MediaCard.vue';
import { useQueryPathStore } from '@/stores/queryPath.store';
const router = useRouter();

const props = defineProps<{
	libraryItem: any,	
	action?: () => void;
}>();
</script>

<template>
	<MetadataLoader :media="libraryItem">
		<template #default="{ metadata, isLoadingMetadata }">
			<MediaCard
				v-if="libraryItem.cinemaType === 'movie'"
				:imageUrl="libraryItem.poster || metadata?.poster_thumb"
				:aspectRatio="'tall'"
				:title="libraryItem.name"
				:subtitle="libraryItem.year"
				:action="() => useQueryPathStore().goTo(libraryItem.relativePath)"
				:progress="libraryItem.watchProgress"
				:loading="isLoadingMetadata"
				:surprise="libraryItem.surprise"
			>
				<template #fallbackIcon>🎞️</template>
			</MediaCard>

			<MediaCard
				v-if="libraryItem.cinemaType === 'series'"
				tvNavable
				:imageUrl="libraryItem.poster || metadata?.poster_thumb"
				:aspectRatio="'tall'"
				:title="libraryItem.name"
				:subtitle="`${libraryItem.numSeasons} Season${libraryItem.numSeasons === 1 ? '' : 's'}`"
				:progress="libraryItem.movie?.watchProgress"
				:action="() => useQueryPathStore().goTo(libraryItem.relativePath)"
				:loading="isLoadingMetadata"
				:surprise="libraryItem.surprise"
			>
				<template #fallbackIcon>📺</template>
			</MediaCard>

			<MediaCard
				v-if="libraryItem.type === 'album' || libraryItem.type === 'audiobook'"
				tvNavable
				:imageUrl="libraryItem.poster || libraryItem.cover_thumb"
				:aspectRatio="'square'"
				:title="libraryItem.title"
				:subtitle="libraryItem.artist || libraryItem.author"
				:progress="libraryItem.watchProgress"
				:action="() => useQueryPathStore().goTo(libraryItem.relativePath)"
				:loading="isLoadingMetadata"
				:surprise="libraryItem.surprise"
			>
				<template #fallbackIcon>💿</template>
			</MediaCard>

			<MediaCard
				v-if="libraryItem.type === 'collection'"
				tvNavable
				:aspectRatio="'tall'"
				:title="libraryItem.name"
				:subtitle="`${libraryItem.children.length} items`"
				:action="() => useQueryPathStore().goTo(libraryItem.relativePath)"
			>
				<template #poster v-if="libraryItem.children.length">
					<CollectionPoster :paths="libraryItem.children" />
				</template>
				<template #fallbackIcon v-else>🗂️</template>
			</MediaCard>
		</template>
	</MetadataLoader>
</template>

<style scoped lang="scss">
</style>
