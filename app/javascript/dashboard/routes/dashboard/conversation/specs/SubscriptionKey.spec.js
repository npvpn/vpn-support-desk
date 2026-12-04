import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import ConversationApi from 'dashboard/api/inbox/conversation';
import { copyTextToClipboard } from 'shared/helpers/clipboard';
import SubscriptionKey from '../SubscriptionKey.vue';

vi.mock('vue-i18n', () => ({ useI18n: () => ({ t: key => key }) }));
vi.mock('dashboard/composables', () => ({ useAlert: vi.fn() }));
vi.mock('dashboard/api/inbox/conversation', () => ({
  default: { getSubscriptionKey: vi.fn() },
}));
vi.mock('shared/helpers/clipboard', () => ({ copyTextToClipboard: vi.fn() }));

enableAutoUnmount(afterEach);

const mountKey = () =>
  mount(SubscriptionKey, {
    props: { conversationId: 7 },
    global: { stubs: { Icon: true } },
  });

describe('SubscriptionKey', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('shows loading while the sidebar waits for the key', async () => {
    let finish;
    ConversationApi.getSubscriptionKey.mockReturnValue(
      new Promise(resolve => {
        finish = resolve;
      })
    );
    const wrapper = mountKey();

    expect(wrapper.get('[role="status"]').text()).toBe(
      'CONVERSATION.SUBSCRIPTION_KEY.LOADING'
    );

    finish({ data: { key: 'https://vpn.example/sub/example-token' } });
    await flushPromises();
    expect(wrapper.find('[role="status"]').exists()).toBe(false);
    expect(wrapper.get('a').text()).toBe(
      'https://vpn.example/sub/example-token'
    );
  });

  it('displays and copies the full URL and opens it in a new tab', async () => {
    const key = 'https://vpn.example/sub/example-token?mode=client';
    ConversationApi.getSubscriptionKey.mockResolvedValue({ data: { key } });
    const wrapper = mountKey();
    await flushPromises();

    expect(wrapper.text()).toContain(key);
    const open = wrapper.get(
      '[aria-label="CONVERSATION.SUBSCRIPTION_KEY.OPEN"]'
    );
    expect(open.attributes('href')).toBe(key);
    expect(open.attributes('target')).toBe('_blank');
    await wrapper
      .get('[aria-label="CONVERSATION.SUBSCRIPTION_KEY.COPY"]')
      .trigger('click');
    expect(copyTextToClipboard).toHaveBeenCalledWith(key);
  });

  it.each([null, 'data:text/html,example'])(
    'does not show actions for an absent or invalid key (%s)',
    async key => {
      ConversationApi.getSubscriptionKey.mockResolvedValue({ data: { key } });
      const wrapper = mountKey();
      await flushPromises();

      expect(wrapper.find('a').exists()).toBe(false);
      expect(wrapper.find('button').exists()).toBe(false);
    }
  );
});
