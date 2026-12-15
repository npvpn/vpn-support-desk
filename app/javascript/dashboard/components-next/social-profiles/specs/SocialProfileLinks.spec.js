import { mount } from '@vue/test-utils';
import SocialProfileLinks from '../SocialProfileLinks.vue';

const mountLinks = props =>
  mount(SocialProfileLinks, {
    props,
    global: { stubs: { Icon: true } },
  });

describe('SocialProfileLinks', () => {
  it.each(['demo_jane', '@demo_jane', 'https://t.me/demo_jane/?start=preview'])(
    'shows the same clickable Telegram username for %s',
    telegram => {
      const wrapper = mountLinks({
        profiles: { telegram, github: 'chatwoot' },
        showTelegramUsername: true,
      });

      const [telegramLink, githubLink] = wrapper.findAll('a');
      expect(telegramLink.text()).toBe('@demo_jane');
      expect(telegramLink.attributes('href')).toBe('https://t.me/demo_jane');
      expect(githubLink.text()).toBe('');
      expect(githubLink.attributes('href')).toBe('https://github.com/chatwoot');
    }
  );

  it.each(['', '1234567890', 'https://t.me/+inviteCode'])(
    'hides the Telegram link without a public username (%s)',
    telegram => {
      const wrapper = mountLinks({
        profiles: { telegram },
        showTelegramUsername: true,
      });

      expect(wrapper.find('a').exists()).toBe(false);
    }
  );

  it('keeps icon-only links for callers that omit the option', () => {
    const wrapper = mountLinks({ profiles: { telegram: 'demo_jane' } });

    expect(wrapper.get('a').text()).toBe('');
    expect(wrapper.get('a').attributes('href')).toBe('https://t.me/demo_jane');
  });
});
