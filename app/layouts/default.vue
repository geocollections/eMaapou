<template>
  <div class="flex min-h-dvh flex-col">
    <AppBar />

    <main class="portal-content-width flex-1 py-16">
      <slot />
    </main>

    <AppFooter />
  </div>
</template>
