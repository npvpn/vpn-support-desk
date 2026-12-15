require 'rails_helper'

RSpec.describe 'NPVPN scenario diagnostics', type: :request do
  let(:account) { create(:account) }
  let(:conversation) { create(:conversation, account: account) }
  let(:agent) { create(:user, account: account, role: :agent) }
  let(:path) { "/api/v1/accounts/#{account.id}/conversations/#{conversation.display_id}/scenario_diagnostics" }
  let(:upstream_url) { 'https://support-bot.example/api/contact/scenario-diagnostics' }
  let(:upstream_scope) { { account_id: account.id, conversation_id: conversation.display_id, inbox_id: conversation.inbox_id } }

  around do |example|
    with_modified_env NPVPN_SUPPORT_BOT_URL: 'https://support-bot.example', NPVPN_SUBSCRIPTION_KEY_TOKEN: 'server-token' do
      example.run
    end
  end

  it 'rejects agents without access to the conversation' do
    get path, headers: agent.create_new_auth_token

    expect(response).to have_http_status(:unauthorized)
    expect(WebMock).not_to have_requested(:post, upstream_url)
  end

  it 'rejects agent bots with access to the conversation' do
    agent_bot = create(:agent_bot, account: account)

    get path, headers: { api_access_token: agent_bot.access_token.token }

    expect(response).to have_http_status(:unauthorized)
    expect(WebMock).not_to have_requested(:post, upstream_url)
  end

  context 'with access to the conversation' do
    before { create(:inbox_member, user: agent, inbox: conversation.inbox) }

    it 'scopes an exact lookup and returns only diagnostic fields' do
      message = create(:message, conversation: conversation, account: account)
      diagnostic = {
        message_id: message.id, processed_at: '2026-12-11T12:00:00Z', status: 'skipped', stage: 'classification',
        reason: 'low_confidence', label: 'vpn_issue', confidence: 0.4, threshold: 0.7, scenario_id: nil, version_id: nil, http_status: nil
      }
      stub_request(:post, upstream_url)
        .with(headers: { 'X-Subscription-Key-Token' => 'server-token' }, body: upstream_scope.merge(message_id: message.id))
        .to_return(status: 200, body: { messages: [diagnostic.merge(user_text: 'private')], debug: 'private' }.to_json)

      get path, params: { message_id: message.id, inbox_id: 0, conversation_id: 0 }, headers: agent.create_new_auth_token

      expect(response).to have_http_status(:ok)
      expect(response.parsed_body).to eq('messages' => [diagnostic.stringify_keys])
      expect(response.headers['Cache-Control']).to eq('no-store')
    end

    it 'returns an empty list when there are no recent diagnostics' do
      stub_request(:post, upstream_url).with(body: upstream_scope).to_return(status: 200, body: { messages: [] }.to_json)

      get path, headers: agent.create_new_auth_token

      expect(response).to have_http_status(:ok)
      expect(response.parsed_body).to eq('messages' => [])
    end

    it 'rejects a malformed message ID before contacting the upstream' do
      get path, params: { message_id: '12x' }, headers: agent.create_new_auth_token

      expect(response).to have_http_status(:unprocessable_entity)
      expect(WebMock).not_to have_requested(:post, upstream_url)
    end

    it 'rejects a public incoming message from another conversation' do
      other_conversation = create(:conversation, account: account, inbox: conversation.inbox)
      message = create(:message, conversation: other_conversation, account: account)

      get path, params: { message_id: message.id }, headers: agent.create_new_auth_token

      expect(response).to have_http_status(:not_found)
      expect(WebMock).not_to have_requested(:post, upstream_url)
    end

    it 'rejects an outgoing message' do
      message = create(:message, conversation: conversation, account: account, message_type: :outgoing)

      get path, params: { message_id: message.id }, headers: agent.create_new_auth_token

      expect(response).to have_http_status(:not_found)
      expect(WebMock).not_to have_requested(:post, upstream_url)
    end

    it 'rejects a private incoming message' do
      message = create(:message, conversation: conversation, account: account, private: true)

      get path, params: { message_id: message.id }, headers: agent.create_new_auth_token

      expect(response).to have_http_status(:not_found)
      expect(WebMock).not_to have_requested(:post, upstream_url)
    end

    it 'returns a gateway error when the upstream is unavailable' do
      stub_request(:post, upstream_url).to_return(status: 503, body: 'private connection details')

      get path, headers: agent.create_new_auth_token

      expect(response).to have_http_status(:bad_gateway)
      expect(response.parsed_body).to eq('error' => 'scenario_diagnostics_unavailable')
    end

    it 'returns a gateway error for a malformed upstream payload' do
      stub_request(:post, upstream_url).to_return(status: 200, body: { messages: [false] }.to_json)

      get path, headers: agent.create_new_auth_token

      expect(response).to have_http_status(:bad_gateway)
      expect(response.parsed_body).to eq('error' => 'scenario_diagnostics_unavailable')
    end
  end
end
