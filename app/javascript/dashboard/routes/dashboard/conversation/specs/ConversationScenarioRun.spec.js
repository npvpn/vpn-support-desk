import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import ConversationApi from 'dashboard/api/inbox/conversation';
import ConversationScenarioRun from '../ConversationScenarioRun.vue';

vi.mock('dashboard/api/inbox/conversation', () => ({
  default: { getScenarioRun: vi.fn() },
}));

enableAutoUnmount(afterEach);

const mountPanel = () =>
  mount(ConversationScenarioRun, {
    props: {
      conversationId: 17,
      dashboardUrl: 'https://support.example/dashboard/#k=secret',
    },
    global: {
      stubs: {
        Icon: true,
        'fluent-icon': true,
      },
    },
  });

describe('ConversationScenarioRun', () => {
  it('loads the selected conversation’s run and builds an editor link', async () => {
    ConversationApi.getScenarioRun.mockResolvedValue({
      data: {
        scenario_id: 'find_key',
        title: 'Find the key',
        version: 6,
        node_id: 'check_key',
        status: 'escalated',
        escalation_reason: 'Key unavailable',
      },
    });
    const panel = mountPanel();
    await panel.get('button').trigger('click');
    await flushPromises();

    expect(ConversationApi.getScenarioRun).toHaveBeenCalledWith(
      17,
      expect.objectContaining({ signal: expect.any(AbortSignal) })
    );
    expect(panel.text()).toContain('Find the key');
    expect(panel.text()).toContain('check_key');
    expect(panel.text()).toContain('Key unavailable');
    expect(panel.get('a').attributes('href')).toBe(
      'https://support.example/editor/?scenario=find_key'
    );
  });

  it('shows the empty state when the conversation has no recorded run', async () => {
    ConversationApi.getScenarioRun.mockResolvedValue({ data: '' });
    const panel = mountPanel();
    await panel.get('button').trigger('click');
    await flushPromises();

    expect(panel.text()).toContain('CONVERSATION_SIDEBAR.AI_BOT.EMPTY');
    expect(panel.find('a').exists()).toBe(false);
  });
});
