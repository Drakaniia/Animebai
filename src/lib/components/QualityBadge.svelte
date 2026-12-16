<script lang="ts">
  import type { MediaItem, QualityStatus } from "#lib/types";

  let { item, class: className = "" }: { item: MediaItem; class?: string } = $props();

  // Anime has no theatrical CAM window: anything already aired is HD.
  const quality = $derived<QualityStatus>(
    item.quality !== undefined
      ? item.quality
      : item.releaseDate && item.releaseDate <= new Date().toISOString().slice(0, 10)
        ? "hd"
        : null,
  );
</script>

{#if quality === "hd"}
  <span class="of-quality-badge of-quality-badge--hd {className}">HD</span>
{:else if quality === "cam"}
  <span class="of-quality-badge of-quality-badge--cam {className}" title="Theatrical / CAM release">CAM</span>
{/if}
