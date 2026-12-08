<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import { mountThinkingOrb } from "../../thinking-orb-engine";
import "../../thinking-orb.css";

const props = withDefaults(
  defineProps<{
    size?: number;
    dotColor?: string;
  }>(),
  {
    size: 120,
  },
);

const canvasRef = ref<HTMLCanvasElement | null>(null);
let cleanup: (() => void) | null = null;

function mount() {
  cleanup?.();
  cleanup = null;
  if (!canvasRef.value) return;
  cleanup = mountThinkingOrb(canvasRef.value, {
    size: props.size,
    dotColor: props.dotColor,
  });
}

onMounted(mount);
watch(() => [props.size, props.dotColor], mount);
onBeforeUnmount(() => cleanup?.());
</script>

<template>
  <div class="thinking-orb" role="img" aria-label="Animated 3D dotted sphere">
    <canvas ref="canvasRef" class="thinking-orb-canvas" />
  </div>
</template>
