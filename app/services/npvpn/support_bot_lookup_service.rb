class Npvpn::SupportBotLookupService
  class LookupError < StandardError; end

  def initialize(conversation)
    @conversation = conversation
  end

  def perform(path, message_id: nil)
    base_url = ENV['NPVPN_SUPPORT_BOT_URL'].presence
    token = ENV['NPVPN_SUBSCRIPTION_KEY_TOKEN'].presence
    return if base_url.nil? || token.nil?

    url = "#{base_url.sub(%r{/+\z}, '')}/api/contact/#{path}"
    response = lookup(url, token, message_id)
    raise LookupError unless response.success?

    payload = JSON.parse(response.body)
    raise LookupError unless payload.is_a?(Hash)

    payload
  rescue Faraday::Error, URI::InvalidURIError, JSON::ParserError, TypeError
    raise LookupError
  end

  private

  def lookup(url, token, message_id)
    Faraday.post(url) do |request|
      request.options.open_timeout = 2
      request.options.timeout = 20
      request.headers['Content-Type'] = 'application/json'
      request.headers['X-Subscription-Key-Token'] = token
      request.body = lookup_params(message_id).to_json
    end
  end

  def lookup_params(message_id)
    {
      account_id: @conversation.account_id,
      conversation_id: @conversation.display_id,
      inbox_id: @conversation.inbox_id,
      message_id: message_id
    }.compact
  end
end
