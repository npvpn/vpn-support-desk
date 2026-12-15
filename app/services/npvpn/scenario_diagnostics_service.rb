class Npvpn::ScenarioDiagnosticsService < Npvpn::SupportBotLookupService
  MESSAGE_FIELDS = %w[
    message_id processed_at status stage reason label confidence threshold
    scenario_id scenario_title scenario_version version_id http_status
  ].freeze

  def perform(message_id: nil)
    messages = super('scenario-diagnostics', message_id: message_id)&.fetch('messages')
    raise LookupError unless messages.is_a?(Array) && messages.all?(Hash)

    messages.map { |message| message.slice(*MESSAGE_FIELDS) }
  rescue KeyError
    raise LookupError
  end
end
