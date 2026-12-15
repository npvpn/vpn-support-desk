import { ref } from 'vue';
import { SCENARIO_DIAGNOSTICS } from 'dashboard/helper/npvpnSidebar';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import ConversationApi from 'dashboard/api/inbox/conversation';
import ConversationScenarioRun from '../ConversationScenarioRun.vue';

vi.mock('dashboard/api/inbox/conversation', () => ({
  default: { getScenarioRun: vi.fn(), getScenarioDiagnostics: vi.fn() },
}));

enableAutoUnmount(afterEach);
withFullI18n();

const mountPanel = selection =>
  mount(ConversationScenarioRun, {
    props: {
      accountId: 2,
      conversationId: 17,
      dashboardUrl: 'https://support.example/dashboard/#k=secret',
    },
    global: {
      provide: { [SCENARIO_DIAGNOSTICS]: { selection } },
      stubs: {
        Icon: true,
        'fluent-icon': true,
      },
    },
  });

beforeEach(() => {
  ConversationApi.getScenarioDiagnostics.mockReset();
  ConversationApi.getScenarioDiagnostics.mockResolvedValue({
    data: { messages: [] },
  });
});

describe('ConversationScenarioRun', () => {
  it('keeps diagnostics closed and loads recent results only after opening', async () => {
    const panel = mountPanel();
    const toggle = panel.get('button[aria-expanded]');
    expect(toggle.attributes('aria-expanded')).toBe('false');
    expect(ConversationApi.getScenarioDiagnostics).not.toHaveBeenCalled();

    await toggle.trigger('click');
    await flushPromises();

    expect(ConversationApi.getScenarioDiagnostics).toHaveBeenCalledWith(17, {
      signal: expect.any(AbortSignal),
      messageId: null,
    });
  });

  it('opens the requested message and displays confidence and threshold', async () => {
    ConversationApi.getScenarioDiagnostics.mockResolvedValue({
      data: {
        messages: [
          {
            message_id: 601,
            status: 'skipped',
            stage: 'classification',
            reason: 'low_confidence',
            confidence: 0.62,
            threshold: 0.7,
            processed_at: '2026-12-11T12:00:00Z',
          },
        ],
      },
    });
    const selection = ref(null);
    const panel = mountPanel(selection);
    selection.value = { conversationId: 999, messageId: 19 };
    await flushPromises();
    expect(ConversationApi.getScenarioDiagnostics).not.toHaveBeenCalled();

    selection.value = { conversationId: 17, messageId: 601 };
    await flushPromises();

    expect(panel.get('button[aria-expanded]').attributes('aria-expanded')).toBe(
      'true'
    );
    expect(ConversationApi.getScenarioDiagnostics).toHaveBeenCalledWith(17, {
      signal: expect.any(AbortSignal),
      messageId: 601,
    });
    expect(panel.get('details[open]').text()).toContain('62%');
    expect(panel.get('details[open]').text()).toContain('70%');
  });

  it('shows a partial reply in the collapsed message summary', async () => {
    ConversationApi.getScenarioDiagnostics.mockResolvedValue({
      data: {
        messages: [
          {
            message_id: 602,
            status: 'sent',
            stage: 'delivery',
            reason: 'reply_partially_sent',
            processed_at: '2026-12-11T12:00:00Z',
          },
        ],
      },
    });
    const panel = mountPanel();
    await panel.get('button[aria-expanded]').trigger('click');
    await flushPromises();

    expect(panel.get('details').attributes('open')).toBeUndefined();
    expect(panel.get('summary').text()).toContain('an attempt failed');
  });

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

    await panel.get('button[aria-label="Refresh"]').trigger('click');
    await flushPromises();

    expect(panel.text()).toContain('answered');
  });

  it('shows the empty state when the conversation has no recorded run', async () => {
    ConversationApi.getScenarioRun.mockResolvedValue({ data: '' });
    const panel = mountPanel();
    await panel.get('button').trigger('click');
    await flushPromises();

    expect(panel.text()).toContain('No scenario data for this conversation');
    expect(panel.find('a').exists()).toBe(false);
  });
});
