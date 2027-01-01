'use strict';
// Nguyên mẫu 2C. Chạy bằng file tĩnh: không gọi mạng, không mở micro, không lưu gì.

const SCREENS = { landing: 'Trang chủ', setup: 'Chuẩn bị', room: 'Phòng phỏng vấn', review: 'Xem lại' };
const STATES = { '': 'Bình thường', loading: 'Đang tải', empty: 'Trống', error: 'Lỗi', partial: 'Một phần', denied: 'Thiếu quyền micro' };
const LIMIT = 120;      // giây, RECORDING_LIMIT_SECONDS của sản phẩm
const LONG_PAUSE = 3;   // giây, WebcamTelemetry.tsx
const MIN_SPEECH = 1.5; // giây; dừng sớm hơn thì coi như chưa nghe thấy gì

const $ = (sel, root = document) => root.querySelector(sel);
const main = $('#main'), dlg = $('#dlg'), panel = $('#panel');

let lang = 'vi';
const x = (vi, en) => (lang === 'vi' ? vi : en);
const tr = (pair) => x(pair[0], pair[1]);

// ---------- Trạng thái buổi tập ----------
let S;
const fresh = () => ({ role: '', level: 'fresher', q: 0, total: 3, answered: null, mic: false, text: false, draft: '', err: '', phase: '', demo: '', at: 0, cut: Infinity });
S = fresh();
let screen = 'landing', state = '', pending = null, timer = 0, ticker = 0;

function stopClocks() { clearTimeout(timer); clearInterval(ticker); }
function later(ms, fn) { clearTimeout(timer); timer = setTimeout(fn, ms); }

// ---------- Điều hướng bằng #màn-hình/trạng-thái ----------
function go(scr, st = '', after = null) {
  pending = after;
  const hash = '#' + scr + (st ? '/' + st : '');
  if (location.hash === hash) return route();
  if (scr === screen) location.replace(hash); else location.hash = hash;
}

function route() {
  const [scr, st = ''] = location.hash.slice(1).split('/');
  const before = screen, first = !route.ran;
  route.ran = true;
  stopClocks();
  if (dlg.open) dlg.close();
  screen = scr in SCREENS ? scr : 'landing';
  state = st in STATES ? st : '';
  if (S.phase === 'listening' || S.phase === 'thinking') S.phase = 'ready';
  if (S.demo === 'listening' || S.demo === 'thinking') S.demo = '';
  const after = pending;
  pending = null;
  draw();
  if (screen === 'room' && !state) setPhase(S.next || S.phase || 'asking');
  S.next = '';
  if (screen === 'landing' && !state && S.demoNext) setDemo('listening');
  S.demoNext = false;
  if (!first) {
    const moved = before !== screen;
    if (moved) scrollTo(0, 0);
    const control = S.phase !== 'asking' && $('#act, #demo-btn', main);
    ((state && $('[data-notice]', main)) || (!moved && control) || $('h1', main)).focus({ preventScroll: moved });
  }
  if (after) later(after[0], after[1]);
}

// ---------- Lời nói mẫu ----------
const plain = (s) => s.replace(/[{}]/g, '');
const marked = (s) => s.replace(/\{(.+?)\}/g, '<mark>$1</mark>');
const clock = (sec) => Math.floor(sec / 60) + ':' + String(Math.floor(sec % 60)).padStart(2, '0');
const elapsed = () => (performance.now() - S.at) / 1000;
const script = () => (screen === 'landing' ? DEMO : QUESTIONS[S.q].said);

/** Chữ đã "nghe được" và các chỉ số nói tính tới giây t. */
function heard(said, t) {
  let text = '', fillers = 0, pauses = 0, prevEnd = 0;
  for (const [start, end, words] of said) {
    if (start - prevEnd >= LONG_PAUSE && t >= prevEnd + LONG_PAUSE) pauses++;
    if (t <= start) break;
    const all = tr(words).split(' ');
    const part = all.slice(0, Math.ceil(all.length * Math.min(1, (t - start) / (end - start)))).join(' ');
    fillers += (part.match(/\{/g) || []).length;
    text += (text ? ' ' : '') + plain(part);
    prevEnd = end;
  }
  const time = Math.min(t, said[said.length - 1][1]);
  const wpm = t >= 3 && text ? Math.round(text.split(' ').length / (time / 60)) : 0;
  return { text, fillers, pauses, wpm };
}
const whole = (said) => heard(said, Infinity);

function paceWord(wpm) {
  if (!wpm) return x('chưa đủ để tính', 'not enough yet');
  if (wpm > 140) return x('hơi nhanh', 'a bit fast');
  if (wpm < 90) return x('hơi chậm', 'a bit slow');
  return x('vừa phải', 'steady');
}

// ---------- Mảnh giao diện dùng chung ----------
const btn = (act, label, cls = '', id = '') =>
  `<button type="button" class="btn ${cls}" data-act="${act}"${id ? ` id="${id}"` : ''}>${label}</button>`;
const sample = () => `<span class="tag">${x('Dữ liệu mẫu', 'Sample data')}</span>`;

const notice = (n) => `
  <div class="notice ${n.busy ? 'busy' : ''}">
    <h2 tabindex="-1" data-notice>${n.busy ? '<span class="spin" aria-hidden="true"></span>' : ''}${n.title}</h2>
    <p>${n.body}</p>
    ${n.quote ? `<blockquote>${n.quote}</blockquote>` : ''}
    ${n.steps ? `<ol>${n.steps.map((s) => `<li>${s}</li>`).join('')}</ol>` : ''}
    ${n.acts ? `<div class="row">${n.acts.map(([a, l], i) => btn(a, l, i ? 'outline' : 'accent')).join('')}</div>` : ''}
  </div>`;

const ORB = {
  idle: () => x('Đang chờ bạn', 'Waiting for you'),
  listening: () => x('Đang nghe', 'Listening'),
  thinking: () => x('Đang xử lý', 'Thinking'),
  speaking: () => x('Invera đang hỏi', 'Invera is asking'),
};
const orb = (st) => `
  <div class="orb" data-orb="${st}">
    <canvas id="orb" aria-hidden="true"></canvas>
    <p class="orb-label">${ORB[st]()}</p>
  </div>`;

const micSteps = () => [
  x('Bấm biểu tượng ở bên trái ô địa chỉ của trình duyệt.', 'Click the icon to the left of the browser address bar.'),
  x('Chuyển mục Micro sang Cho phép.', 'Switch Microphone to Allow.'),
  x('Quay lại đây và bấm Thử lại.', 'Come back here and press Try again.'),
];
const denied = (keep) => ({
  title: x('Trình duyệt đang chặn micro', 'Your browser is blocking the microphone'),
  body: keep,
  steps: micSteps(),
  acts: [['mic-retry', x('Thử lại', 'Try again')], ['use-text', x('Trả lời bằng chữ', 'Answer by typing')]],
});

const NOTICES = {
  landing: {
    loading: () => ({ busy: true, title: x('Đang chuẩn bị bản dùng thử…', 'Getting the demo ready…'), body: x('Phần còn lại của trang vẫn dùng được trong lúc chờ.', 'You can use the rest of the page while you wait.'), acts: [['setup', x('Bỏ qua, vào luyện tập', 'Skip, start practicing')]] }),
    empty: () => ({ title: x('Chưa nghe thấy bạn nói', 'We did not hear you'), body: x('Kiểm tra micro đã cắm và chưa bị tắt tiếng, rồi nói gần micro hơn một chút.', 'Check that the microphone is plugged in and not muted, then speak a little closer.'), acts: [['demo', x('Thử lại', 'Try again')]] }),
    error: () => ({ title: x('Bản dùng thử đang không chạy được', 'The demo is not working right now'), body: x('Lỗi ở phía Invera, không phải ở micro của bạn. Buổi luyện tập vẫn mở được.', 'The problem is on our side, not your microphone. You can still start a practice session.'), acts: [['demo', x('Thử lại', 'Try again')], ['setup', x('Vào luyện tập', 'Start practicing')]] }),
    partial: () => ({ title: x('Chỉ nghe được một phần', 'We only caught part of it'), body: x('Phần sau của câu bị mất. Đây là chữ đã nhận được:', 'The end of your sentence was lost. This is what we got:'), quote: heard(DEMO, 2.6).text + '…', acts: [['demo', x('Thử lại', 'Try again')], ['setup', x('Vào luyện tập', 'Start practicing')]] }),
    denied: () => denied(x('Invera cần micro để nghe bạn nói. Bạn có thể mở lại quyền:', 'Invera needs the microphone to hear you. To turn it back on:')),
  },
  setup: {
    empty: () => ({ title: x('Chưa có vai trò nào để chọn', 'No roles to choose from yet'), body: x('Bạn vẫn luyện tập được với bộ câu hỏi chung, dùng cho mọi vị trí.', 'You can still practice with general questions that fit any role.'), acts: [['general', x('Dùng bộ câu hỏi chung', 'Use general questions')]] }),
    error: () => ({ title: x('Không thể tạo buổi phỏng vấn', 'Unable to create the session'), body: x('Lựa chọn của bạn vẫn được giữ bên dưới và chưa bị trừ lượt nào.', 'Your choices are kept below and no session was used up.'), acts: [['start', x('Thử lại', 'Try again')]] }),
    partial: () => ({ title: x('Mới có 2 trên 3 câu hỏi cho lựa chọn này', 'Only 2 of 3 questions are ready for this choice'), body: x('Bạn có thể bắt đầu với 2 câu, hoặc chọn vai trò khác để có đủ 3 câu.', 'You can start with 2 questions, or pick another role to get all 3.'), acts: [['start2', x('Bắt đầu với 2 câu', 'Start with 2 questions')], ['change-role', x('Chọn vai trò khác', 'Choose another role')]] }),
    denied: () => denied(x('Lựa chọn của bạn vẫn được giữ. Bạn có thể mở lại quyền:', 'Your choices are kept. To turn the microphone back on:')),
  },
  room: {
    loading: () => ({ busy: true, title: x('Đang chuẩn bị câu hỏi…', 'Preparing your question…'), body: x('Thường chỉ mất vài giây.', 'This usually takes a few seconds.'), acts: [['room-resume', x('Tải lại câu hỏi', 'Reload the question')]] }),
    empty: () => ({ title: x('Chưa nghe thấy câu trả lời', 'We did not hear an answer'), body: x('Câu này chưa được tính. Kiểm tra micro rồi nói lại, không vội.', 'This question does not count yet. Check your microphone and answer again, no rush.'), acts: [['room-again', x('Trả lời lại', 'Answer again')]] }),
    error: () => ({ title: x('Chưa gửi được câu trả lời', 'Your answer was not sent'), body: x('Kết nối mạng bị ngắt. Câu trả lời vẫn còn trên máy này, bạn không cần nói lại.', 'The connection dropped. Your answer is still on this device, so you do not need to repeat it.'), acts: [['room-resend', x('Gửi lại', 'Send again')]] }),
    partial: () => ({ title: x('Chỉ nhận được phần đầu câu trả lời', 'We only caught the first part of your answer'), body: x('Phần sau bị mất. Đây là chữ mẫu đã nhận được:', 'The rest was lost. This is the sample text we got:'), quote: heard(QUESTIONS[S.q].said, 9).text + '…', acts: [['room-again', x('Trả lời lại', 'Answer again')], ['room-keep', x('Giữ phần này', 'Keep this part')]] }),
    denied: () => denied(x('Các câu bạn đã trả lời vẫn được giữ. Để nói tiếp:', 'The answers you already gave are kept. To keep speaking:')),
  },
  review: {
    loading: () => ({ busy: true, title: x('Đang chấm điểm…', 'Scoring your answers…'), body: x('Thường mất khoảng 15 đến 30 giây. Câu trả lời đã được lưu, bạn rời trang rồi quay lại xem sau cũng được.', 'Usually takes about 15 to 30 seconds. Your answers are saved, so you can leave and come back later.'), acts: [['landing', x('Về trang chủ', 'Back to home')]] }),
    empty: () => ({ title: x('Chưa có câu trả lời để chấm', 'There are no answers to score'), body: x('Bạn đã kết thúc trước khi trả lời câu nào.', 'You ended the session before answering a question.'), acts: [['again', x('Bắt đầu buổi khác', 'Start another session')]] }),
    error: () => ({ title: x('Chưa chấm được buổi này', 'We could not score this session'), body: x('Câu trả lời của bạn đã được lưu. Bạn không cần làm lại buổi phỏng vấn.', 'Your answers are saved. You do not need to redo the interview.'), acts: [['rescore', x('Chấm lại', 'Score again')]] }),
  },
};

// ---------- Màn hình ----------
const VIEWS = {
  landing() {
    const listening = S.demo === 'listening', done = S.demo === 'done';
    const body = state ? notice(NOTICES.landing[state]()) : `
      ${orb(S.demo === 'done' ? 'idle' : S.demo || 'idle')}
      <p class="said" id="said">${done ? plain(tr(DEMO[0][2])) : listening ? '' : x('Nói một câu bất kỳ. Chữ sẽ hiện ra ở đây.', 'Say any sentence. The words will appear here.')}</p>
      ${done ? `<p class="small">${sample()} ${x('Bản thật sẽ hiện đúng lời bạn nói.', 'The real version will show your own words.')}</p>` : ''}
      <div class="row">
        ${listening ? btn('demo-stop', x('Dừng', 'Stop'), 'stop', 'demo-btn')
          : S.demo === 'thinking' ? btn('none', x('Đang xử lý…', 'Processing…'), 'accent off', 'demo-btn')
          : btn('demo', done ? x('Thử lần nữa', 'Try once more') : x('Thử micro', 'Try your microphone'), 'accent', 'demo-btn')}
      </div>`;
    const c = CRITERIA[3];
    return `
      <section class="hero wrap">
        <div>
          <h1 tabindex="-1">${x('Tập nói trước khi phỏng vấn thật', 'Practice out loud before the real interview')}</h1>
          <p class="lead">${x('Invera hỏi, bạn trả lời bằng giọng nói. Sau buổi tập, bạn thấy điểm theo từng tiêu chí, kèm đúng câu mình đã nói.', 'Invera asks, you answer out loud. Afterwards you see a score for each criterion, next to the exact words you said.')}</p>
          <div class="row">${btn('setup', x('Bắt đầu luyện tập', 'Start practicing'), 'primary xl', 'cta')}</div>
          <p class="small">${x('Một buổi có 3 câu hỏi, khoảng 5 phút.', 'One session has 3 questions and takes about 5 minutes.')}</p>
        </div>
        <section class="stage" aria-labelledby="demo-t">
          <h2 id="demo-t" class="stage-t">${x('Dùng thử micro', 'Try your microphone')}</h2>
          ${body}
        </section>
      </section>
      <section class="wrap split">
        <div>
          <h2>${x('Một buổi tập có ba bước', 'A session has three steps')}</h2>
          <ol class="steps">
            <li><strong>${x('Chuẩn bị', 'Prepare')}</strong> ${x('Chọn vai trò và cấp độ bạn sắp phỏng vấn.', 'Choose the role and level you are interviewing for.')}</li>
            <li><strong>${x('Luyện tập', 'Practice')}</strong> ${x('Nghe câu hỏi và nói câu trả lời. Chữ hiện ra trong lúc bạn nói.', 'Hear the question and say your answer. Words appear as you speak.')}</li>
            <li><strong>${x('Xem lại', 'Review')}</strong> ${x('Xem điểm, câu trích và những chỗ bạn ngừng lâu.', 'See your scores, quotes, and where you paused for long.')}</li>
          </ol>
        </div>
        <div>
          <h2>${x('Điểm nào cũng kèm câu bạn đã nói', 'Every score comes with your own words')}</h2>
          <div class="card">${criterion(c, false)}<p class="small">${sample()}</p></div>
        </div>
      </section>
      <section class="wrap voice">
        <h2>${x('Giọng nói của bạn đi đâu?', 'Where does your voice go?')}</h2>
        <p>${x('Nếu máy đủ khoẻ, âm thanh được xử lý ngay trên máy bạn. Nếu không, âm thanh được gửi lên máy chủ Invera và trang sẽ báo trước. Trong cả hai trường hợp, phần chữ của câu trả lời được gửi tới máy chủ và một dịch vụ AI bên ngoài để chấm điểm.', 'If your device is fast enough, audio is processed on it. If not, audio is sent to the Invera server and the page tells you first. In both cases, the text of your answers is sent to our server and an outside AI service for scoring.')}</p>
        <div class="row">${btn('setup', x('Bắt đầu luyện tập', 'Start practicing'), 'primary xl', 'cta2')}</div>
      </section>`;
  },

  setup() {
    const head = `<h1 tabindex="-1">${x('Chuẩn bị buổi phỏng vấn', 'Set up your interview')}</h1>`;
    if (state === 'loading') return `<div class="wrap narrow">${head}
      <div class="notice busy"><h2 tabindex="-1" data-notice><span class="spin" aria-hidden="true"></span>${x('Đang tải danh sách vai trò…', 'Loading roles…')}</h2>
      <div class="skel" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
      <div class="row">${btn('setup-resume', x('Tải lại danh sách', 'Reload the list'), 'outline')}</div></div></div>`;
    const radios = (name, list, cur) => `<div class="radios">${list.map(([id, label, desc]) => `
      <label class="pick"><input type="radio" name="${name}" id="${name}-${id}" value="${id}"${cur === id ? ' checked' : ''}${name === 'role' && S.err ? ' aria-describedby="role-err"' : ''}>
      <span>${tr(label)}${desc ? `<small>${tr(desc)}</small>` : ''}</span></label>`).join('')}</div>`;
    return `<div class="wrap narrow">${head}
      ${state ? notice(NOTICES.setup[state]()) : ''}
      ${state === 'empty' ? '' : `
      <fieldset><legend>${x('Chọn vai trò mục tiêu', 'Choose your target role')}</legend>
        ${S.err ? `<p class="err" id="role-err">${x('Chọn một vai trò để bắt đầu.', 'Choose a role to start.')}</p>` : ''}
        ${radios('role', ROLES, S.role)}</fieldset>
      <fieldset><legend>${x('Chọn cấp độ kinh nghiệm', 'Select experience level')}</legend>${radios('level', LEVELS, S.level)}</fieldset>
      <div class="startbar">
        <p>${x('3 câu hỏi, mỗi câu trả lời tối đa 2 phút. ', '3 questions, up to 2 minutes per answer. ')}${S.text ? x('Bạn sẽ trả lời bằng chữ.', 'You will answer by typing.') : S.mic ? x('Micro đã được cho phép.', 'Your microphone is already allowed.') : x('Trình duyệt sẽ hỏi quyền dùng micro.', 'Your browser will ask to use the microphone.')}</p>
        ${btn('start', x('Bắt đầu phỏng vấn', 'Start interview'), 'primary xl', 'start')}
      </div>`}
    </div>`;
  },

  room() {
    const q = QUESTIONS[S.q], p = S.phase || 'asking', last = S.q === S.total - 1;
    const orbState = { asking: 'speaking', ready: 'idle', listening: 'listening', thinking: 'thinking', saved: 'idle' }[p];
    const act = p === 'listening' ? btn('stop', x('Dừng và lưu', 'Stop and save'), 'stop xl', 'act')
      : p === 'thinking' ? btn('none', x('Đang lưu câu trả lời…', 'Saving your answer…'), 'accent xl off', 'act')
      : p === 'saved' ? btn('next', last ? x('Xem kết quả', 'See results') : x('Câu tiếp theo', 'Next question'), 'accent xl', 'act')
      : S.text ? btn('submit', x('Nộp câu trả lời', 'Submit answer'), 'accent xl', 'act')
      : btn('record', x('Bắt đầu trả lời', 'Start answering'), 'accent xl', 'act');
    const hint = {
      asking: x('Bản thử không phát tiếng. Bạn đọc câu hỏi ở trên.', 'This prototype has no sound. Read the question above.'),
      ready: S.text ? x('Gõ câu trả lời của bạn rồi nộp.', 'Type your answer, then submit it.') : x('Sẵn sàng thì bấm nút và nói thành tiếng.', 'When you are ready, press the button and speak out loud.'),
      listening: x('Cứ nói tự nhiên. Xong thì bấm Dừng và lưu.', 'Speak naturally. Press Stop and save when you are done.'),
      thinking: x('Chờ một chút.', 'One moment.'),
      saved: last ? x('Đã lưu câu cuối.', 'Last answer saved.') : x(`Đã lưu câu ${S.q + 1}.`, `Answer ${S.q + 1} saved.`),
    }[p];
    const m = p === 'saved' && !S.text ? heard(q.said, S.cut) : { text: '', fillers: 0, pauses: 0, wpm: 0 };
    const side = S.text ? `
      <label for="typed"><strong>${x('Câu trả lời của bạn', 'Your answer')}</strong></label>
      <textarea id="typed" rows="8" ${p === 'thinking' || p === 'saved' ? 'readonly' : ''} aria-describedby="typed-err"></textarea>
      <p class="err" id="typed-err">${S.err ? x('Viết ít nhất một câu trước khi nộp.', 'Write at least one sentence before submitting.') : ''}</p>
      <p class="small">${x('Khi trả lời bằng chữ thì không có chỉ số nói.', 'Speaking indicators are not available when you type.')}</p>` : `
      <div class="between"><h2>${x('Lời bạn nói', 'What you said')}</h2><span class="tag">${x('Chữ mẫu', 'Sample text')}</span></div>
      <p class="said" id="said">${m.text || `<span class="muted">${x('Chữ sẽ hiện ra ở đây khi bạn nói. Trong bản thử, đây là chữ soạn sẵn.', 'Words appear here as you speak. In this prototype they are pre-written.')}</span>`}</p>
    <p class="small" id="more" hidden>${x('Chữ mẫu tới đây là hết. Bạn cứ nói tiếp cho xong ý.', 'The sample text ends here. Keep talking until you finish.')}</p>
      <dl class="meters" id="meters">${meters(m)}</dl>`;
    return `<div class="wrap room">
      <div class="bar">
        <div><h1 tabindex="-1" class="bar-t">${x('Câu', 'Question')} ${S.q + 1} / ${S.total}</h1>
        <progress max="${S.total}" value="${S.answered ? S.answered.size : 0}" aria-label="${x('Số câu đã trả lời', 'Questions answered')}"></progress></div>
        ${btn('end', x('Kết thúc', 'End'), 'outline', 'end')}
      </div>
      <div class="cols">
        <section class="stage">
          ${state === 'loading' ? '' : `<p class="question">${tr(q.text)}</p>`}
          ${state ? notice(NOTICES.room[state]()) : `${orb(orbState)}
          <p class="hint">${hint}${p === 'listening' ? ` <span id="time" class="num">0:00 / ${clock(LIMIT)}</span>` : ''}</p>
          <div class="row">${act}</div>`}
        </section>
        ${state ? '' : `<section class="card side">${side}</section>`}
      </div></div>`;
  },

  review() {
    if (NOTICES.review[state]) return `<div class="wrap narrow"><h1 tabindex="-1">${x('Xem lại buổi phỏng vấn', 'Review your interview')}</h1>${notice(NOTICES.review[state]())}</div>`;
    const typed = S.text || state === 'denied';
    const early = S.answered && S.answered.size < S.total;
    let done = [...(S.answered && S.answered.size ? S.answered : QUESTIONS.keys())].filter((i) => i < S.total).sort();
    if (state === 'partial' && done.length === S.total) done = done.slice(0, -1);
    const has = new Set(done);
    const avg = (done.reduce((s, i) => s + QUESTIONS[i].score, 0) / done.length).toFixed(1);
    const all = done.map((i) => whole(QUESTIONS[i].said));
    const sum = (k) => all.reduce((s, m) => s + m[k], 0);
    const speech = { wpm: Math.round(sum('wpm') / all.length), pauses: sum('pauses'), fillers: sum('fillers'), text: 'x' };
    return `<div class="wrap">
      <div class="between"><h1 tabindex="-1">${x('Xem lại buổi phỏng vấn', 'Review your interview')}</h1>${sample()}</div>
      ${has.size < S.total ? notice({
        title: x(`Mới chấm ${done.length} trên ${S.total} câu`, `${done.length} of ${S.total} answers scored`),
        body: early ? x('Bạn kết thúc sớm nên các câu còn lại không có điểm. Điểm bên dưới chỉ tính từ câu đã trả lời.', 'You ended early, so the remaining questions have no score. The score below only covers the answers you gave.')
          : x('Câu còn lại đang được chấm. Điểm bên dưới là tạm tính.', 'The remaining answer is still being scored. The score below is provisional.'),
        acts: early ? null : [['review-done', x('Kiểm tra lại', 'Check again')]] }) : ''}
      <section class="summary">
        <p class="score"><span>${has.size < S.total ? x('Điểm tạm tính', 'Provisional score') : x('Điểm trung bình', 'Average score')}</span><b class="num">${avg}</b><span>/ 10</span></p>
        <div><h2>${x('Lần tới, tập trung vào một việc', 'Focus on one thing next time')}</h2>
        <p>${x('Kể kết quả bằng một con số. Ví dụ: trễ mấy ngày, nhanh hơn bao nhiêu, mấy người dùng.', 'Describe your result with a number. For example: how many days late, how much faster, how many users.')}</p></div>
      </section>
      <div class="cols rev">
        <section>
          <h2>${x('Điểm theo tiêu chí', 'Scores by criterion')}</h2>
          <ul class="crits">${CRITERIA.map((c) => `<li>${criterion(c, true, has.has(c.ev[0]), typed)}</li>`).join('')}</ul>
          <details><summary>${x('Điểm được tính thế nào?', 'How is the score calculated?')}</summary>
            <p>${x('Mỗi tiêu chí được chấm từ 1 đến 5, nhân với trọng số, rồi quy ra thang 10. Điểm do AI chấm, dùng để luyện tập, không phải đánh giá của nhà tuyển dụng.', 'Each criterion is scored from 1 to 5, multiplied by its weight, then converted to a 10-point scale. Scores come from AI and are for practice, not an employer\'s assessment.')}</p></details>
        </section>
        <section>
          <h2>${x('Cách bạn nói', 'How you spoke')}</h2>
          ${typed ? `<p>${x('Buổi này bạn trả lời bằng chữ nên không có tốc độ nói, quãng ngừng và từ đệm.', 'You typed your answers, so there is no pace, pause or filler-word data.')}</p>` : `<dl class="meters">${meters(speech)}</dl>`}
          <h2>${x('Dòng thời gian', 'Timeline')}</h2>
          ${Array.from({ length: S.total }, (_, i) => timeline(i, has.has(i), typed)).join('')}
        </section>
      </div>
      <div class="row end">${btn('again', x('Luyện tập lại', 'Practice again'), 'primary xl')}${btn('landing', x('Về trang chủ', 'Back to home'), 'outline xl')}</div>
    </div>`;
  },
};

function meters(m) {
  const item = (k, v, note) => `<div><dt>${k}</dt><dd><b class="num">${v}</b> <span>${note}</span></dd></div>`;
  return item(x('Tốc độ nói', 'Pace'), m.wpm || '–', m.wpm ? `${x('từ/phút', 'words/min')}, ${paceWord(m.wpm)}` : paceWord(0))
    + item(x('Ngừng trên 3 giây', 'Pauses over 3 s'), m.text ? m.pauses : '–', m.text ? x('lần', m.pauses === 1 ? 'time' : 'times') : '')
    + item(x('Từ đệm', 'Filler words'), m.text ? m.fillers : '–', m.text ? x('như “ờ”, “thì là”', 'like “um”') : '');
}

const spot = (qi, si, typed) => x(`Câu ${qi + 1}, `, `Question ${qi + 1}, `) + (typed ? x(`đoạn ${si + 1}`, `part ${si + 1}`) : clock(QUESTIONS[qi].said[si][0]));

function criterion(c, link, ok = true, typed = false) {
  const [qi, si] = c.ev;
  return `
    <div class="between"><h3>${tr(c.name)} ${link ? `<small>${x('trọng số', 'weight')} ${c.w}%</small>` : ''}</h3>
      <span class="pts num">${ok ? `${c.score}/5` : x('Chưa có điểm', 'No score yet')}</span></div>
    ${ok ? `<div class="pips" aria-hidden="true">${[1, 2, 3, 4, 5].map((n) => `<i${n <= c.score ? ' class="on"' : ''}></i>`).join('')}</div>
    <blockquote>“${plain(tr(QUESTIONS[qi].said[si][2]))}”</blockquote>
    ${link ? `<button type="button" class="jump" data-act="jump" data-to="m${qi}-${si}">${x('Xem trong dòng thời gian:', 'See in timeline:')} ${spot(qi, si, typed)}</button>` : ''}
    <p>${tr(c.why)}</p>` : `<p>${x('Chưa đủ câu trả lời để chấm tiêu chí này.', 'Not enough answers to score this criterion.')}</p>`}`;
}

function timeline(qi, ok, typed) {
  const { text, said, score } = QUESTIONS[qi], total = said[said.length - 1][1];
  const rows = said.map(([start, , words, note], si) => {
    const gap = si ? start - said[si - 1][1] : 0;
    return (!typed && gap >= LONG_PAUSE ? `<li class="gap"><span class="num">${clock(said[si - 1][1])}</span><span>${x(`Ngừng ${gap} giây`, `${gap}-second pause`)}</span></li>` : '')
      + `<li id="m${qi}-${si}" tabindex="-1"><span class="num">${typed ? si + 1 : clock(start)}</span><span>${typed ? plain(tr(words)) : marked(tr(words))}${note ? `<em>${tr(note)}</em>` : ''}</span></li>`;
  }).join('');
  const track = said.map(([a, b]) => `<i style="left:${a / total * 100}%;width:${(b - a) / total * 100}%"></i>`).join('');
  return `<details class="q" id="q${qi}"${qi === 0 && ok ? ' open' : ''}>
    <summary><span>${x('Câu', 'Question')} ${qi + 1}. ${tr(text)}</span><b class="num">${ok ? score.toFixed(1) : x('Chưa có điểm', 'No score yet')}</b></summary>
    ${ok ? `${typed ? '' : `<div class="track" aria-hidden="true">${track}</div>`}<ol class="moments">${rows}</ol>` : `<p>${x('Câu này chưa có câu trả lời đã chấm.', 'This question has no scored answer yet.')}</p>`}
  </details>`;
}

// ---------- Vẽ lại ----------
let wantFocus = '';
function draw() {
  const had = document.activeElement && main.contains(document.activeElement) ? document.activeElement.id : '';
  document.documentElement.lang = lang;
  document.title = x({ landing: 'Invera', setup: 'Chuẩn bị', room: 'Phòng phỏng vấn', review: 'Xem lại' }[screen], { landing: 'Invera', setup: 'Set up', room: 'Interview room', review: 'Review' }[screen]) + x(' (nguyên mẫu)', ' (prototype)');
  $('#ribbon').textContent = x('Nguyên mẫu để thử. Trang này chưa nghe được bạn: chữ, điểm và nhận xét là dữ liệu mẫu.', 'Test prototype. This page cannot hear you yet: the words, scores and comments are sample data.');
  const l = $('#lang');
  l.textContent = x('English', 'Tiếng Việt');
  l.lang = x('en', 'vi');
  main.innerHTML = VIEWS[screen]();
  const typed = $('#typed');
  if (typed) typed.value = S.draft;
  if (had) $('#' + had)?.focus({ preventScroll: true });
  drawPanel();
  startOrb();
}

function say(text) { $('#live').textContent = text; }

// ---------- Phòng phỏng vấn và khối dùng thử ----------
function setPhase(p) {
  stopClocks();
  S.phase = p;
  if (p === 'listening') S.at = performance.now();
  draw();
  if (p === 'asking') { say(ORB.speaking()); later(3500, () => setPhase('ready')); }
  if (p === 'ready') say(ORB.idle());
  if (p === 'listening') { say(ORB.listening()); ticker = setInterval(tick, 200); }
  if (p === 'thinking') { say(ORB.thinking()); later(1800, saveAnswer); }
}

function saveAnswer() {
  (S.answered ||= new Set()).add(S.q);
  setPhase('saved');
  say($('.hint').textContent);
}

function setDemo(p) {
  stopClocks();
  S.demo = p;
  if (p === 'listening') { S.at = performance.now(); ticker = setInterval(tick, 200); }
  draw();
  if (p === 'listening' || p === 'thinking') say(ORB[p]());
  if (p === 'thinking') later(1200, () => setDemo('done'));
  if (p === 'done') say(plain(tr(DEMO[0][2])));
}

function tick() {
  const t = elapsed(), m = heard(script(), t);
  if (m.text) $('#said').textContent = m.text;
  if (screen === 'landing') { if (t > 9) setDemo('thinking'); return; }
  $('#time').textContent = `${clock(t)} / ${clock(LIMIT)}`;
  $('#meters').innerHTML = meters(m);
  $('#more').hidden = t <= script().at(-1)[1];
  if (t >= LIMIT) { S.cut = Infinity; setPhase('thinking'); }
}

function dialog(html) { dlg.innerHTML = html; dlg.showModal(); }

let onAllow = null, onBlock = null;
function askMic(allow, block) {
  onAllow = allow; onBlock = block;
  dialog(`<h2 id="dlg-t">${x('Invera muốn dùng micro của bạn', 'Invera wants to use your microphone')}</h2>
    <p>${x('Đây là hộp thoại mô phỏng. Nguyên mẫu không mở micro thật.', 'This is a simulated prompt. The prototype does not open your real microphone.')}</p>
    <div class="row">${btn('mic-allow', x('Cho phép', 'Allow'), 'primary')}${btn('mic-block', x('Chặn', 'Block'), 'outline')}</div>`);
}

const runDemo = () => go('landing', 'loading', [1200, () => { S.demoNext = true; go('landing'); }]);
function enterRoom() {
  Object.assign(S, { q: 0, answered: new Set(), phase: '', draft: '', err: '' });
  go('room', 'loading', [1200, () => go('room')]);
}
function start() {
  if (!S.role) {
    S.err = 'role';
    draw();
    say(x('Chọn một vai trò để bắt đầu.', 'Choose a role to start.'));
    return $('input[name=role]')?.focus();
  }
  if (S.mic || S.text) return enterRoom();
  askMic(() => { S.mic = true; enterRoom(); }, () => go('setup', 'denied'));
}
function finish() {
  const n = S.answered ? S.answered.size : 0;
  if (!n) return go('review', 'empty');
  go('review', 'loading', [2500, () => go('review', n < S.total ? 'partial' : '')]);
}

// ---------- Hành động của nút ----------
const ACTS = {
  none() {},
  lang() { lang = x('en', 'vi'); draw(); },
  landing() { S.demo = ''; go('landing'); },
  setup() { S.err = ''; go('setup'); },
  'setup-resume': () => go('setup'),
  'change-role': () => go('setup'),
  start() { S.total = 3; start(); },
  start2() { S.total = 2; start(); },
  general() { S.role = 'general'; S.total = 3; start(); },
  demo() { if (S.mic) return runDemo(); askMic(() => { S.mic = true; runDemo(); }, () => go('landing', 'denied')); },
  'demo-stop'() { const t = elapsed(); if (t < 0.4) return; if (t < MIN_SPEECH) go('landing', 'empty'); else setDemo('thinking'); },
  'mic-allow'() { dlg.close(); onAllow(); },
  'mic-block'() { dlg.close(); S.mic = false; onBlock(); },
  'mic-retry'() {
    if (screen === 'setup') return start();
    askMic(() => { S.mic = true; if (screen === 'landing') runDemo(); else { S.next = 'ready'; go('room'); } }, () => go(screen, 'denied'));
  },
  'use-text'() {
    S.text = true;
    if (screen === 'room') { S.next = 'ready'; return go('room'); }
    if (screen === 'setup') return start();
    go('setup');
  },
  record: () => setPhase('listening'),
  stop() { const t = elapsed(); if (t < 0.4) return; if (t < MIN_SPEECH) return go('room', 'empty'); S.cut = t; setPhase('thinking'); },
  submit() {
    S.err = S.draft.trim() ? '' : 'typed';
    if (S.err) { draw(); return $('#typed').focus(); }
    setPhase('thinking');
  },
  next() { if (S.q >= S.total - 1) return finish(); S.q++; S.draft = ''; setPhase('asking'); $('h1', main).focus(); scrollTo(0, 0); },
  'room-resume': () => go('room'),
  'room-again'() { S.next = 'ready'; go('room'); },
  'room-resend'() { S.cut = Infinity; S.next = 'thinking'; go('room'); },
  'room-keep'() { S.cut = 9; S.next = 'thinking'; go('room'); },
  end: () => dialog(`<h2 id="dlg-t">${x('Kết thúc buổi phỏng vấn?', 'End this interview?')}</h2>
    <p>${x('Những câu đã trả lời vẫn được chấm. Những câu chưa làm sẽ không có điểm.', 'The answers you gave will still be scored. Unanswered questions will have no score.')}</p>
    <div class="row">${btn('dlg-close', x('Làm tiếp', 'Keep going'), 'primary')}${btn('end-yes', x('Kết thúc', 'End interview'), 'outline')}</div>`),
  'dlg-close': () => dlg.close(),
  'end-yes'() { dlg.close(); finish(); },
  rescore: () => go('review', 'loading', [2500, () => go('review')]),
  'review-done': () => go('review'),
  again() { S = { ...fresh(), role: S.role === 'general' ? '' : S.role, level: S.level, mic: S.mic }; go('setup'); },
  jump(el) {
    const row = document.getElementById(el.dataset.to);
    row.closest('details').open = true;
    row.scrollIntoView({ block: 'center', behavior: still.matches ? 'auto' : 'smooth' });
    row.focus({ preventScroll: true });
  },
  'p-close': () => togglePanel(false),
  'p-reset'() { S = fresh(); lang = 'vi'; go('landing'); },
  'p-screen'(el) { S.phase = ''; S.demo = ''; S.q = 0; if (el.dataset.to === 'review') S.answered = null; go(el.dataset.to); },
  'p-state': (el) => go(screen, el.dataset.to),
};

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (el) ACTS[el.dataset.act](el);
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'typed') S.draft = e.target.value;
  if (e.target.name === 'role') { S.role = e.target.value; if (S.err) { S.err = ''; draw(); } }
  if (e.target.name === 'level') S.level = e.target.value;
});

// ---------- Bảng người điều phối (F2) ----------
let panelFrom = null;
function togglePanel(open) {
  if (open) panelFrom = document.activeElement;
  panel.hidden = !open;
  drawPanel();
  if (open) $('button', panel).focus();
  else if (panelFrom && panelFrom.isConnected) panelFrom.focus();
}
function drawPanel() {
  if (panel.hidden) return;
  const i = [...panel.querySelectorAll('button')].indexOf(document.activeElement);
  const group = (act, list, cur) => Object.entries(list).map(([id, name]) =>
    `<button type="button" class="btn outline" data-act="${act}" data-to="${id}" aria-pressed="${cur === id}">${name}</button>`).join('');
  panel.innerHTML = `<h2>Người điều phối</h2>
    <p>Màn hình</p><div class="grid">${group('p-screen', SCREENS, screen)}</div>
    <p>Trạng thái của màn hình này</p><div class="grid">${group('p-state', STATES, state)}</div>
    <div class="grid">${btn('p-reset', 'Làm lại từ đầu', 'outline')}${btn('p-close', 'Đóng (F2)', 'outline')}</div>`;
  if (i >= 0) panel.querySelectorAll('button')[i].focus();
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'F2') { e.preventDefault(); togglePanel(panel.hidden); }
  if (e.key === 'Escape' && !panel.hidden && !dlg.open) togglePanel(false);
});

// ---------- Khối cầu ----------
const still = matchMedia('(prefers-reduced-motion: reduce)');
let raf = 0, level = 0;
still.addEventListener('change', startOrb);

function startOrb() {
  if (raf || still.matches || !$('#orb')) return;
  raf = requestAnimationFrame(paint);
}

/** Âm lượng giả: theo lời mẫu khi nghe, theo nhịp cố định khi hỏi. */
function loudness(st, now) {
  const wave = 0.55 + 0.25 * Math.sin(now / 90) + 0.2 * Math.sin(now / 37);
  if (st === 'speaking') return wave;
  if (st !== 'listening') return 0;
  const t = elapsed();
  // Hết chữ mẫu thì khối cầu vẫn phản ứng, để người thử không tưởng trang bị treo.
  return t > script().at(-1)[1] || script().some(([a, b]) => t >= a && t <= b) ? wave : 0.04;
}

function paint(now) {
  raf = 0;
  const cv = $('#orb');
  if (!cv || still.matches) return;
  raf = requestAnimationFrame(paint);
  const box = cv.getBoundingClientRect();
  if (!box.width || box.bottom < 0 || box.top > innerHeight) return;
  const dpr = Math.min(devicePixelRatio || 1, 2), size = Math.round(box.width * dpr);
  if (cv.width !== size) cv.width = cv.height = size;
  const g = cv.getContext('2d'), st = cv.parentElement.dataset.orb, c = size / 2, s = now / 1000;
  level += (loudness(st, now) - level) * 0.18;
  g.clearRect(0, 0, size, size);

  const base = size * (st === 'thinking' ? 0.2 : 0.27);
  const ring = (r, a, w) => { g.beginPath(); g.arc(c, c, r, 0, 7); g.strokeStyle = `hsl(172 66% 60% / ${a})`; g.lineWidth = w * dpr; g.stroke(); };

  if (st === 'speaking') for (let i = 0; i < 3; i++) { const k = (s * 0.45 + i / 3) % 1; ring(base + k * size * 0.2, (1 - k) * 0.7, 2); }
  if (st === 'listening') ring(base + size * (0.05 + level * 0.14), 0.35 + level * 0.5, 2 + level * 5);
  if (st === 'thinking') for (let i = 0; i < 3; i++) {
    const a = s * 2.4 + i * 2.1;
    g.beginPath(); g.arc(c + Math.cos(a) * size * 0.32, c + Math.sin(a) * size * 0.32, size * 0.028, 0, 7);
    g.fillStyle = 'hsl(172 66% 70%)'; g.fill();
  }

  const swell = { idle: 0.03 * Math.sin(s * 1.3), listening: level * 0.14, thinking: 0.03 * Math.sin(s * 5), speaking: level * 0.06 }[st];
  const rough = { idle: 0.012, listening: 0.02 + level * 0.1, thinking: 0.01, speaking: 0.02 }[st];
  g.beginPath();
  for (let i = 0; i <= 90; i++) {
    const a = i / 90 * Math.PI * 2;
    const r = base * (1 + swell + rough * (Math.sin(a * 3 + s * 2.1) + 0.6 * Math.sin(a * 5 - s * 3.2)));
    g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r);
  }
  const fill = g.createRadialGradient(c - base * 0.35, c - base * 0.45, base * 0.1, c, c, base * 1.25);
  fill.addColorStop(0, 'hsl(172 70% 82%)');
  fill.addColorStop(0.45, 'hsl(172 66% 45%)');
  fill.addColorStop(1, 'hsl(199 70% 26%)');
  g.globalAlpha = st === 'idle' ? 0.72 : 1;
  g.fillStyle = fill;
  g.fill();
  g.globalAlpha = 1;
}

addEventListener('hashchange', route);
route();
