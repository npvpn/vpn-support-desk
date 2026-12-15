import { enableAutoUnmount, mount } from '@vue/test-utils';
import AccordionItem from 'dashboard/components/Accordion/AccordionItem.vue';
import Frame from '../Frame.vue';
import { findNpvpnSidebarApp } from 'dashboard/helper/npvpnSidebar';

const appUrl = 'https://support.example/dashboard/#k=x';
const legacyUrl = 'https://other.example/dashboard/?layout=chatwoot-sidebar';
const config = [{ type: 'frame', url: appUrl }];

enableAutoUnmount(afterEach);

describe('NPVPN sidebar app', () => {
  it('uses a single chevron and exposes the accordion state', async () => {
    const wrapper = mount(AccordionItem, {
      props: { title: 'Details', chevron: true, isOpen: false, icon: 'mail' },
      global: {
        stubs: { Icon: true, EmojiOrIcon: true, 'fluent-icon': true },
      },
    });

    expect(wrapper.classes()).toContain('dark:bg-[#1b1d21]');
    expect(wrapper.findComponent({ name: 'EmojiOrIcon' }).exists()).toBe(false);
    expect(wrapper.getComponent({ name: 'Icon' }).props('icon')).toBe(
      'i-lucide-chevron-down'
    );
    expect(wrapper.get('button').attributes('aria-expanded')).toBe('false');
    await wrapper.get('button').trigger('click');
    expect(wrapper.emitted('toggle')).toHaveLength(1);
    await wrapper.setProps({ isOpen: true });
    expect(wrapper.get('button').attributes('aria-expanded')).toBe('true');
  });

  it('selects the installed NPVPN dashboard without a layout query', () => {
    const ordinary = {
      id: 1,
      title: 'NPVPN',
      content: [{ type: 'frame', url: legacyUrl }],
    };
    const configured = { id: 2, content: config };

    expect(findNpvpnSidebarApp([ordinary])).toBeUndefined();
    expect(findNpvpnSidebarApp([ordinary, configured])).toBe(configured);
    expect(
      findNpvpnSidebarApp([{ content: [...config, ...config] }])
    ).toBeUndefined();
  });

  it('handles sizing and refresh only from its configured iframe origin', () => {
    const wrapper = mount(Frame, {
      attachTo: document.body,
      props: { config, isVisible: true, position: -1, fitContent: true },
      global: {
        stubs: { LoadingState: true },
        mocks: {
          $t: key => key,
          $store: {
            getters: {
              getCurrentUser: {},
              'contacts/getContact': () => ({}),
              'attributes/getAttributes': [],
            },
          },
        },
      },
    });
    const frame = wrapper.get('iframe').element;
    const sendContext = vi.spyOn(frame.contentWindow, 'postMessage');
    const resize = { type: 'npvpn-sidebar:resize', height: 349.5 };
    const subscriptionChanged = { type: 'npvpn-sidebar:subscription-changed' };
    const receive = (data, origin, source = frame.contentWindow) => {
      window.dispatchEvent(
        new MessageEvent('message', { data, origin, source })
      );
    };

    receive(resize, 'https://other.example');
    receive(resize, 'https://support.example', window);
    expect(frame.height).toBe('160');

    receive('chatwoot-dashboard-app:fetch-info', 'https://support.example');
    expect(sendContext).toHaveBeenCalledWith(
      expect.stringContaining('"layout":"chatwoot-sidebar"'),
      'https://support.example'
    );

    receive(resize, 'https://support.example');
    expect(frame.height).toBe('350');

    receive(subscriptionChanged, 'https://other.example');
    expect(wrapper.emitted('subscriptionChanged')).toBeUndefined();
    receive(subscriptionChanged, 'https://support.example');
    expect(wrapper.emitted('subscriptionChanged')).toHaveLength(1);

    const profile = { tariff: '2 devices', sub_id: 2472 };
    const profileMessage = {
      type: 'npvpn-sidebar:subscription-profile',
      profile,
    };
    receive(profileMessage, 'https://other.example');
    expect(wrapper.emitted('subscriptionProfile')).toBeUndefined();
    receive(profileMessage, 'https://support.example');
    expect(wrapper.emitted('subscriptionProfile')).toEqual([[profile]]);
  });
});
