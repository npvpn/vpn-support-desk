class Api::V1::Accounts::Conversations::SubscriptionKeysController < Api::V1::Accounts::Conversations::BaseController
  def show
    no_store
    return head :forbidden unless Current.user.is_a?(User)

    key = Npvpn::SubscriptionKeyService.new(@conversation).perform
    return head :no_content if key.blank?

    render json: { key: key }
  rescue Npvpn::SubscriptionKeyService::LookupError
    head :bad_gateway
  end
end
