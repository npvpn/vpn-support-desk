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

  it('refreshes an open panel when conversation activity changes', async () => {
    ConversationApi.getScenarioRun
      .mockResolvedValueOnce({ data: { node_id: 'waiting', status: 'active' } })
      .mockResolvedValueOnce({
        data: { node_id: 'answered', status: 'resolved' },
      });

    const panel = mountPanel();
    await panel.get('button[aria-expanded]').trigger('click');
    await flushPromises();
    expect(panel.text()).toContain('waiting');

    await panel.setProps({ activityRevision: '42:resolved' });
    await flushPromises();

    expect(panel.text()).toContain('answered');
    expect(panel.text()).not.toContain('waiting');
  });

  it('queues one refresh for activity arriving during an open request', async () => {
    let finishInitialRequest;
    ConversationApi.getScenarioRun.mockClear();
    ConversationApi.getScenarioRun
      .mockImplementationOnce(
        () =>
          new Promise(resolve => {
            finishInitialRequest = resolve;
          })
      )
      .mockResolvedValueOnce({
        data: { node_id: 'answered', status: 'resolved' },
      });

    const panel = mountPanel();
    await panel.get('button[aria-expanded]').trigger('click');
    await panel.setProps({ activityRevision: '42:open' });
    await panel.setProps({ activityRevision: '43:resolved' });

    expect(ConversationApi.getScenarioRun).toHaveBeenCalledTimes(1);

    finishInitialRequest({ data: { node_id: 'waiting', status: 'active' } });
    await flushPromises();

    expect(ConversationApi.getScenarioRun).toHaveBeenCalledTimes(2);
    expect(panel.text()).toContain('answered');
  });

  it('ignores a previous conversation response after switching conversations', async () => {
    let finishPreviousRequest;
    ConversationApi.getScenarioRun.mockClear();
    ConversationApi.getScenarioRun
      .mockImplementationOnce(
        () =>
          new Promise(resolve => {
            finishPreviousRequest = resolve;
          })
      )
      .mockResolvedValueOnce({ data: { node_id: 'new_conversation' } });

    const panel = mountPanel();
    await panel.get('button[aria-expanded]').trigger('click');
    const previousSignal =
      ConversationApi.getScenarioRun.mock.calls[0][1].signal;
    await panel.setProps({ conversationId: 18 });
    await flushPromises();

    expect(previousSignal.aborted).toBe(true);
    finishPreviousRequest({ data: { node_id: 'old_conversation' } });
    await flushPromises();

    expect(panel.text()).toContain('new_conversation');
    expect(panel.text()).not.toContain('old_conversation');
  });

  it('can refresh after the server records a result later than chat activity', async () => {
    ConversationApi.getScenarioRun
      .mockResolvedValueOnce({ data: { node_id: 'waiting', status: 'active' } })
      .mockResolvedValueOnce({
        data: { node_id: 'answered', status: 'resolved' },
      });

    const panel = mountPanel();
    await panel.get('button[aria-expanded]').trigger('click');
    await flushPromises();
    expect(panel.text()).toContain('waiting');

    await panel
      .get('button[aria-label="NETWORK.BUTTON.REFRESH"]')
      .trigger('click');
    await flushPromises();

    expect(panel.text()).toContain('answered');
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
