import ProviderAdminTab from './ProviderAdminTab';

export default function TransFiAdminTab() {
  return <ProviderAdminTab provider="transfi" accentColor="text-purple-400" orderTypeOptions={['buy', 'sell']} />;
}