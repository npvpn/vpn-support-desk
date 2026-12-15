<script setup>
import EmojiOrIcon from 'shared/components/EmojiOrIcon.vue';
import Icon from 'dashboard/components-next/icon/Icon.vue';

defineProps({
  title: {
    type: String,
    required: true,
  },
  compact: {
    type: Boolean,
    default: false,
  },
  chevron: {
    type: Boolean,
    default: false,
  },
  icon: {
    type: String,
    default: '',
  },
  headingIcon: {
    type: String,
    default: '',
  },
  emoji: {
    type: String,
    default: '',
  },
  isOpen: {
    type: Boolean,
    default: true,
  },
});

const emit = defineEmits(['toggle']);

const onToggle = () => {
  emit('toggle');
};
</script>

<template>
  <div
    class="text-sm"
    :class="{
      'rounded-lg border border-[#e0e2e7] bg-[#fafbfc] dark:border-[#36383f] dark:bg-[#1b1d21]':
        chevron,
    }"
  >
    <button
      type="button"
      :aria-expanded="isOpen"
      class="flex items-center select-none w-full rounded-lg m-0 justify-between drag-handle"
      :class="[
        chevron
          ? 'py-3 px-3 cursor-pointer'
          : 'bg-n-slate-2 cursor-grab py-2 px-4 outline outline-1 outline-n-weak',
        { 'rounded-bl-none rounded-br-none': isOpen },
      ]"
      @click.stop="onToggle"
    >
      <div
        class="flex min-w-0"
        :class="chevron ? 'items-center' : 'justify-between'"
      >
        <Icon
          v-if="chevron && headingIcon"
          :icon="headingIcon"
          class="me-2 size-4 shrink-0 text-n-slate-11"
          aria-hidden="true"
        />
        <EmojiOrIcon
          v-if="!chevron"
          class="inline-block w-5"
          :icon="icon"
          :emoji="emoji"
        />
        <h5
          class="text-n-slate-12 text-sm mb-0 py-0 pr-2 pl-0"
          :class="{ 'font-semibold': chevron }"
        >
          {{ title }}
        </h5>
      </div>
      <div class="flex flex-row">
        <slot name="button" />
        <Icon
          v-if="chevron"
          icon="i-lucide-chevron-down"
          class="size-4 shrink-0 text-n-slate-11"
          :class="{ 'rotate-180': isOpen }"
          aria-hidden="true"
        />
        <div v-else class="flex justify-end w-3 text-n-blue-11 cursor-pointer">
          <fluent-icon v-if="isOpen" size="24" icon="subtract" type="solid" />
          <fluent-icon v-else size="24" icon="add" type="solid" />
        </div>
      </div>
    </button>
    <div
      v-if="isOpen"
      class="rounded-br-lg rounded-bl-lg"
      :class="{
        'outline outline-1 outline-n-weak -mt-[-1px] border-t-0': !chevron,
        'p-0': compact,
        'px-3 pb-3': chevron && !compact,
        'px-2 py-4': !chevron && !compact,
      }"
    >
      <slot />
    </div>
  </div>
</template>
