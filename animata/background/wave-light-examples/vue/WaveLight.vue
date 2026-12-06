<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import { mountWaveLight, type WavePalette } from "../../wave-light-engine";

const props = withDefaults(
  defineProps<{
    palette?: WavePalette;
    ringMode?: boolean;
    interactive?: boolean;
    keyboardShortcuts?: boolean;
  }>(),
  {
    palette: "colorful",
    ringMode: false,
    interactive: true,
    keyboardShortcuts: false,
  },
);

const canvasRef = ref<HTMLCanvasElement | null>(null);
let cleanup: (() => void) | undefined;

function mount() {
  cleanup?.();
  if (!canvasRef.value) return;
  cleanup = mountWaveLight(canvasRef.value, {
    palette: props.palette,
    ringMode: props.ringMode,
    interactive: props.interactive,
    keyboardShortcuts: props.keyboardShortcuts,
  });
}

onMounted(mount);
watch(() => [props.palette, props.ringMode, props.interactive, props.keyboardShortcuts], mount);
onBeforeUnmount(() => cleanup?.());
</script>

<template>
  <div class="wave-light" role="img" aria-label="Luminous OKLab wave light and edge rim glow animation">
    <canvas ref="canvasRef" class="wave-light-canvas" />
  </div>
</template>

<style scoped>
.wave-light {
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 240px;
  overflow: hidden;
  background: #0d0d0f;
}

.wave-light-canvas {
  display: block;
  width: 100%;
  height: 100%;
  cursor: pointer;
}
</style>
