# 메일 초안기 (Mail Drafter)

받은 메일에 답장하거나 새 메일을 쓸 때, AI로 초안을 만들어주는 웹앱.
- **답장하기**: 받은 메일 + 하고 싶은 말 → 간단히/보통/자세히 3분량
- **새로 보내기**: 핵심 내용 → 제목 + 본문
- Gemini(무료) / Claude 중 선택, API 키는 각자 브라우저에만 저장

---

## 로컬에서 실행하기

```bash
npm install
npm run dev
```
브라우저에서 http://localhost:5173 열기.
우측 상단 ⚙ 버튼 → AI 선택 → API 키 입력 후 사용.

---

## 배포하기 (Vercel, 무료)

이 앱은 백엔드가 없는 정적 사이트라 배포가 간단해요.
API 키는 사용자가 직접 입력하므로 서버에 키를 둘 필요가 없어요.

### 1단계: GitHub에 올리기
```bash
git init
git add .
git commit -m "first commit"
```
그 다음 github.com에서 새 저장소(repository)를 만들고, 안내에 나오는 명령을 복사해 실행:
```bash
git remote add origin https://github.com/(내아이디)/(저장소이름).git
git branch -M main
git push -u origin main
```

### 2단계: Vercel로 배포
1. vercel.com 접속 → GitHub 계정으로 로그인
2. "Add New… → Project" 클릭
3. 방금 올린 저장소 선택 → "Import"
4. 설정은 건드릴 필요 없음(Vite 자동 인식) → "Deploy" 클릭
5. 1~2분 뒤 배포 완료. 생긴 주소(예: mail-drafter.vercel.app)로 어디서든 접속 가능

### 이후 수정사항 반영
코드를 고친 뒤 git push만 하면 Vercel이 자동으로 다시 배포해요.
```bash
git add .
git commit -m "수정 내용"
git push
```

---

## API 키 발급 링크
- Gemini(무료): https://aistudio.google.com/apikey
- Claude: https://console.anthropic.com/settings/keys
