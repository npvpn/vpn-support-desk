class Api::V1::Accounts::Conversations::ScenarioRunsController < Api::V1::Accounts::Conversations::BaseController
  def show
    no_store
    return head :forbidden unless Current.user.is_a?(User)

    payload = Npvpn::SupportBotLookupService.new(@conversation).perform('scenario-run')
    run = payload&.fetch('run')
    return head :no_content if run.nil?
    return head :bad_gateway unless run.is_a?(Hash)

    render json: run.slice('scenario_id', 'title', 'version', 'node_id', 'status', 'escalation_reason')
  rescue Npvpn::SupportBotLookupService::LookupError, KeyError
    head :bad_gateway
  end
end
