import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import ConversationApi from 'dashboard/api/inbox/conversation';
import { copyTextToClipboard } from 'shared/helpers/clipboard';
import SubscriptionKey from '../SubscriptionKey.vue';

vi.mock('vue-i18n', () => ({
  useI18n: () => ({ t: key => key, locale: { value: 'en-US' } }),
}));
vi.mock('dashboard/composables', () => ({ useAlert: vi.fn() }));
vi.mock('dashboard/api/inbox/conversation', () => ({
  default: { getSubscriptionKey: vi.fn() },
}));
vi.mock('shared/helpers/clipboard', () => ({ copyTextToClipboard: vi.fn() }));

enableAutoUnmount(afterEach);

const mountKey = (props = {}) =>
  mount(SubscriptionKey, {
    props: { conversationId: 7, ...props },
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

  it('reloads the link after the subscription changes', async () => {
    ConversationApi.getSubscriptionKey
      .mockResolvedValueOnce({ data: { key: 'https://vpn.example/sub/old' } })
      .mockResolvedValueOnce({ data: { key: 'https://vpn.example/sub/new' } });
    const wrapper = mountKey();
    await flushPromises();
    expect(wrapper.get('a').attributes('href')).toBe(
      'https://vpn.example/sub/old'
    );

    await wrapper.setProps({ refreshRevision: 1 });
    await flushPromises();

    expect(wrapper.get('a').attributes('href')).toBe(
      'https://vpn.example/sub/new'
    );
    expect(ConversationApi.getSubscriptionKey).toHaveBeenCalledTimes(2);
  });

  it('displays the subscription details and copies its ID without a link', async () => {
    ConversationApi.getSubscriptionKey.mockResolvedValue({
      data: { key: null },
    });
    const wrapper = mountKey({
      details: {
        tariff: '2 devices',
        sub_status: 'active',
        date_end: '2027-01-03T18:24:00+03:00',
        sub_id: 2472,
        sub_created_at: '2026-12-03T18:24:00+03:00',
      },
    });
    await flushPromises();

    expect(wrapper.get('summary').text()).toBe(
      'CONVERSATION.SUBSCRIPTION_KEY.TITLE'
    );
    expect(wrapper.findAll('dd')).toHaveLength(5);
    expect(wrapper.get('details').element.open).toBe(true);
    expect(wrapper.get('dl').text()).toContain('2 devices');
    expect(wrapper.get('dl').text()).toContain(
      'CONVERSATION.SUBSCRIPTION_KEY.STATUS_ACTIVE'
    );
    expect(wrapper.find('[role="status"]').exists()).toBe(false);
    await wrapper
      .get('[aria-label="CONVERSATION.SUBSCRIPTION_KEY.COPY_ID"]')
      .trigger('click');
    expect(copyTextToClipboard).toHaveBeenCalledWith('2472');
    await wrapper.get('summary').trigger('click');
    expect(wrapper.get('details').element.open).toBe(false);
    await wrapper.get('summary').trigger('click');
    expect(wrapper.get('details').element.open).toBe(true);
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
