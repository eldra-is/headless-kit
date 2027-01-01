<script setup lang="ts">
/** What stands where a picture is not chosen yet: a drawing in the theme's own colours. */
defineProps<{ kind: 'ridges' | 'sky' | 'bed' | 'plate' }>();
</script>

<template>
  <span class="bg-surface block h-full w-full overflow-hidden" aria-hidden="true">
    <svg
      v-if="kind === 'sky'"
      viewBox="0 180 1200 620"
      preserveAspectRatio="none"
      class="h-full w-full"
      focusable="false"
    >
      <path
        class="fill-surface-strong"
        d="M0 560L150 470L260 510L430 330L500 372L560 300L700 430L800 380L960 250L1060 330L1200 260V800H0Z"
      />
      <path class="ridge" d="M0 660L220 590L420 640L640 560L860 620L1040 570L1200 610V800H0Z" />
    </svg>
    <svg
      v-else
      viewBox="0 0 1200 800"
      :preserveAspectRatio="kind === 'plate' ? 'xMidYMid slice' : 'xMidYMax slice'"
      class="h-full w-full"
      focusable="false"
    >
      <template v-if="kind === 'ridges'">
        <path
          class="fill-surface-strong"
          d="M0 560L150 470L260 510L430 330L500 372L560 300L700 430L800 380L960 250L1060 330L1200 260V800H0Z"
        />
        <path class="ridge" d="M0 660L220 590L420 640L640 560L860 620L1040 570L1200 610V800H0Z" />
      </template>
      <template v-else-if="kind === 'bed'">
        <path class="fill-surface-strong" d="M0 650H1200V800H0Z" />
        <path class="fill-background" d="M770 130h250v330h-250Z" />
        <path
          class="fill-surface-strong"
          d="M786 146h101v130h-101ZM903 146h101v130h-101ZM786 292h101v152h-101ZM903 292h101v152h-101Z"
        />
        <path class="ridge" d="M200 380h40v320h-40ZM200 560h560v110h-560ZM740 560h24v140h-24Z" />
        <path class="fill-background" d="M240 500h150q20 0 20 20v40h-170ZM240 560h520v24h-520Z" />
      </template>
      <template v-else>
        <circle class="fill-background" cx="600" cy="400" r="230" />
        <circle class="fill-surface-strong" cx="600" cy="400" r="160" />
        <circle class="fill-background" cx="600" cy="400" r="154" />
        <path class="ridge" d="M290 210h14v380h-14ZM896 210h14v380h-14Z" />
      </template>
    </svg>
  </span>
</template>

<style scoped>
.ridge {
  fill: color-mix(in srgb, var(--eldra-color-primary) 32%, var(--eldra-color-surface));
}
</style>
