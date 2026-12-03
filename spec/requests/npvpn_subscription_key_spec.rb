require 'rails_helper'

RSpec.describe 'NPVPN subscription key', type: :request do
  let(:account) { create(:account) }
  let(:conversation) { create(:conversation, account: account) }
  let(:agent) { create(:user, account: account, role: :agent) }
  let(:path) { "/api/v1/accounts/#{account.id}/conversations/#{conversation.display_id}/subscription_key" }
  let(:upstream_url) { 'https://support-bot.example/api/contact/subscription-key' }
  let(:key_url) { 'https://vpn.example/sub/example-token?mode=client' }

  before do
    allow(ENV).to receive(:[]).and_call_original
    allow(ENV).to receive(:[]).with('NPVPN_SUPPORT_BOT_URL').and_return('https://support-bot.example')
    allow(ENV).to receive(:[]).with('NPVPN_SUBSCRIPTION_KEY_TOKEN').and_return('server-token')
  end

  it 'uses the authorized conversation to look up the full key without caching it' do
    create(:inbox_member, user: agent, inbox: conversation.inbox)
    stub = stub_request(:post, upstream_url)
           .with(
             headers: { 'X-Subscription-Key-Token' => 'server-token', 'Content-Type' => 'application/json' },
             body: { account_id: account.id, conversation_id: conversation.display_id, inbox_id: conversation.inbox_id }
           )
           .to_return(status: 200, body: { key: key_url }.to_json)

    get path, headers: agent.create_new_auth_token, as: :json

    expect(response).to have_http_status(:ok)
    expect(response.parsed_body).to eq('key' => key_url)
    expect(response.headers['Cache-Control']).to eq('no-store')
    expect(stub).to have_been_requested.once
  end

  it 'does not look up keys for agents without access to the conversation' do
    get path, headers: agent.create_new_auth_token, as: :json

    expect(response).to have_http_status(:unauthorized)
    expect(WebMock).not_to have_requested(:post, upstream_url)
  end
end
