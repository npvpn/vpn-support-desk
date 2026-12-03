class Npvpn::SubscriptionKeyService
  class LookupError < StandardError; end

  def initialize(conversation)
    @conversation = conversation
  end

  def perform
    base_url = ENV['NPVPN_SUPPORT_BOT_URL'].presence
    token = ENV['NPVPN_SUBSCRIPTION_KEY_TOKEN'].presence
    return if base_url.nil? || token.nil?

    url = "#{base_url.sub(%r{/+\z}, '')}/api/contact/subscription-key"
    response = lookup(url, token)
    raise LookupError unless response.success?

    parse_key(response.body)
  rescue Faraday::Error, URI::InvalidURIError, JSON::ParserError, KeyError, TypeError
    raise LookupError
  end

  private

  def lookup(url, token)
    Faraday.post(url) do |request|
      request.options.open_timeout = 2
      request.options.timeout = 20
      request.headers['Content-Type'] = 'application/json'
      request.headers['X-Subscription-Key-Token'] = token
      request.body = lookup_params.to_json
    end
  end

  def parse_key(body)
    payload = JSON.parse(body)
    raise LookupError unless payload.is_a?(Hash)

    key = payload.fetch('key')
    return if key.nil?
    raise LookupError unless key.is_a?(String)

    key
  end

  def lookup_params
    {
      account_id: @conversation.account_id,
      conversation_id: @conversation.display_id,
      inbox_id: @conversation.inbox_id
    }
  end
end
