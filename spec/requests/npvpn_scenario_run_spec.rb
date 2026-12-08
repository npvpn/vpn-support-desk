require 'rails_helper'

RSpec.describe 'NPVPN scenario run', type: :request do
  let(:account) { create(:account) }
  let(:conversation) { create(:conversation, account: account) }
  let(:agent) { create(:user, account: account, role: :agent) }
  let(:path) { "/api/v1/accounts/#{account.id}/conversations/#{conversation.display_id}/scenario_run" }
  let(:upstream_url) { 'https://support-bot.example/api/contact/scenario-run' }

  before do
    allow(ENV).to receive(:[]).and_call_original
    allow(ENV).to receive(:[]).with('NPVPN_SUPPORT_BOT_URL').and_return('https://support-bot.example')
    allow(ENV).to receive(:[]).with('NPVPN_SUBSCRIPTION_KEY_TOKEN').and_return('server-token')
  end

  it 'returns scenario data for the current conversation and excludes other fields' do
    create(:inbox_member, user: agent, inbox: conversation.inbox)
    run = { scenario_id: 'find_key', version: 6, status: 'escalated' }
    stub_request(:post, upstream_url)
      .with(
        headers: { 'X-Subscription-Key-Token' => 'server-token' },
        body: { account_id: account.id, conversation_id: conversation.display_id, inbox_id: conversation.inbox_id }
      )
      .to_return(status: 200, body: { run: run.merge(user_text: 'private') }.to_json)

    get path, headers: agent.create_new_auth_token, as: :json

    expect(response).to have_http_status(:ok)
    expect(response.parsed_body).to eq(run.stringify_keys)
    expect(response.headers['Cache-Control']).to eq('no-store')
  end

  it 'rejects agents without access to the conversation' do
    get path, headers: agent.create_new_auth_token, as: :json

    expect(response).to have_http_status(:unauthorized)
    expect(WebMock).not_to have_requested(:post, upstream_url)
  end
end
