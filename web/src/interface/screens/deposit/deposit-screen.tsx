import { VerifyOperationNotice } from '../../components/feedback/verify-operation-notice';
import { usePageTitle } from '../../components/layout/use-page-title';
import { screenTitles } from '../../i18n/messages';

// Esqueleto: o conteúdo é implementado na fase da user story correspondente. O aviso
// `verify-operation` fica logo abaixo do <h1> e MUST ser preservado ao implementar a tela.
export default function DepositScreen() {
  usePageTitle(screenTitles.deposit);
  return (
    <>
      <h1 className="text-2xl font-semibold">{screenTitles.deposit}</h1>
      <VerifyOperationNotice />
    </>
  );
}
