// 개발용 https 인증서 만들기 (npm run dev:https가 먼저 실행해요)
// 맥에 기본으로 있는 openssl로 '내가 만든 인증서'를 만들어요. 따로 설치할 건 없어요.
// 브라우저가 처음에 '안전하지 않음' 경고를 띄우면 '고급 → 계속(방문)'을 누르면 돼요.
// 와이파이 주소가 바뀌면 인증서를 새로 만들어요.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { networkInterfaces } from 'node:os'

const ips = Object.entries(networkInterfaces())
  .filter(([name]) => !/^(lo|utun|awdl|llw|bridge|docker|veth|vmnet)/.test(name))
  .flatMap(([, list]) => (list ?? []).filter((a) => a.family === 'IPv4' && !a.internal).map((a) => a.address))
const names = ['localhost', '127.0.0.1', ...ips]
const stamp = names.join(',')

mkdirSync('.cert', { recursive: true })
if (existsSync('.cert/names.txt') && readFileSync('.cert/names.txt', 'utf8') === stamp && existsSync('.cert/key.pem')) {
  console.log(`https 인증서 그대로 써요: ${ips.join(', ') || 'localhost'}`)
} else {
  const san = names.map((n) => (/^\d/.test(n) ? `IP:${n}` : `DNS:${n}`)).join(',')
  // 맥의 openssl(LibreSSL)에서도 되도록 설정 파일로 넘겨요
  writeFileSync(
    '.cert/openssl.cnf',
    `[req]\ndistinguished_name=dn\nx509_extensions=ext\nprompt=no\n[dn]\nCN=DaonPay dev\n[ext]\nsubjectAltName=${san}\nbasicConstraints=CA:FALSE\nkeyUsage=digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\n`,
  )
  execFileSync(
    'openssl',
    ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-sha256', '-days', '365', '-config', '.cert/openssl.cnf', '-keyout', '.cert/key.pem', '-out', '.cert/cert.pem'],
    { stdio: 'ignore' },
  )
  writeFileSync('.cert/names.txt', stamp)
  console.log(`https 인증서를 만들었어요: ${names.join(', ')}`)
}
for (const ip of ips) console.log(`  휴대폰·아이패드에서:  https://${ip}:5173`)
