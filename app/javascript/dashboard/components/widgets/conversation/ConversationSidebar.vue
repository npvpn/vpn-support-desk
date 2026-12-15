<script setup>
import { computed, ref } from 'vue';
import ContactPanel from 'dashboard/routes/dashboard/conversation/ContactPanel.vue';
import { useMapGetter } from 'dashboard/composables/store';
import { useUISettings } from 'dashboard/composables/useUISettings';
import { LOCAL_STORAGE_KEYS } from 'dashboard/constants/localStorage';
import { LocalStorage } from 'shared/helpers/localStorage';
import {
  useEventListener,
  useResizeObserver,
  useWindowSize,
} from '@vueuse/core';
import { vOnClickOutside } from '@vueuse/components';
import wootConstants from 'dashboard/constants/globals';

defineProps({
  currentChat: {
    required: true,
    type: Object,
  },
});

const { uiSettings, updateUISettings } = useUISettings();
const { width: windowWidth } = useWindowSize();
const isRTL = useMapGetter('accounts/isRTL');

const MIN_WIDTH = 320;
const DEFAULT_WIDTH = 380;
const MAX_WIDTH = 560;
const MIN_CONVERSATION_WIDTH = 360;
const WIDTH_STEP = 10;

const panel = ref(null);
const storedWidth = ref(
  LocalStorage.get(LOCAL_STORAGE_KEYS.CONVERSATION_SIDEBAR_WIDTH)
);
const availableWidth = ref(Infinity);
const drag = ref(null);
const dragWidth = ref(null);

const measureAvailableWidth = () => {
  const element = panel.value;
  const messages = element?.previousElementSibling;
  if (!messages || !element.parentElement || !element.offsetWidth) return;

  const container = element.parentElement.getBoundingClientRect();
  const conversation = messages.getBoundingClientRect();
  availableWidth.value = isRTL.value
    ? conversation.right - container.left
    : container.right - conversation.left;
};

useResizeObserver(() => panel.value?.parentElement, measureAvailableWidth);
useResizeObserver(
  () => panel.value?.previousElementSibling,
  measureAvailableWidth
);

const maxWidth = computed(() =>
  Math.max(
    MIN_WIDTH,
    Math.min(
      MAX_WIDTH,
      Math.floor(availableWidth.value - MIN_CONVERSATION_WIDTH)
    )
  )
);
const clampWidth = width =>
  Math.max(MIN_WIDTH, Math.min(maxWidth.value, width));
const sidebarWidth = computed(() =>
  clampWidth(
    dragWidth.value ??
      (Number.isFinite(storedWidth.value) && storedWidth.value > 0
        ? storedWidth.value
        : DEFAULT_WIDTH)
  )
);

const saveWidth = width => {
  storedWidth.value = width;
  try {
    LocalStorage.set(LOCAL_STORAGE_KEYS.CONVERSATION_SIDEBAR_WIDTH, width);
  } catch {
    // Keep the selected width for the current view when browser storage is unavailable.
  }
};

const startResize = event => {
  if (!event.isPrimary || event.button !== 0 || drag.value) return;
  drag.value = {
    pointerId: event.pointerId,
    x: event.clientX,
    width: sidebarWidth.value,
  };
  event.currentTarget.setPointerCapture(event.pointerId);
  event.preventDefault();
};

const resize = event => {
  if (drag.value?.pointerId !== event.pointerId) return;
  const delta = event.clientX - drag.value.x;
  dragWidth.value = clampWidth(
    drag.value.width + (isRTL.value ? delta : -delta)
  );
};

const finishResize = event => {
  if (drag.value?.pointerId !== event.pointerId) return;
  if (event.type === 'pointerup') {
    resize(event);
    if (sidebarWidth.value !== drag.value.width) saveWidth(sidebarWidth.value);
  }
  drag.value = null;
  dragWidth.value = null;
};

useEventListener(window, 'pointermove', resize);
useEventListener(window, ['pointerup', 'pointercancel'], finishResize);

const resizeWithKeyboard = event => {
  const increase = isRTL.value ? 'ArrowRight' : 'ArrowLeft';
  const decrease = isRTL.value ? 'ArrowLeft' : 'ArrowRight';
  const widths = {
    [increase]: sidebarWidth.value + WIDTH_STEP,
    [decrease]: sidebarWidth.value - WIDTH_STEP,
    Home: MIN_WIDTH,
    End: maxWidth.value,
  };
  if (!Object.hasOwn(widths, event.key)) return;
  event.preventDefault();
  saveWidth(clampWidth(widths[event.key]));
};

const resetWidth = () => {
  saveWidth(DEFAULT_WIDTH);
};

const activeTab = computed(() => {
  const { is_contact_sidebar_open: isContactSidebarOpen } = uiSettings.value;

  if (isContactSidebarOpen) {
    return 0;
  }
  return null;
});

const isSmallScreen = computed(
  () => windowWidth.value < wootConstants.SMALL_SCREEN_BREAKPOINT
);

const closeContactPanel = () => {
  if (isSmallScreen.value && uiSettings.value?.is_contact_sidebar_open) {
    updateUISettings({
      is_contact_sidebar_open: false,
      is_copilot_panel_open: false,
    });
  }
};
</script>

<template>
  <div
    ref="panel"
    v-on-click-outside="[
      () => closeContactPanel(),
      {
        ignore: [
          'dialog.ProseMirror-prompt-backdrop',
          '[data-popover-content]',
          '[data-popover-backdrop]',
        ],
      },
    ]"
    class="bg-n-surface-2 h-full overflow-hidden flex flex-col fixed top-0 z-40 w-full max-w-sm transition-transform duration-300 ease-in-out ltr:right-0 rtl:left-0 md:relative md:right-auto md:left-auto md:z-auto md:max-w-none md:shrink-0 ltr:border-l rtl:border-r border-n-weak shadow-lg md:shadow-none"
    :style="isSmallScreen ? undefined : { width: `${sidebarWidth}px` }"
    :class="[
      {
        'md:flex': activeTab === 0,
        'md:hidden': activeTab !== 0,
      },
    ]"
  >
    <div
      v-if="!isSmallScreen && activeTab === 0"
      role="separator"
      tabindex="0"
      aria-orientation="vertical"
      :aria-label="$t('CONVERSATION.SIDEBAR.RESIZE')"
      :aria-valuemin="MIN_WIDTH"
      :aria-valuemax="maxWidth"
      :aria-valuenow="sidebarWidth"
      class="group absolute inset-y-0 start-0 z-10 w-1 cursor-col-resize touch-none select-none focus-visible:outline-none"
      @pointerdown="startResize"
      @lostpointercapture="finishResize"
      @keydown="resizeWithKeyboard"
      @dblclick.prevent="resetWidth"
    >
      <div
        class="pointer-events-none absolute inset-y-0 start-0 w-px bg-transparent transition-colors group-hover:bg-n-brand group-focus-visible:bg-n-brand"
        :class="{ 'bg-n-brand': drag }"
      />
    </div>
    <div
      class="flex min-h-0 flex-1 overflow-x-hidden overflow-y-auto [scrollbar-width:thin]"
      :class="{ 'pointer-events-none': drag }"
    >
      <ContactPanel
        v-show="activeTab === 0"
        :conversation-id="currentChat.id"
        :inbox-id="currentChat.inbox_id"
      />
    </div>
  </div>
</template>
