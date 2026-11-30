<script setup lang="ts">
import { useAppConfigStore } from "@/stores/useAppConfigStore";

const { hasBgImage, isDarkTheme } = useAppConfigStore();
</script>

<template>
  <div
    v-if="!hasBgImage"
    class="ag-aurora-backdrop"
    :class="{ 'is-dark': isDarkTheme }"
    aria-hidden="true"
  >
    <div class="ag-aurora-blob ag-aurora-blob--1" />
    <div class="ag-aurora-blob ag-aurora-blob--2" />
    <div class="ag-aurora-blob ag-aurora-blob--3" />
    <div class="ag-aurora-blob ag-aurora-blob--4" />
    <div class="ag-aurora-sheen" />
  </div>
</template>

<style lang="scss" scoped>
.ag-aurora-backdrop {
  position: fixed;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  overflow: hidden;
  isolation: isolate;
}

.ag-aurora-blob {
  position: absolute;
  border-radius: 44% 56% 52% 48% / 48% 42% 58% 52%;
  filter: blur(88px);
  will-change: transform;
  transform: translate3d(0, 0, 0);
}

// Light Mode — Ethereal Gallery Aurora
.ag-aurora-blob--1 {
  top: -16%;
  left: -8%;
  width: 58vw;
  height: 44vh;
  background: radial-gradient(
    ellipse at center,
    rgba(66, 133, 244, 0.24) 0%,
    rgba(96, 165, 250, 0.14) 45%,
    transparent 74%
  );
  animation: agAuroraDriftA 24s ease-in-out infinite alternate;
}

.ag-aurora-blob--2 {
  top: -10%;
  right: -10%;
  width: 54vw;
  height: 48vh;
  background: radial-gradient(
    ellipse at center,
    rgba(139, 92, 246, 0.2) 0%,
    rgba(192, 132, 252, 0.12) 45%,
    transparent 74%
  );
  animation: agAuroraDriftB 28s ease-in-out infinite alternate;
}

.ag-aurora-blob--3 {
  top: 26%;
  right: 8%;
  width: 44vw;
  height: 42vh;
  background: radial-gradient(
    ellipse at center,
    rgba(16, 185, 129, 0.17) 0%,
    rgba(52, 211, 153, 0.09) 48%,
    transparent 74%
  );
  animation: agAuroraDriftC 30s ease-in-out infinite alternate;
}

.ag-aurora-blob--4 {
  bottom: -16%;
  left: 12%;
  width: 50vw;
  height: 38vh;
  background: radial-gradient(
    ellipse at center,
    rgba(56, 189, 248, 0.16) 0%,
    rgba(251, 191, 36, 0.1) 48%,
    transparent 75%
  );
  animation: agAuroraDriftD 26s ease-in-out infinite alternate;
}

.ag-aurora-sheen {
  position: absolute;
  inset: 0;
  background: radial-gradient(
    120% 70% at 50% 0%,
    rgba(255, 255, 255, 0) 0%,
    rgba(255, 255, 255, 0.34) 72%,
    rgba(255, 255, 255, 0.62) 100%
  );
}

// Dark Mode — Deep Space Northern Lights
.ag-aurora-backdrop.is-dark {
  .ag-aurora-blob {
    filter: blur(104px);
    mix-blend-mode: screen;
  }

  .ag-aurora-blob--1 {
    background: radial-gradient(
      ellipse at center,
      rgba(59, 130, 246, 0.28) 0%,
      rgba(37, 99, 235, 0.14) 48%,
      transparent 75%
    );
  }

  .ag-aurora-blob--2 {
    background: radial-gradient(
      ellipse at center,
      rgba(168, 85, 247, 0.24) 0%,
      rgba(124, 58, 237, 0.12) 48%,
      transparent 75%
    );
  }

  .ag-aurora-blob--3 {
    background: radial-gradient(
      ellipse at center,
      rgba(16, 185, 129, 0.22) 0%,
      rgba(20, 184, 166, 0.1) 48%,
      transparent 75%
    );
  }

  .ag-aurora-blob--4 {
    background: radial-gradient(
      ellipse at center,
      rgba(14, 165, 233, 0.18) 0%,
      rgba(99, 102, 241, 0.1) 48%,
      transparent 75%
    );
  }

  .ag-aurora-sheen {
    background: radial-gradient(
      120% 75% at 50% 0%,
      rgba(11, 12, 16, 0) 0%,
      rgba(11, 12, 16, 0.36) 72%,
      rgba(11, 12, 16, 0.68) 100%
    );
  }
}

@keyframes agAuroraDriftA {
  0% {
    transform: translate3d(0, 0, 0) rotate(0deg) scale(1);
  }
  50% {
    transform: translate3d(6vw, 4vh, 0) rotate(6deg) scale(1.08);
  }
  100% {
    transform: translate3d(11vw, -2vh, 0) rotate(-4deg) scale(0.96);
  }
}

@keyframes agAuroraDriftB {
  0% {
    transform: translate3d(0, 0, 0) rotate(0deg) scale(1);
  }
  50% {
    transform: translate3d(-7vw, 5vh, 0) rotate(-8deg) scale(1.06);
  }
  100% {
    transform: translate3d(-3vw, 10vh, 0) rotate(5deg) scale(0.95);
  }
}

@keyframes agAuroraDriftC {
  0% {
    transform: translate3d(0, 0, 0) rotate(0deg) scale(1);
  }
  50% {
    transform: translate3d(-8vw, -5vh, 0) rotate(7deg) scale(1.1);
  }
  100% {
    transform: translate3d(4vw, 6vh, 0) rotate(-6deg) scale(0.94);
  }
}

@keyframes agAuroraDriftD {
  0% {
    transform: translate3d(0, 0, 0) rotate(0deg) scale(1);
  }
  50% {
    transform: translate3d(8vw, -6vh, 0) rotate(-5deg) scale(1.07);
  }
  100% {
    transform: translate3d(-4vw, -3vh, 0) rotate(6deg) scale(0.97);
  }
}

@media (prefers-reduced-motion: reduce) {
  .ag-aurora-blob {
    animation: none !important;
  }
}
</style>
