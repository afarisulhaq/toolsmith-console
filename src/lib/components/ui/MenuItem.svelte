<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLButtonAttributes } from 'svelte/elements';

  interface Props extends HTMLButtonAttributes {
    tone?: 'default' | 'danger';
    /** Keyboard hint shown faintly on the right, e.g. "R" or "Backspace". */
    shortcut?: string;
    children?: Snippet;
  }

  let { tone = 'default', shortcut, class: className, children, ...rest }: Props = $props();
</script>

<button
  type="button"
  role="menuitem"
  class={[
    'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-base transition-colors focus-visible:outline-none focus-visible:ring-0 disabled:pointer-events-none disabled:opacity-50 [&>svg]:shrink-0',
    tone === 'danger' ? 'text-danger hover:bg-danger/10 focus-visible:bg-danger/10' : 'text-fg hover:bg-surface-hover focus-visible:bg-surface-hover',
    className,
  ]}
  {...rest}
>
  {@render children?.()}
  {#if shortcut}<span class="ml-auto pl-4 text-sm text-fg-faint">{shortcut}</span>{/if}
</button>
