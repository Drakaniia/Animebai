<script lang="ts">
  import type { ActiveSkipKind } from "#lib/aniskip";

  let {
    skipKind = null,
    isEmbed = false,
    countdown = null,
    showNextButton = false,
    onSkip,
    onNextNow,
    onCancelAutoNext,
  }: {
    skipKind?: ActiveSkipKind | null;
    isEmbed?: boolean;
    countdown?: number | null;
    showNextButton?: boolean;
    onSkip?: () => void;
    onNextNow?: () => void;
    onCancelAutoNext?: () => void;
  } = $props();
</script>

{#if countdown !== null}
  <div class="skip-overlay" role="status" aria-live="polite">
    <span class="countdown-label">Next episode in {countdown}s</span>
    <button type="button" class="skip-btn" onclick={onCancelAutoNext}>Cancel</button>
    <button type="button" class="skip-btn primary" onclick={onNextNow}>Next Now ›</button>
  </div>
{:else if showNextButton}
  <div class="skip-overlay">
    <button type="button" class="skip-btn primary" onclick={onNextNow}>Next Episode ›</button>
  </div>
{:else if skipKind === "op" && !isEmbed}
  <div class="skip-overlay">
    <button type="button" class="skip-btn primary" onclick={onSkip}>Skip Intro ›</button>
  </div>
{:else if skipKind === "ed"}
  <div class="skip-overlay">
    {#if isEmbed}
      {#if onNextNow}
        <button type="button" class="skip-btn primary" onclick={onNextNow}>Next Episode ›</button>
      {/if}
    {:else}
      <button type="button" class="skip-btn primary" onclick={onSkip}>Skip Outro ›</button>
    {/if}
  </div>
{/if}

<style>
  .skip-overlay {
    position: absolute;
    right: 3%;
    bottom: 14%;
    z-index: 3;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex-wrap: wrap;
    justify-content: flex-end;
  }

  .countdown-label {
    padding: 0.45rem 0.75rem;
    border-radius: var(--radius-sm);
    background: rgba(10, 12, 18, 0.85);
    border: 1px solid rgba(255, 255, 255, 0.22);
    color: #fff;
    font-size: 0.86rem;
    font-weight: 600;
    backdrop-filter: blur(8px);
  }

  .skip-btn {
    min-height: 36px;
    padding: 0.45rem 0.9rem;
    border-radius: var(--radius-sm);
    border: 1px solid rgba(255, 255, 255, 0.3);
    background: rgba(10, 12, 18, 0.84);
    color: #fff;
    font: inherit;
    font-size: 0.86rem;
    font-weight: 600;
    cursor: pointer;
    backdrop-filter: blur(8px);
    transition: background-color 140ms ease, transform 120ms ease;
  }

  .skip-btn:hover {
    background: rgba(255, 255, 255, 0.2);
  }

  .skip-btn.primary {
    background: rgba(255, 255, 255, 0.94);
    color: #0b0f1a;
    border-color: transparent;
  }

  .skip-btn.primary:hover {
    background: #fff;
  }

  .skip-btn:active {
    transform: scale(0.97);
  }

  @media (max-width: 640px) {
    .skip-overlay {
      right: 3%;
      bottom: 18%;
    }
    .skip-btn {
      min-height: 40px;
      font-size: 0.82rem;
    }
  }
</style>
