import {
  enableAutoUnmount,
  flushPromises,
  shallowMount,
} from '@vue/test-utils';
import { createStore } from 'vuex';
import { useAlert } from 'dashboard/composables';
import ResolveAction from '../../../buttons/ResolveAction.vue';

vi.mock('vue-i18n', () => ({
  useI18n: () => ({ t: key => key }),
}));

vi.mock('dashboard/composables', () => ({ useAlert: vi.fn() }));
vi.mock('dashboard/composables/useKeyboardEvents', () => ({
  useKeyboardEvents: vi.fn(),
}));
vi.mock('dashboard/composables/useConversationRequiredAttributes', () => ({
  useConversationRequiredAttributes: () => ({
    checkMissingAttributes: () => ({ hasMissing: false }),
  }),
}));

enableAutoUnmount(afterEach);

const mountAction = (
  status,
  toggleStatus = vi.fn().mockResolvedValue(true)
) => {
  const store = createStore({
    getters: { getSelectedChat: () => ({ id: 1, status }) },
    actions: { toggleStatus },
  });
  const wrapper = shallowMount(ResolveAction, {
    global: {
      plugins: [store],
      directives: { onClickaway: {} },
      renderStubDefaultSlot: true,
    },
  });

  const button = label =>
    wrapper
      .findAllComponents({ name: 'Button' })
      .find(item => item.props('label') === `CONVERSATION.HEADER.${label}`);

  return { button, toggleStatus };
};

describe('ResolveAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('moves the conversation to pending when the operator waits for a reply', async () => {
    const { button, toggleStatus } = mountAction('open');

    expect(button('RESOLVE_ACTION')).toBeDefined();
    await button('WAIT_FOR_REPLY').trigger('click');
    await flushPromises();

    expect(toggleStatus).toHaveBeenCalledWith(expect.anything(), {
      conversationId: 1,
      snoozedUntil: null,
      status: 'pending',
    });
    expect(useAlert).toHaveBeenCalledWith('CONVERSATION.CHANGE_STATUS');
  });

  it.each([
    ['open', 'WAIT_FOR_REPLY', 'RESOLVE_ACTION'],
    ['open', 'RESOLVE_ACTION', 'WAIT_FOR_REPLY'],
    ['snoozed', 'OPEN_ACTION', 'RESOLVE_ACTION'],
    ['snoozed', 'RESOLVE_ACTION', 'OPEN_ACTION'],
    ['pending', 'OPEN_ACTION', 'RESOLVE_ACTION'],
    ['pending', 'RESOLVE_ACTION', 'OPEN_ACTION'],
  ])(
    'shows the spinner on the clicked button from %s (%s)',
    async (status, action, otherAction) => {
      let finishUpdate;
      const request = new Promise(resolve => {
        finishUpdate = resolve;
      });
      const { button } = mountAction(status, vi.fn().mockReturnValue(request));

      await button(action).trigger('click');
      expect(button(action).props('isLoading')).toBe(true);
      expect(button(otherAction).props('isLoading')).toBe(false);
      expect(button(otherAction).vm.$attrs.disabled).toBe(true);

      finishUpdate(true);
      await flushPromises();
      expect(button(action).props('isLoading')).toBe(false);
      expect(button(otherAction).vm.$attrs.disabled).toBe(false);
    }
  );

  it.each(['pending', 'snoozed'])(
    'lets the operator finish a %s conversation directly',
    async status => {
      const { button, toggleStatus } = mountAction(status);

      expect(button('OPEN_ACTION')).toBeDefined();
      await button('RESOLVE_ACTION').trigger('click');

      expect(toggleStatus).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ conversationId: 1, status: 'resolved' })
      );
    }
  );

  it('reports a failed status change and allows retrying', async () => {
    const { button, toggleStatus } = mountAction(
      'open',
      vi.fn().mockResolvedValue(false)
    );

    await button('WAIT_FOR_REPLY').trigger('click');
    await flushPromises();
    expect(useAlert).toHaveBeenCalledWith('CONVERSATION.CHANGE_STATUS_FAILED');

    await button('WAIT_FOR_REPLY').trigger('click');
    expect(toggleStatus).toHaveBeenCalledTimes(2);
  });
});
