import {
  config,
  enableAutoUnmount,
  flushPromises,
  mount,
} from '@vue/test-utils';
import { ref } from 'vue';
import { createI18n } from 'vue-i18n';
import chatListMessages from 'dashboard/i18n/locale/en/chatlist.json';
import contactMessages from 'dashboard/i18n/locale/en/contact.json';
import conversationMessages from 'dashboard/i18n/locale/en/conversation.json';
import { createMemoryHistory, createRouter } from 'vue-router';
import { useMapGetter, useStore } from 'dashboard/composables/store';
import ContactConversations from '../ContactConversations.vue';

vi.mock('dashboard/composables/store', () => ({
  useMapGetter: vi.fn(),
  useStore: vi.fn(),
}));

enableAutoUnmount(afterEach);
const i18n = createI18n({
  legacy: false,
  locale: 'en',
  messages: {
    en: { ...chatListMessages, ...contactMessages, ...conversationMessages },
  },
});
const [, ...otherPlugins] = config.global.plugins;
config.global.plugins = [i18n, ...otherPlugins];

const EmptyView = { template: '<div />' };

const buildWrapper = async records => {
  const dispatch = vi.fn();
  const inboxes = {
    7: { name: 'Telegram' },
    9: { name: 'Website' },
  };
  const getters = {
    'contactConversations/getUIFlags': ref({ isFetching: false }),
    'contactConversations/getContactConversation': ref(id => records[id] || []),
    'inboxes/getInbox': ref(id => inboxes[id]),
  };
  useMapGetter.mockImplementation(key => getters[key]);
  useStore.mockReturnValue({ dispatch });

  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        path: '/app/accounts/:accountId/inbox/:inboxId/conversations/:id',
        component: EmptyView,
      },
      {
        path: '/app/accounts/:accountId/conversations/:id',
        component: EmptyView,
      },
    ],
  });
  await router.push('/app/accounts/1/inbox/7/conversations/10');
  const wrapper = mount(ContactConversations, {
    props: { contactId: 3, conversationId: '10' },
    global: {
      plugins: [router],
      stubs: { Icon: true, MessagePreview: true },
    },
  });
  return { wrapper, dispatch, router };
};

describe('contact conversation history', () => {
  it('shows dates, source and status and links across inboxes outside the current filter', async () => {
    const { wrapper, dispatch, router } = await buildWrapper({
      3: [
        { id: 10, inbox_id: 7, status: 'open' },
        {
          id: 8,
          inbox_id: 7,
          status: 'resolved',
          created_at: 1700000000,
          messages: [],
        },
        {
          id: 6,
          inbox_id: 9,
          status: 'snoozed',
          created_at: 1690000000,
          messages: [],
        },
      ],
    });

    expect(dispatch).toHaveBeenCalledWith('contactConversations/get', 3);
    const links = wrapper.findAll('a');
    expect(links).toHaveLength(2);
    expect(links[0].attributes('href')).toBe('/app/accounts/1/conversations/8');
    expect(links[0].text()).toContain('Telegram');
    expect(links[0].text()).toContain('Resolved');
    expect(links[0].get('time').attributes('datetime')).toBe(
      '2023-11-14T22:13:20.000Z'
    );
    expect(links[1].attributes('href')).toBe('/app/accounts/1/conversations/6');
    expect(links[1].text()).toContain('Website');
    expect(links[1].text()).toContain('Waiting for reply');

    await links[1].trigger('click');
    await flushPromises();
    expect(router.currentRoute.value.path).toBe(
      '/app/accounts/1/conversations/6'
    );
  });

  it('switches history with the contact and still shows a link if the source name is unavailable', async () => {
    const { wrapper, dispatch } = await buildWrapper({
      4: [
        {
          id: 5,
          inbox_id: 12,
          status: 'pending',
          created_at: 1690000000,
          messages: [],
        },
      ],
    });

    expect(wrapper.text()).toContain(
      'There are no previous conversations associated to this contact.'
    );
    await wrapper.setProps({ contactId: 4 });
    expect(dispatch).toHaveBeenCalledWith('contactConversations/get', 4);
    expect(wrapper.get('a').attributes('href')).toBe(
      '/app/accounts/1/conversations/5'
    );
    expect(wrapper.text()).toContain('Inbox #12');
    expect(wrapper.text()).toContain('Pending');
  });
});
