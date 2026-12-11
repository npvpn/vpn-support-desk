class Api::V1::Accounts::Conversations::ScenarioDiagnosticsController < Api::V1::Accounts::Conversations::BaseController
  before_action :validate_diagnostics_request

  def show
    messages = Npvpn::ScenarioDiagnosticsService.new(@conversation).perform(message_id: @message_id)
    render json: { messages: messages }
  rescue Npvpn::ScenarioDiagnosticsService::LookupError
    render json: { error: 'scenario_diagnostics_unavailable' }, status: :bad_gateway
  end

  private

  def validate_diagnostics_request
    no_store
    return head :forbidden unless Current.user.is_a?(User)
    return unless params.key?(:message_id)

    message_id = params[:message_id]
    unless message_id.is_a?(String) && message_id.match?(/\A[1-9][0-9]*\z/)
      return render_could_not_create_error('message_id must be a positive integer')
    end

    @message_id = @conversation.messages.incoming.where(private: false).select(:id).find(message_id).id
  end
end
