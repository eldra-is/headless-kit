<script setup lang="ts">
import { useEldraScope } from '../../composables/useEldraScope';
import { createPanelHeightAnimator, type PanelHeightAnimator } from '../../utils/heightTransition';

const eldra = useEldraScope();

const animators = new WeakMap<Element, PanelHeightAnimator>();

function animatorFor(el: Element): PanelHeightAnimator {
  const animator = animators.get(el) ?? createPanelHeightAnimator(el as HTMLElement);
  animators.set(el, animator);
  return animator;
}

function onEnter(el: Element, done: () => void): void {
  void animatorFor(el).open().then(done);
}

function onLeave(el: Element, done: () => void): void {
  void animatorFor(el).close().then(done);
}
</script>

<template>
  <div
    :data-eldra-slot="eldra.slotHost('default')"
    data-eldra-ui
    :data-eldra-scope="eldra.scope"
    data-part="root"
    class="eldra:contents"
  >
    <Transition :css="false" @enter="onEnter" @leave="onLeave">
      <slot />
    </Transition>
  </div>
</template>
