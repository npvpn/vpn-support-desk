import { enableAutoUnmount, mount } from '@vue/test-utils';
import { nextTick, ref } from 'vue';
import { LOCAL_STORAGE_KEYS } from 'dashboard/constants/localStorage';
import { LocalStorage } from 'shared/helpers/localStorage';
import ConversationSidebar from '../ConversationSidebar.vue';

vi.mock('dashboard/routes/dashboard/conversation/ContactPanel.vue', () => ({
  default: { template: '<div />' },
}));

vi.mock('dashboard/composables/useUISettings', () => ({
  useUISettings: () => ({
    uiSettings: ref({ is_contact_sidebar_open: true }),
    updateUISettings: vi.fn(),
  }),
}));

vi.mock('dashboard/composables/store', () => ({
  useMapGetter: () => ref(false),
}));

const mountSidebar = id =>
  mount(ConversationSidebar, { props: { currentChat: { id } } });

const pressKey = async (separator, key) => {
  separator.element.dispatchEvent(
    new KeyboardEvent('keydown', { key, bubbles: true })
  );
  await nextTick();
};

const pointerEvent = (type, clientX) =>
  Object.assign(new MouseEvent(type, { clientX, bubbles: true }), {
    pointerId: 1,
    isPrimary: true,
  });

enableAutoUnmount(afterEach);

describe('ConversationSidebar width', () => {
  beforeEach(() => {
    LocalStorage.remove(LOCAL_STORAGE_KEYS.CONVERSATION_SIDEBAR_WIDTH);
  });

  it('stores the keyboard-selected width across conversations and mounts', async () => {
    const sidebar = mountSidebar(1);
    const separator = sidebar.get('[role="separator"]');

    expect(sidebar.element.style.width).toBe('380px');
    await pressKey(separator, 'End');
    expect(sidebar.element.style.width).toBe('560px');
    await pressKey(separator, 'ArrowLeft');
    expect(sidebar.element.style.width).toBe('560px');
    await pressKey(separator, 'ArrowRight');
    expect(sidebar.element.style.width).toBe('550px');
    await sidebar.setProps({ currentChat: { id: 2 } });
    expect(sidebar.element.style.width).toBe('550px');
    expect(mountSidebar(2).element.style.width).toBe('550px');
  });

  it('clamps the width at the minimum and restores the default on double click', async () => {
    const sidebar = mountSidebar(1);
    const separator = sidebar.get('[role="separator"]');

    await pressKey(separator, 'Home');
    await pressKey(separator, 'ArrowRight');
    expect(separator.attributes('aria-valuenow')).toBe('320');
    await separator.trigger('dblclick');
    expect(separator.attributes('aria-valuenow')).toBe('380');
  });

  it('finishes and saves a drag after the pointer leaves the handle', async () => {
    const sidebar = mountSidebar(1);
    const separator = sidebar.get('[role="separator"]');
    separator.element.setPointerCapture = vi.fn();

    separator.element.dispatchEvent(pointerEvent('pointerdown', 700));
    window.dispatchEvent(pointerEvent('pointermove', 640));
    await nextTick();
    expect(sidebar.element.style.width).toBe('440px');
    expect(
      LocalStorage.get(LOCAL_STORAGE_KEYS.CONVERSATION_SIDEBAR_WIDTH)
    ).toBeNull();

    window.dispatchEvent(pointerEvent('pointerup', 640));
    await nextTick();
    expect(
      LocalStorage.get(LOCAL_STORAGE_KEYS.CONVERSATION_SIDEBAR_WIDTH)
    ).toBe(440);
    expect(separator.get('div').classes()).not.toContain('bg-n-brand');
    expect(document.activeElement).not.toBe(separator.element);
  });
});
