class Npvpn::SubscriptionKeyService < Npvpn::SupportBotLookupService
  def perform
    payload = super('subscription-key')
    return if payload.nil?

    key = payload.fetch('key')
    raise LookupError unless key.nil? || key.is_a?(String)

    key
  rescue KeyError
    raise LookupError
  end
end
