<template>
  <svg
    viewBox="0 0 480 120"
    class="pointer-events-none absolute right-0 bottom-0 h-auto w-48 opacity-35 sm:w-[22rem] sm:opacity-50 lg:w-[33rem]"
    fill="none"
    stroke-linecap="round"
    aria-hidden="true"
    focusable="false"
  >
    <defs>
      <linearGradient
        id="detail-ledge-tint"
        x1="0%"
        x2="100%"
        y1="0%"
        y2="0%"
      >
        <stop class="[stop-color:var(--color-locality-limestone)]" stop-opacity="0" />
        <stop offset=".55" class="[stop-color:var(--color-locality-limestone)]" />
        <stop offset="1" class="[stop-color:var(--color-locality-pebble-light)]" />
      </linearGradient>
      <linearGradient
        id="detail-strata-ink"
        gradientUnits="userSpaceOnUse"
        x1="39"
        x2="480"
      >
        <stop class="[stop-color:var(--color-locality-strata)]" stop-opacity="0" />
        <stop
          offset=".38"
          class="[stop-color:var(--color-locality-strata)]"
          stop-opacity=".85"
        />
        <stop offset="1" class="[stop-color:var(--color-locality-bark)]" />
      </linearGradient>
    </defs>
    <path d="M22 119q73-3 116-21t86-10l34-5 25-13 30-3 19-16 36-4 18-13 39-2 17-11 38-4v103Z" fill="url(#detail-ledge-tint)" />
    <path d="m254 86 31-13 31-3 19-16 35-5 18-12 39-3 17-10 36-5v-4l-38 4-17 11-40 3-18 13-36 4-19 16-30 3Z" class="fill-locality-grass/65" />
    <g stroke="url(#detail-strata-ink)" stroke-linejoin="round">
      <path d="M39 118c46-2 73-10 103-19s51-10 79-7c32 3 48-6 69-11s26-1 40-12 27-9 43-12 19-9 36-11 38 1 71-15" />
      <path d="M101 117c43-15 69-20 99-17s49-1 74-8 39-2 57-12 27-13 48-14 22-9 45-11 38-4 56-12" stroke-width=".8" />
      <path d="m329 70-2 5 2 3m55-23-3 5 1 4m54-18-3 4 1 3" stroke-width=".7" />
    </g>
    <path d="M155 120q44-9 82-6t79-12q33-15 73-16t91-21v55Z" class="fill-locality-water/55" />
    <g class="stroke-locality-ripple">
      <path d="M176 118q31-6 63-4t64-8m19-7q33-13 64-14t94-22" />
      <path d="M337 104q19-7 36-8m11-1 16-2m22-4 23-5" />
    </g>
  </svg>
</template>
