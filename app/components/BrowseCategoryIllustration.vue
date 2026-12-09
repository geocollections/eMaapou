<script setup lang="ts">
defineProps<{ category: "collections" | "research" | "places" }>();
</script>

<template>
  <svg
    viewBox="0 0 96 76"
    aria-hidden="true"
    focusable="false"
    stroke-linejoin="round"
    stroke-linecap="round"
  >
    <ellipse
      cx="48"
      cy="63"
      rx="39"
      ry="5"
      class="fill-locality-hillside/70"
    />
    <g v-if="category === 'collections'">
      <path d="m8 43 23-19 56 9-21 23Z" class="fill-locality-limestone stroke-locality-bark" />
      <path d="m8 43 58 11 21-21-1 13-21 21L9 55Z" class="fill-locality-pebble-light stroke-locality-bark" />
      <path d="m65 66 1-12m-23-4 18-21" class="fill-none stroke-locality-strata" />
      <path d="m24 49 15 3-1 5-15-3Z" class="fill-locality-reflection" />
      <path d="M37 45c-10 2-17-4-16-12s8-13 16-11 13 10 10 17l-5 5Z" class="fill-locality-limestone-shadow stroke-locality-bark" />
      <path d="M40 43c7-8 2-17-6-16s-11 10-5 13c5 3 10-3 6-6l-3 1m-9-5 4 2m-5 4 4 1m11-14-1 3" class="fill-none stroke-locality-bark" />
      <path d="m53 43 6-10 11-2 5 6-8 9Z" class="fill-locality-foliage" />
      <path d="m53 43 11-6 6-6-3 15Z" class="fill-locality-needles" />
    </g>
    <g v-else-if="category === 'research'">
      <g
        v-for="(x, vial) in [24, 43, 62]"
        :key="x"
        :transform="`translate(${x} ${vial === 1 ? -5 : 0})`"
      >
        <path d="M0 19h12v34a6 6 0 0 1-12 0Z" class="fill-locality-reflection stroke-locality-ripple" />
        <path d="m2 38 8-3v18a4 4 0 0 1-8 0Z" :class="['fill-locality-strata', 'fill-locality-pebble-light', 'fill-locality-rock-shadow'][vial]" />
        <rect
          x="-1"
          y="13"
          width="14"
          height="7"
          rx="2"
          class="fill-locality-pine"
        />
        <path d="M2 28h8v6H2Z" class="fill-locality-hillside" />
        <path d="M3 23v4m0 14v6" class="stroke-locality-reflection" />
      </g>
      <path d="m15 50 65 1 4 5-60 2-9-3Zm3 9 63 1v5H18Z" class="fill-locality-pebble-light stroke-locality-bark" />
    </g>
    <g v-else>
      <circle
        cx="71"
        cy="20"
        r="10"
        class="fill-locality-sun"
      />
      <path d="M4 51q18-20 35-12t29-6q10-6 23 5l-4 15Z" class="fill-locality-hillside" />
      <path d="M7 56q16-10 34-7t48-5q-5 12-24 15T17 65Z" class="fill-locality-water" />
      <path d="m11 53 15-13 11-16 17-3 11 6 2 15-12 10-26 7Z" class="fill-locality-limestone" />
      <path d="m53 24 11 3 3 15-12 10-9 2 9-13-3-7Z" class="fill-locality-limestone-shadow" />
      <path d="m18 48 18-25 17-4 12 7-14-2-12 4Z" class="fill-locality-grass" />
      <path d="m23 47 15-10 12-4 14 1m-42 19 17-10 13-3 13-3m-24 7-2 4" class="fill-none stroke-locality-strata" />
      <path d="m55 58 13-2m4-4 8-2" class="fill-none stroke-locality-ripple" />
    </g>
  </svg>
</template>
