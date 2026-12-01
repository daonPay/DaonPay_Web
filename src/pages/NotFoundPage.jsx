import { Button, Empty, Screen } from '../components/ui/kit'

export default function NotFoundPage() {
  return (
    <Screen>
      <Empty icon="help" title="없는 화면이에요" desc="주소를 다시 확인해 주세요." action={<Button to="/" size="md" icon="home">홈으로</Button>} />
    </Screen>
  )
}
