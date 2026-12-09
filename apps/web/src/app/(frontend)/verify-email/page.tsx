import { VerifyEmailForm } from './verify-email-form'

// серверная страница читает async searchParams (Next 16) и прокидывает токен в клиентскую форму
export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; code?: string; purpose?: string }>
}) {
  const { token, code, purpose } = await searchParams
  return <VerifyEmailForm token={token ?? ''} code={code} purpose={purpose} />
}
