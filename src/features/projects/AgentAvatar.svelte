<script lang="ts">
  import { UserRound } from "@lucide/svelte";
  import { agentIcons, isHuman } from "./agents";

  interface Props { name: string; size?: number; class?: string }
  let { name, size = 24, class: className = "" }: Props = $props();

  const sources = $derived(agentIcons(name));
  let attempt = $state(0);
  $effect(() => { void name; attempt = 0; });
  const src = $derived(sources[attempt] ?? "");
  const initials = $derived(name.replace(/[^A-Za-z0-9 ]+/g, " ").trim().split(/\s+/).map((part) => part[0] ?? "").join("").slice(0, 2).toUpperCase() || "?");
</script>

<span
  class={["inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-line bg-surface-hover text-fg-muted", className]}
  style="width:{size}px;height:{size}px;font-size:{Math.round(size * 0.4)}px"
  title={name}
>
  {#if isHuman(name)}
    <UserRound size={Math.round(size * 0.6)} />
  {:else if src}
    <img {src} alt="" width={Math.round(size * 0.7)} height={Math.round(size * 0.7)} referrerpolicy="no-referrer" onerror={() => (attempt += 1)} />
  {:else}
    <span class="font-semibold">{initials}</span>
  {/if}
</span>
