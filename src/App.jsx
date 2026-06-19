import React, { useState, useEffect } from "react";

// ── 톤 세기 ───────────────────────────────────────────
const TONE_LEVELS = [
  { id: "formal", label: "격식", hint: "정중하지만 요즘 실무에서 실제로 쓰는 자연스러운 비즈니스 문체로 작성하세요. 종결어미는 '~합니다', '~드립니다', '~부탁드립니다' 정도를 사용하되, '~해 주시옵소서', '~하여 주시기 바랍니다', '~주십시오' 같은 과도하게 격식적이거나 옛날식 표현은 쓰지 않습니다. 호칭은 'OOO님' 또는 'OOO 책임님'. 핵심을 명료하게 전달하고, 쿠션어는 꼭 필요한 곳에만 1회 정도만. 정중함은 유지하되 딱딱하거나 사무적으로 과하지 않게, 실제 직장인이 보내는 메일처럼 자연스럽게 씁니다. 구어체·축약·이모티콘은 쓰지 않습니다." },
  { id: "casual", label: "편함", hint: "친근한 구어체로 작성하세요. 종결어미는 '~해요', '~할게요', '~드려요'처럼 부드러운 해요체를 주로 사용합니다. 호칭은 'OOO님' 정도로 가볍게. 딱딱한 상투구(예: '귀하의 노고에 감사드리며')와 쿠션어는 거의 쓰지 않고, 사람이 직접 말하듯 자연스럽고 간결하게 본론 위주로 씁니다. 다만 비속어나 반말은 쓰지 않고 프로페셔널함은 유지합니다. 이모티콘은 쓰지 않습니다." },
];

const LENGTHS = [
  { id: "brief", label: "간단히", desc: "핵심만 짧고 명료하게", hint: "요점만 간결하게 전달하는 짧은 답장. 인사와 핵심 메시지, 맺음말 정도로 군더더기 없이. 2~4문장 분량." },
  { id: "normal", label: "보통", desc: "적당한 분량의 표준 답장", hint: "일반적인 비즈니스 답장 분량. 맥락을 적절히 짚고 핵심을 전달하되 과하지 않게." },
  { id: "detailed", label: "자세히", desc: "배경·근거까지 충실하게", hint: "배경 설명, 근거, 다음 단계까지 충실히 담은 상세한 답장. 중요한 사안이나 신중함이 필요한 상대에게 적합." },
];

const COMPOSE_LANGS = [
  { id: "ko", label: "한국어" }, { id: "en", label: "English" },
  { id: "ja", label: "日本語" }, { id: "zh", label: "中文(简体)" },
];

const PROVIDERS = [
  { id: "gemini", label: "Gemini (무료)", keyHint: "AI Studio에서 발급한 키", keyUrl: "https://aistudio.google.com/apikey" },
  { id: "anthropic", label: "Claude", keyHint: "console.anthropic.com에서 발급한 키", keyUrl: "https://console.anthropic.com/settings/keys" },
];

// ── localStorage 저장 (각 기기에만 보관) ───────────────
const load = () => { try { return JSON.parse(localStorage.getItem("md-settings")) || {}; } catch { return {}; } };
const save = (s) => { try { localStorage.setItem("md-settings", JSON.stringify(s)); } catch {} };

function buildProfileBlock(profile) {
  const lines = [];
  if (profile.name) lines.push(`이름: ${profile.name}`);
  if (profile.company) lines.push(`회사: ${profile.company}`);
  if (profile.title) lines.push(`직함: ${profile.title}`);
  return lines.length
    ? `보내는 사람(나) 정보:\n${lines.join("\n")}\n위 정보를 활용해 자기소개와 맺음말 서명을 자연스럽게 완성하세요. 플레이스홀더([이름] 등)를 남기지 마세요.`
    : `보내는 사람 정보가 제공되지 않았습니다. 서명이 필요한 자리에는 [이름] 플레이스홀더를 사용하세요.`;
}

function langInstruction(langMode, ref) {
  const map = {
    auto: ref === "reply" ? "받은 메일과 동일한 언어로 답장을 작성하세요." : "사용자가 입력한 내용과 동일한 언어로 작성하세요.",
    ko: "반드시 한국어로 작성하세요.",
    en: "Write the entire email in English. The received email may be in Korean or another language, but you MUST write your reply only in English regardless of the original language.",
    ja: "メール全体を必ず日本語で作成してください。受信メールが韓国語など他の言語であっても、返信は必ず日本語のみで作成してください。ビジネスにふさわしい丁寧な敬語を使用してください。",
    zh: "请务必用简体中文撰写整封邮件。即使收到的邮件是韩语或其他语言，回复也必须只用简体中文撰写。请使用适合商务场合的礼貌文体。",
  };
  return map[langMode] || map.auto;
}

// ── AI 호출: 제공자별 분기 ─────────────────────────────
async function callAI({ provider, apiKey, system, userMsg, maxTokens }) {
  if (!apiKey) throw new Error("NO_KEY");
  if (provider === "gemini") return callGemini({ apiKey, system, userMsg, maxTokens });
  return callAnthropic({ apiKey, system, userMsg, maxTokens });
}

async function callGemini({ apiKey, system, userMsg, maxTokens }) {
  const model = "gemini-2.5-flash-lite";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: userMsg }] }],
      generationConfig: { maxOutputTokens: maxTokens, temperature: 0.7, responseMimeType: "application/json" },
    }),
  });
  if (!res.ok) { const t = await res.text(); throw new Error(parseApiError(res.status, t)); }
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join("") || "";
  if (!text.trim()) {
    const finish = data?.candidates?.[0]?.finishReason;
    const blocked = data?.promptFeedback?.blockReason;
    if (finish === "MAX_TOKENS") throw new Error("응답이 길이 제한에 걸려 잘렸어요. '간단히'로 줄이거나 다시 시도해 주세요.");
    if (blocked) throw new Error(`안전 필터에 막혔어요 (${blocked}). 내용을 조금 바꿔 다시 시도해 주세요.`);
    throw new Error("빈 응답을 받았어요. 잠시 후 다시 시도해 주세요.");
  }
  return parseJSON(text);
}

async function callAnthropic({ apiKey, system, userMsg, maxTokens }) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      "anthropic-dangerous-direct-browser-access": "true",
    },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514",
      max_tokens: maxTokens,
      system,
      messages: [{ role: "user", content: userMsg }],
    }),
  });
  if (!res.ok) { const t = await res.text(); throw new Error(parseApiError(res.status, t)); }
  const data = await res.json();
  const text = (data.content || []).filter((i) => i.type === "text").map((i) => i.text).join("\n");
  return parseJSON(text);
}

function parseJSON(text) {
  const clean = text.replace(/```json|```/g, "").trim();
  return JSON.parse(clean);
}

function parseApiError(status, body) {
  let detail = "";
  let reason = "";
  try {
    const j = JSON.parse(body);
    detail = j?.error?.message || j?.error?.status || "";
    // Gemini는 키 오류를 HTTP 400 + reason "API_KEY_INVALID" 로,
    // 권한/모델 미허용은 "PERMISSION_DENIED" 로 내려보냅니다(401/403이 아님).
    reason =
      j?.error?.status ||
      j?.error?.details?.find?.((d) => d?.reason)?.reason ||
      "";
  } catch { detail = (body || "").slice(0, 200); }

  const looksLikeKeyError =
    status === 401 ||
    status === 403 ||
    /API_KEY_INVALID|UNAUTHENTICATED|invalid.?api.?key|api key not valid/i.test(
      `${reason} ${detail}`
    );
  if (looksLikeKeyError) {
    return `API 키가 올바르지 않아요. 설정에서 다시 확인해 주세요.${detail ? `\n(상세: ${detail})` : ""}`;
  }
  if (/PERMISSION_DENIED/i.test(reason) || status === 404) {
    return `이 키로는 해당 모델을 쓸 수 없어요. 키 권한/모델 사용 가능 여부를 확인해 주세요.${detail ? `\n(상세: ${detail})` : ""}`;
  }
  if (status === 429) {
    // 무료 등급 분당/일일 한도. 실제 사유를 함께 표시.
    return `요청 한도에 걸렸어요. 1분 정도 기다렸다 다시 시도해 주세요.${detail ? `\n(상세: ${detail})` : ""}`;
  }
  if (status === 400) return `요청 형식 오류예요.${detail ? `\n(상세: ${detail})` : ""}`;
  return `생성에 실패했어요 (오류 ${status}).${detail ? `\n(상세: ${detail})` : ""}`;
}

export default function App() {
  const saved = load();
  const [tab, setTab] = useState("reply");

  // AI 설정
  const [provider, setProvider] = useState(saved.provider ?? "gemini");
  const [apiKeys, setApiKeys] = useState(saved.apiKeys ?? { gemini: "", anthropic: "" });
  const [showSettings, setShowSettings] = useState(false);

  // 공통 설정
  const [toneLevel, setToneLevel] = useState(Math.min(saved.toneLevel ?? 0, TONE_LEVELS.length - 1));
  const [langMode, setLangMode] = useState(saved.langMode ?? "auto");
  const [composeLang, setComposeLang] = useState(saved.composeLang ?? "ko");
  const [profile, setProfile] = useState(saved.profile ?? { name: "", company: "", title: "" });
  const [showProfile, setShowProfile] = useState(false);

  const [received, setReceived] = useState("");
  const [intent, setIntent] = useState("");
  const [composeBrief, setComposeBrief] = useState("");

  const [loading, setLoading] = useState(false);
  const [drafts, setDrafts] = useState(null);
  const [activeLen, setActiveLen] = useState("normal");
  const [compose, setCompose] = useState(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(null);

  useEffect(() => {
    save({ provider, apiKeys, toneLevel, langMode, composeLang, profile });
  }, [provider, apiKeys, toneLevel, langMode, composeLang, profile]);

  const currentKey = apiKeys[provider] || "";
  const hasKey = currentKey.trim().length > 0;
  const profileFilled = profile.name || profile.company || profile.title;
  const canReply = received.trim().length > 0 && !loading && hasKey;
  const canCompose = composeBrief.trim().length > 0 && !loading && hasKey;

  async function run(kind) {
    setLoading(true); setError("");
    if (kind === "reply") setDrafts(null); else setCompose(null);
    const tone = TONE_LEVELS[toneLevel];

    try {
      if (kind === "reply") {
        const system = `당신은 핀테크 회사의 노련한 기획/디자인 담당자를 돕는 비즈니스 이메일 작성 어시스턴트입니다.

【출력 언어 — 최우선 규칙】${langInstruction(langMode, "reply")}

작업 순서:
1. 먼저 받은 메일을 분석합니다. 보낸 상대방의 회사명·담당자 이름·직함, 그리고 메일의 핵심 요청/상황을 파악합니다.
2. 파악한 상대방 정보를 호칭에 자연스럽게 반영합니다(예: "OO증권 OOO님께"). 받은 메일에 이름/회사가 없으면 일반 호칭("담당자님")을 씁니다.
3. 사용자가 전하고 싶은 핵심(입장·메시지)을 그대로 반영하되, 같은 내용을 분량만 다르게 세 가지 버전으로 작성합니다. 세 버전의 입장과 메시지는 동일해야 하며, 오직 길이와 상세함만 달라집니다.

문체 가이드: ${tone.hint}

${buildProfileBlock(profile)}

세 가지 분량 버전:
- brief(간단히): ${LENGTHS[0].hint}
- normal(보통): ${LENGTHS[1].hint}
- detailed(자세히): ${LENGTHS[2].hint}

각 버전은 인사말·본문·맺음말 서명까지 갖춘, 바로 보낼 수 있는 완성된 메일이어야 합니다.
다시 한번 강조합니다 — ${langInstruction(langMode, "reply")}

반드시 아래 JSON 형식으로만 응답하세요. 마크다운 코드펜스나 설명 없이 순수 JSON만:
{"brief":{"body":"..."},"normal":{"body":"..."},"detailed":{"body":"..."}}`;
        const userMsg = `[받은 메일]\n${received}\n\n[내가 전하고 싶은 말]\n${intent.trim() || "(특별히 명시하지 않음 — 상황에 맞게 적절히 판단)"}`;
        const out = await callAI({ provider, apiKey: currentKey, system, userMsg, maxTokens: 2000 });
        setDrafts(out);
      } else {
        const system = `당신은 핀테크 회사의 노련한 기획/디자인 담당자를 돕는 비즈니스 이메일 작성 어시스턴트입니다.
사용자가 새로 보낼 메일의 핵심 내용을 바탕으로, 바로 보낼 수 있는 완성된 메일 한 통을 작성합니다.

【출력 언어 — 최우선 규칙】${langInstruction(composeLang, "compose")}

문체 가이드: ${tone.hint}

${buildProfileBlock(profile)}

받는 사람이 명시되어 있으면 적절한 호칭을 쓰고, 없으면 "담당자님" 등 일반 호칭을 씁니다.
메일은 명확한 제목줄과, 인사말·본문·맺음말 서명을 갖춘 본문으로 구성합니다.
제목줄(subject)도 본문과 동일한 언어로 작성합니다.
다시 한번 강조합니다 — ${langInstruction(composeLang, "compose")}

반드시 아래 JSON 형식으로만 응답하세요. 마크다운 코드펜스나 설명 없이 순수 JSON만:
{"subject":"...","body":"..."}`;
        const userMsg = `[보낼 메일 내용]\n${composeBrief}`;
        const out = await callAI({ provider, apiKey: currentKey, system, userMsg, maxTokens: 1500 });
        setCompose(out);
      }
    } catch (e) {
      if (e.message === "NO_KEY") setError("먼저 설정에서 API 키를 입력해 주세요.");
      else if (e instanceof SyntaxError) setError("응답을 해석하지 못했어요. 다시 시도해 주세요.");
      else setError(e.message || "생성에 실패했어요.");
      setShowSettings(e.message === "NO_KEY");
    } finally { setLoading(false); }
  }

  async function copy(key, text) {
    let ok = false;
    try {
      if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); ok = true; }
    } catch {}
    if (!ok) {
      try {
        const ta = document.createElement("textarea");
        ta.value = text; ta.style.position = "fixed"; ta.style.top = "-9999px";
        document.body.appendChild(ta); ta.focus(); ta.select();
        ok = document.execCommand("copy"); document.body.removeChild(ta);
      } catch { ok = false; }
    }
    if (ok) { setError(""); setCopied(key); setTimeout(() => setCopied(null), 1500); }
    else setError("복사가 차단됐어요. 직접 복사해 주세요.");
  }

  const providerInfo = PROVIDERS.find((p) => p.id === provider);

  return (
    <div className="rd-root">
      <header className="rd-header">
        <div className="rd-mark">✉</div>
        <div className="rd-head-text">
          <h1>메일 초안기</h1>
          <p>답장이든 새 메일이든, 핵심만 넣으면 바로 보낼 초안을 만들어드려요.</p>
        </div>
        <button className="rd-icon-btn" onClick={() => setShowSettings((v) => !v)} title="AI · API 키 설정">
          ⚙ {providerInfo?.label}{!hasKey && <span className="rd-dot" />}
        </button>
        <button className="rd-icon-btn" onClick={() => setShowProfile((v) => !v)}>
          {profileFilled ? `${profile.name || "내 정보"}` : "내 정보"} ▾
        </button>
      </header>

      {showSettings && (
        <div className="rd-pop">
          <p className="rd-pop-desc">사용할 AI와 API 키를 입력하세요. 키는 이 브라우저에만 저장되고 외부로 전송되지 않아요.</p>
          <div className="rd-prov-seg">
            {PROVIDERS.map((p) => (
              <button key={p.id} className={provider === p.id ? "on" : ""} onClick={() => setProvider(p.id)}>{p.label}</button>
            ))}
          </div>
          <label className="rd-key-field">
            <span>{providerInfo.label} API 키</span>
            <input type="password" value={apiKeys[provider]}
              onChange={(e) => setApiKeys({ ...apiKeys, [provider]: e.target.value })}
              placeholder={providerInfo.keyHint} autoComplete="off" />
          </label>
          <a className="rd-key-link" href={providerInfo.keyUrl} target="_blank" rel="noreferrer">→ {providerInfo.label} 키 발급받기</a>
        </div>
      )}

      {showProfile && (
        <div className="rd-pop">
          <p className="rd-pop-desc">한 번 입력하면 서명·자기소개에 자동으로 들어가요. (받는 사람 정보는 메일에서 자동 인식해요.)</p>
          <div className="rd-profile-fields">
            <label><span>이름</span><input value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} placeholder="이름을 입력하세요" /></label>
            <label><span>회사</span><input value={profile.company} onChange={(e) => setProfile({ ...profile, company: e.target.value })} placeholder="회사명을 입력하세요" /></label>
            <label><span>직함 <em>선택</em></span><input value={profile.title} onChange={(e) => setProfile({ ...profile, title: e.target.value })} placeholder="직함을 입력하세요" /></label>
          </div>
        </div>
      )}

      <div className="rd-tabs">
        <button className={tab === "reply" ? "on" : ""} onClick={() => { setTab("reply"); setError(""); }}>답장하기</button>
        <button className={tab === "compose" ? "on" : ""} onClick={() => { setTab("compose"); setError(""); }}>새로 보내기</button>
      </div>

      <div className="rd-grid">
        <section className="rd-panel rd-input">
          {tab === "reply" ? (
            <>
              <label className="rd-field"><span className="rd-label">받은 메일 <em>필수</em></span>
                <textarea value={received} onChange={(e) => setReceived(e.target.value)} placeholder="클라이언트가 보낸 메일 본문을 붙여넣으세요. 상대 회사·담당자명은 자동으로 인식해요." rows={9} /></label>
              <label className="rd-field"><span className="rd-label">내가 전하고 싶은 말</span>
                <textarea value={intent} onChange={(e) => setIntent(e.target.value)} placeholder="예) 이번 건은 어렵고, 대신 다음 스프린트에 반영하겠다고 하고 싶어" rows={4} /></label>
            </>
          ) : (
            <label className="rd-field"><span className="rd-label">보낼 메일 내용 <em>필수</em></span>
              <textarea value={composeBrief} onChange={(e) => setComposeBrief(e.target.value)} placeholder={"무슨 메일을 보낼지 핵심만 적으세요.\n예) 하나증권 김OO 책임에게, 다음 주 화요일 오후 2시 디자인 리뷰 미팅 가능한지 묻고 자료 미리 공유드린다고"} rows={11} /></label>
          )}

          <div className="rd-field"><span className="rd-label">톤 세기</span>
            <div className="rd-seg">
              {TONE_LEVELS.map((t, i) => (<button key={t.id} className={toneLevel === i ? "on" : ""} onClick={() => setToneLevel(i)}>{t.label}</button>))}
            </div>
          </div>

          {tab === "reply" ? (
            <div className="rd-field"><span className="rd-label">언어</span>
              <div className="rd-seg">
                {[{ id: "auto", label: "자동 감지" }, { id: "ko", label: "한국어" }, { id: "en", label: "English" }].map((l) => (
                  <button key={l.id} className={langMode === l.id ? "on" : ""} onClick={() => setLangMode(l.id)}>{l.label}</button>))}
              </div>
            </div>
          ) : (
            <div className="rd-field"><span className="rd-label">보낼 언어</span>
              <select className="rd-select" value={composeLang} onChange={(e) => setComposeLang(e.target.value)}>
                {COMPOSE_LANGS.map((l) => (<option key={l.id} value={l.id}>{l.label}</option>))}
              </select>
            </div>
          )}

          <button className="rd-go" disabled={tab === "reply" ? !canReply : !canCompose}
            onClick={() => run(tab)}>
            {loading ? "작성 중…" : !hasKey ? "API 키를 먼저 입력하세요" : tab === "reply" ? "세 가지 분량으로 초안 생성" : "메일 초안 생성"}
          </button>
          {error && <p className="rd-error">{error}</p>}
        </section>

        <section className="rd-results">
          {!loading && ((tab === "reply" && !drafts) || (tab === "compose" && !compose)) && (
            <div className="rd-empty"><div className="rd-empty-mark">⌨</div>
              {tab === "reply"
                ? <p>왼쪽에 메일을 붙여넣고 생성을 누르면<br />간단히·보통·자세히 세 분량으로 초안이 나타나요.</p>
                : <p>보낼 내용을 적고 생성을 누르면<br />제목과 본문이 여기에 나타나요.</p>}
            </div>
          )}

          {loading && (<div className="rd-loading"><div className="rd-skel"><div className="rd-skel-bar" /><div className="rd-skel-bar" /><div className="rd-skel-bar" /><div className="rd-skel-bar short" /></div></div>)}

          {!loading && tab === "reply" && drafts && (() => {
            const len = LENGTHS.find((l) => l.id === activeLen) || LENGTHS[1];
            const d = drafts[activeLen] || drafts.normal;
            return (
              <article className="rd-card">
                <div className="rd-len-tabs">
                  {LENGTHS.map((l) => (<button key={l.id} className={activeLen === l.id ? "on" : ""} onClick={() => setActiveLen(l.id)}>{l.label}</button>))}
                </div>
                <div className="rd-card-head"><span className="rd-tag-desc">{len.desc}</span>
                  <button className="rd-copy" onClick={() => copy("r-" + activeLen, d.body)}>{copied === ("r-" + activeLen) ? "복사됨 ✓" : "복사"}</button>
                </div>
                <pre className="rd-body">{d.body}</pre>
              </article>
            );
          })()}

          {!loading && tab === "compose" && compose && (
            <article className="rd-card">
              <div className="rd-subject-row">
                <div className="rd-subject"><span className="rd-subject-label">제목</span><span className="rd-subject-text">{compose.subject}</span></div>
                <button className="rd-copy" onClick={() => copy("c-subject", compose.subject)}>{copied === "c-subject" ? "복사됨 ✓" : "제목 복사"}</button>
              </div>
              <div className="rd-body-head"><span className="rd-body-label">본문</span>
                <button className="rd-copy" onClick={() => copy("c-body", compose.body)}>{copied === "c-body" ? "복사됨 ✓" : "본문 복사"}</button>
              </div>
              <pre className="rd-body">{compose.body}</pre>
            </article>
          )}
        </section>
      </div>
    </div>
  );
}
