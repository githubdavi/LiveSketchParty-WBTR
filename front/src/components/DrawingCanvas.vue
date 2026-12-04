<script setup lang="ts">
import { onMounted, ref, watch } from "vue";
import type { Stroke } from "../types";

const WIDTH = 800;
const HEIGHT = 600;
const SEND_DELAY = 50;
const WHITE = "#ffffff";
const COLORS = ["#000000", "#e53935", "#fb8c00", "#fdd835", "#43a047", "#1e88e5", "#8e24aa", "#6d4c41"];
const SIZES = [4, 10, 20];

const props = defineProps<{
  strokes: Stroke[];
  canDraw: boolean;
}>();

const emit = defineEmits<{
  stroke: [stroke: Stroke];
  clear: [];
}>();

const canvas = ref<HTMLCanvasElement | null>(null);
const color = ref("#000000");
const size = ref(4);

let isDrawing = false;
let currentPoints: number[][] = [];
let lastSendTime = 0;

function drawStroke(stroke: Stroke) {
  if (!canvas.value) {
    return;
  }
  const context = canvas.value.getContext("2d");
  if (!context) {
    return;
  }

  context.strokeStyle = stroke.color;
  context.lineWidth = stroke.size;
  context.lineCap = "round";
  context.lineJoin = "round";

  context.beginPath();
  context.moveTo(stroke.points[0][0], stroke.points[0][1]);
  for (const point of stroke.points) {
    context.lineTo(point[0], point[1]);
  }
  context.stroke();
}

function redraw() {
  if (!canvas.value) {
    return;
  }
  const context = canvas.value.getContext("2d");
  if (!context) {
    return;
  }

  context.fillStyle = WHITE;
  context.fillRect(0, 0, WIDTH, HEIGHT);

  for (const stroke of props.strokes) {
    drawStroke(stroke);
  }
}

function getPoint(event: PointerEvent): number[] {
  const element = event.target as HTMLCanvasElement;
  const rect = element.getBoundingClientRect();
  const x = Math.round(((event.clientX - rect.left) / rect.width) * WIDTH);
  const y = Math.round(((event.clientY - rect.top) / rect.height) * HEIGHT);
  return [x, y];
}

function sendPoints() {
  if (currentPoints.length < 2) {
    return;
  }

  emit("stroke", { points: currentPoints, color: color.value, size: size.value });

  const lastPoint = currentPoints[currentPoints.length - 1];
  currentPoints = [lastPoint];
  lastSendTime = Date.now();
}

function startDrawing(event: PointerEvent) {
  if (!props.canDraw) {
    return;
  }

  isDrawing = true;
  currentPoints = [getPoint(event)];
  lastSendTime = Date.now();
}

function moveDrawing(event: PointerEvent) {
  if (!isDrawing) {
    return;
  }

  const previousPoint = currentPoints[currentPoints.length - 1];
  const point = getPoint(event);
  currentPoints.push(point);

  drawStroke({ points: [previousPoint, point], color: color.value, size: size.value });

  if (Date.now() - lastSendTime >= SEND_DELAY) {
    sendPoints();
  }
}

function stopDrawing() {
  if (!isDrawing) {
    return;
  }

  isDrawing = false;
  sendPoints();
}

function toImage(): string {
  if (!canvas.value) {
    return "";
  }
  return canvas.value.toDataURL("image/png");
}

watch(() => props.strokes, redraw, { deep: true });
onMounted(redraw);

defineExpose({ toImage });
</script>

<template>
  <div class="drawing">
    <canvas
      ref="canvas"
      :width="WIDTH"
      :height="HEIGHT"
      :class="{ locked: !canDraw }"
      @pointerdown="startDrawing"
      @pointermove="moveDrawing"
      @pointerup="stopDrawing"
      @pointerleave="stopDrawing"
    ></canvas>

    <div v-if="canDraw" class="tools">
      <div class="group">
        <button
          v-for="item in COLORS"
          :key="item"
          class="color"
          :class="{ active: color === item }"
          :style="{ background: item }"
          :title="item"
          @click="color = item"
        ></button>
      </div>

      <div class="group">
        <button
          v-for="item in SIZES"
          :key="item"
          class="size"
          :class="{ active: size === item }"
          :title="item + ' px'"
          @click="size = item"
        >
          <span class="dot" :style="{ width: item + 'px', height: item + 'px' }"></span>
        </button>
      </div>

      <div class="group">
        <button class="tool" :class="{ active: color === WHITE }" @click="color = WHITE">🧽 Gomme</button>
        <button class="tool danger" @click="emit('clear')">🗑️ Tout effacer</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.drawing {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
}

canvas {
  width: 100%;
  border: 3px solid var(--border);
  border-radius: var(--radius);
  background: #ffffff;
  cursor: crosshair;
  touch-action: none;
}

canvas.locked {
  cursor: not-allowed;
}

.tools {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}

.group {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px;
  border-radius: 999px;
  background: var(--background);
}

button {
  border: 3px solid transparent;
  cursor: pointer;
  transition: transform 0.15s;
}

button:hover {
  transform: scale(1.1);
}

.color {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.15);
}

.color.active {
  border-color: var(--ink);
}

.size {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: #fff;
}

.size.active {
  border-color: var(--purple);
}

.dot {
  border-radius: 50%;
  background: var(--ink);
}

.tool {
  padding: 6px 14px;
  border-radius: 999px;
  font-weight: 700;
  color: var(--ink);
  background: #fff;
}

.tool:hover {
  transform: none;
  background: var(--border);
}

.tool.active {
  border-color: var(--purple);
}

.tool.danger {
  color: var(--pink);
}
</style>
