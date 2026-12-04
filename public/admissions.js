const statusLabels = { new: 'New', contacted: 'Contacted', closed: 'Closed' };
const nextStatus = { new: ['contacted', 'closed'], contacted: ['new', 'closed'], closed: ['new'] };
const starters = [
  'Which course should I take if I’m new to web development?',
  'What will I learn in Practical data analytics?',
  'How do I enroll and track my progress?'
];
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export function setupAdmissions({ main, request, escapeHtml: e, heading, route, announce, courses, student, refreshIdentity }) {
  const chat = [];
  let pending = false;
  let chatError = '';
  let chatDraft = '';
  let inquiry;
  let inquiryPending = false;
  let loginMessage = '';
  let adminFilter = { q: '', status: '', page: 1 };
  let adminRequest = 0;
  let adminBusy = false;
  let studentBusy = false;
  const date = value => dateFormat.format(new Date(value));
  const courseName = id => courses().find(item => item.id === id)?.title || 'Undecided';
  const shortId = id => id.slice(0, 8).toUpperCase();

  function chatMessages() {
    if (!chat.length) return `<div class="chat-intro"><div class="stat-icon violet" aria-hidden="true">✦</div><h2>Find a course that fits</h2><p>Ask about course topics, skill levels, lessons, and enrollment.</p></div>`;
    return chat.map(message => `<div class="chat-turn ${message.role}"><strong>${message.role === 'user' ? 'You' : 'CourseFlow assistant'}</strong><p>${e(message.content)}</p>
      ${message.sources?.length ? `<div class="source-links">${message.sources.map(item => `<a href="#course/${e(item.id)}">${e(item.title)}</a>`).join('')}</div>` : ''}</div>`).join('');
  }

  function assistantPage() {
    return `${heading('AI course assistant', 'Compare courses, explore the lessons, or get help choosing where to start.', 'Course guidance')}
      <div class="admissions-grid"><section class="panel chat-panel" aria-label="Course assistant chat">
      <div class="chat-head"><div class="stat-icon violet" aria-hidden="true">✦</div><div><h2>CourseFlow assistant</h2><p>Uses the CourseFlow catalog</p></div><button type="button" class="text-button" data-admission-action="clear-chat" ${pending || !chat.length ? 'disabled' : ''}>Clear chat</button></div>
      <div id="chat-messages" class="chat-messages" role="log" aria-live="polite" aria-label="Conversation">${chatMessages()}</div>
      <div class="chat-composer"><form data-admission-form="chat"><label for="question">Your question</label><div class="chat-form"><textarea name="question" id="question" rows="2" required maxlength="600" placeholder="What would you like to know?">${e(chatDraft)}</textarea><button class="button primary" ${pending ? 'disabled' : ''}>Send</button></div></form>
      <p class="form-feedback ${chatError ? 'error' : ''}" id="chat-status" role="status">${pending ? 'Looking through the course catalog…' : e(chatError)}</p></div></section>
      <div class="admissions-side"><section class="panel admissions-panel"><h2>Suggested questions</h2><div class="prompt-list">${starters.map((question, index) => `<button type="button" data-prompt="${index}">${e(question)}</button>`).join('')}</div></section>
      <section class="panel admissions-panel"><h2>Prefer a reply from the team?</h2><p>Leave your contact details in the guidance form. Keep personal information out of the chat.</p><a class="button secondary" href="#guidance/assistant">Request guidance</a></section></div></div>`;
  }

  function guidancePage(source, initialCourse) {
    const channel = ['assistant', 'course'].includes(source) ? source : 'guidance';
    if (!inquiry || inquiry.channel !== channel || inquiry.initialCourse !== initialCourse) {
      inquiry = { channel, initialCourse, id: crypto.randomUUID(), draft: {}, reference: '' };
    }
    const { draft, reference } = inquiry;
    const selected = draft.course ?? initialCourse;
    return `${heading('Request course guidance', 'Tell the admissions team what you’d like to learn.', 'Course guidance')}
      <div class="admissions-grid"><section class="panel admissions-panel inquiry-form">
      ${reference ? `<div class="receipt"><div class="stat-icon green" aria-hidden="true">✓</div><h2>Inquiry received</h2><p>Your request is in the admissions follow-up queue.</p><p class="receipt-reference">Reference <strong>${shortId(reference)}</strong></p><div class="button-row"><a class="button primary" href="#catalog">Browse courses</a><button type="button" class="button secondary" data-admission-action="new-inquiry">Send another inquiry</button></div></div>` : `
      <h2>Your details</h2><form data-admission-form="inquiry" class="form-stack">
      <div class="form-row"><div class="form-field"><label for="lead-name">Full name</label><input id="lead-name" name="name" maxlength="100" minlength="2" required autocomplete="name" value="${e(draft.name || '')}"></div>
      <div class="form-field"><label for="lead-email">Email address</label><input id="lead-email" name="email" type="email" maxlength="254" required autocomplete="email" value="${e(draft.email || '')}"></div></div>
      <div class="form-field"><label for="lead-course">Course interest</label><select id="lead-course" name="course"><option value="">Not sure yet</option>${courses().map(course => `<option value="${e(course.id)}" ${course.id === selected ? 'selected' : ''}>${e(course.title)}</option>`).join('')}</select></div>
      <div class="form-field"><label for="lead-message">What would you like help with? <small>Optional</small></label><textarea id="lead-message" name="message" rows="4" maxlength="1000" placeholder="Share your learning goal or question">${e(draft.message || '')}</textarea></div>
      <label class="check-label"><input type="checkbox" name="consent" required ${draft.consent ? 'checked' : ''}> I agree that CourseFlow can use these details to follow up on this inquiry.</label>
      <div class="button-row"><button class="button primary" ${inquiryPending ? 'disabled' : ''}>Send inquiry</button><p class="form-feedback" role="status"></p></div></form>`}</section>
      <div class="admissions-side"><section class="panel admissions-panel"><h2>What happens next?</h2><ol class="followup-list"><li>CourseFlow gives you an inquiry reference.</li><li>The team sees your request in its follow-up queue.</li><li>You can keep browsing courses while you wait.</li></ol></section><section class="panel admissions-panel"><h2>Just comparing courses?</h2><p>The AI assistant can explain the available courses and help you choose where to start.</p><a class="button secondary" href="#assistant">Ask the assistant</a></section></div></div>`;
  }

  function adminPage() {
    return `${heading('Admissions dashboard', 'Review course inquiries and manage follow-up.', 'Team workspace')}<div id="admin-content"><p role="status">Checking admin access…</p></div>`;
  }

  function signInLayout(purpose, content) {
    return `<div class="sign-in-layout">
      <div class="sign-in-brand-panel">
        <a href="#dashboard" class="brand"><span class="brand-mark" aria-hidden="true"><i></i></span>CourseFlow<span class="brand-dot">.</span></a>
        <div class="sign-in-visual" aria-hidden="true">
          <div class="sign-in-orbit"></div><div class="sign-in-orbit sign-in-orbit-inner"></div>
          <div class="sign-in-illustration">
            <div class="sign-in-sheet sign-in-sheet-back"></div>
            <div class="sign-in-sheet sign-in-sheet-front"><i></i><i></i><i></i><i></i></div>
            <span class="sign-in-spark sign-in-spark-top">✦</span>
            <span class="sign-in-spark sign-in-spark-bottom">✧</span>
            <div class="sign-in-check">✓</div>
          </div>
        </div>
        <p class="sign-in-purpose">${purpose}</p>
      </div>
      <section class="sign-in-content" aria-labelledby="sign-in-heading">
        ${content}
      </section>
    </div>`;
  }

  function passwordField({ id, name, label, mode, hint = '', min = '', max }) {
    return `<div class="form-field"><label for="${id}">${label}</label>
      <div class="sign-in-code"><input id="${id}" name="${name}" type="password" required ${min ? `minlength="${min}"` : ''} maxlength="${max}" autocomplete="${mode}" aria-describedby="sign-in-status${hint ? ' password-hint' : ''}">
        <button type="button" data-admission-action="toggle-code" aria-controls="${id}" aria-label="Show ${label.toLowerCase()}">Show</button>
      </div>${hint ? `<p class="password-hint" id="password-hint">${hint}</p>` : ''}</div>`;
  }

  function rolePage() {
    return signInLayout('Pick up where you left off in CourseFlow.', `<h1 id="sign-in-heading">Sign in to CourseFlow</h1>
      <p class="sign-in-intro">Choose how you’d like to sign in.</p>
      <div class="sign-in-roles">
        <a class="sign-in-role" href="${student() ? '#learning' : '#login/student'}"><span class="stat-icon violet" aria-hidden="true">▷</span><span><strong>Student</strong><small>Take courses and save your progress</small></span><span class="sign-in-role-arrow" aria-hidden="true">→</span></a>
        <a class="sign-in-role" href="#admin"><span class="stat-icon violet" aria-hidden="true">▤</span><span><strong>Admin</strong><small>Review and manage course inquiries</small></span><span class="sign-in-role-arrow" aria-hidden="true">→</span></a>
      </div>
      <a class="text-link sign-in-back" href="#dashboard">Back to dashboard</a>`);
  }

  function adminLoginPage() {
    const message = loginMessage;
    loginMessage = '';
    return signInLayout('Manage course inquiries and track next steps.', `<p class="eyebrow">Admissions team</p>
        <h1 id="sign-in-heading">Sign in to admissions</h1>
        <p class="sign-in-intro">Enter your team access code to continue.</p>
        <form data-admission-form="login" class="form-stack sign-in-form">
          ${passwordField({ id: 'access-code', name: 'code', label: 'Admin access code', mode: 'current-password', max: 256 })}
          <p class="form-feedback ${message ? 'error' : ''}" id="sign-in-status" role="status">${e(message)}</p>
          <button type="submit" class="button primary sign-in-submit">Sign in</button>
        </form>
        <a class="text-link sign-in-back" href="#login">Choose another role</a>`);
  }

  function studentLoginPage(register) {
    return signInLayout('Keep your courses, bookmarks, and notes with you.', `<p class="eyebrow">Student account</p>
        <h1 id="sign-in-heading">${register ? 'Create your student account' : 'Sign in as a student'}</h1>
        <p class="sign-in-intro">${register ? 'Create an account to save your learning across devices.' : 'Continue learning with your email and password.'}</p>
        <form data-admission-form="${register ? 'student-register' : 'student-session'}" class="form-stack sign-in-form">
          <div class="form-field"><label for="student-email">Email address</label><input id="student-email" type="email" name="email" required maxlength="254" autocomplete="username" aria-describedby="sign-in-status"></div>
          ${passwordField({ id: 'student-password', name: 'password', label: 'Password', mode: register ? 'new-password' : 'current-password', min: register ? 12 : '', max: 128, hint: register ? 'Use at least 12 characters.' : '' })}
          <p class="form-feedback" id="sign-in-status" role="status"></p>
          <button type="submit" class="button primary sign-in-submit">${register ? 'Create account' : 'Sign in'}</button>
        </form>
        <p class="sign-in-switch">${register ? 'Already have an account? <a class="text-link" href="#login/student">Sign in</a>' : 'New to CourseFlow? <a class="text-link" href="#login/student/create">Create a student account</a>'}</p>
        <a class="text-link sign-in-back" href="#login">Choose another role</a>`);
  }

  function openLogin(message = '') {
    if (route()[0] !== 'admin') return;
    loginMessage = message;
    location.replace('#login/admin');
  }

  function adminDetails(record) {
    const id = shortId(record.id);
    return `<details class="lead-record"><summary><span><strong>${e(record.name)}</strong><small>${e(courseName(record.course))}</small></span><span class="lead-email">${e(record.email)}</span><span class="lead-badge ${record.status}">${statusLabels[record.status]}</span><time datetime="${e(record.created_at)}">${e(date(record.created_at))}</time></summary>
    <div class="lead-detail"><dl><div><dt>Reference</dt><dd>${id}</dd></div><div><dt>Source</dt><dd>${e({ guidance: 'Guidance form', assistant: 'AI assistant', course: 'Course page' }[record.source])}</dd></div></dl><p>${e(record.message || 'No additional message.')}</p>
      <form class="status-form" data-admission-form="status" data-id="${e(record.id)}" data-from="${record.status}"><label for="status-${id}">Follow-up status</label><div class="button-row"><select id="status-${id}" name="status" required><option value="">Choose a new status</option>${nextStatus[record.status].map(status => `<option value="${status}">${statusLabels[status]}</option>`).join('')}</select><button type="submit" class="button secondary">Update status</button></div><p class="form-feedback" role="status"></p></form></div></details>`;
  }

  function adminDashboard(result) {
    return `<div class="admin-toolbar"><p>Signed in as admissions admin</p><button type="button" class="button secondary" data-admission-action="logout">Sign out</button></div>
      <section class="stats admin-stats" aria-label="Inquiry totals">${Object.entries(result.counts).map(([status, count], index) => `<div class="panel stat"><span class="stat-icon ${['violet', 'green', 'orange'][index]}" aria-hidden="true">${['＋', '✓', '▤'][index]}</span><div><strong>${count}</strong><span>${statusLabels[status]}</span></div></div>`).join('')}</section>
      <div class="admin-grid"><section class="panel admissions-panel leads"><div class="section-head"><div><h2>Inquiry queue</h2><p>${result.total} ${result.total === 1 ? 'inquiry' : 'inquiries'}</p></div></div>
      <form class="admin-filter" data-admission-form="filter"><label for="lead-search">Search inquiries</label><div class="button-row"><input type="search" name="q" id="lead-search" placeholder="Name, email, or reference" maxlength="100" value="${e(adminFilter.q)}"><select name="status" aria-label="Filter by status"><option value="">All statuses</option>${Object.entries(statusLabels).map(([status, label]) => `<option value="${status}" ${adminFilter.status === status ? 'selected' : ''}>${label}</option>`).join('')}</select><button class="button secondary">Filter</button></div></form>
      <div class="lead-list">${result.leads.length ? result.leads.map(adminDetails).join('') : '<p class="admin-empty">No inquiries match this view.</p>'}</div>
      ${result.pages > 1 ? `<div class="pagination"><button class="button secondary" data-admin-page="${result.page - 1}" ${result.page === 1 ? 'disabled' : ''}>Previous page</button><span>Page ${result.page} of ${result.pages}</span><button class="button secondary" data-admin-page="${result.page + 1}" ${result.page >= result.pages ? 'disabled' : ''}>Next page</button></div>` : ''}</section>
      <section class="panel admissions-panel workflow"><div class="section-head"><div><h2>Workflow activity</h2><p>Recent admissions events</p></div><span class="stat-icon violet" aria-hidden="true">▥</span></div>
      ${result.activity.length ? `<ol>${result.activity.map(item => `<li><strong>${item.event === 'lead.captured' ? 'Inquiry captured' : 'Status updated'}</strong><p>${e(item.detail)}</p><small>${shortId(item.lead_id)} · ${e(date(item.created_at))}</small></li>`).join('')}</ol>` : '<p>No workflow events yet.</p>'}</section></div>`;
  }

  function paintChat({ scroll = false } = {}) {
    const log = main.querySelector('#chat-messages');
    if (!log) return;
    log.innerHTML = chatMessages();
    if (scroll) log.scrollTop = log.scrollHeight;
    const status = main.querySelector('#chat-status');
    status.textContent = pending ? 'Looking through the course catalog…' : chatError;
    status.classList.toggle('error', Boolean(chatError));
    main.querySelector('[data-admission-form="chat"] button').disabled = pending;
    main.querySelector('[data-admission-action="clear-chat"]').disabled = pending || !chat.length;
  }

  async function ask(question) {
    if (pending || !question.trim()) return;
    const content = question.trim();
    chat.push({ role: 'user', content });
    pending = true;
    chatError = '';
    chatDraft = '';
    const field = main.querySelector('#question');
    if (field) field.value = '';
    paintChat({ scroll: true });
    try {
      const result = await request('assistant', { messages: chat.slice(-7).map(({ role, content }) => ({ role, content })) });
      chat.push({ role: 'assistant', content: result.answer, sources: result.sources });
      if (chat.length > 40) chat.splice(0, 2);
    } catch (error) {
      chat.pop();
      chatError = error.message;
      if (!chatDraft) {
        chatDraft = content;
        const current = main.querySelector('#question');
        if (current) current.value = content;
      }
    } finally {
      pending = false;
      paintChat({ scroll: true });
      if (document.activeElement === document.body || document.activeElement?.matches('[data-prompt]')) main.querySelector('#question')?.focus();
    }
  }

  function setAdmin(markup) {
    const target = main.querySelector('#admin-content');
    if (target) target.innerHTML = markup;
  }

  async function refreshAdmin({ refocus = false, openedId } = {}) {
    const run = ++adminRequest;
    try {
      const result = await request(`admin/leads?${new URLSearchParams(adminFilter)}`);
      if (run !== adminRequest) return;
      if (result.page > result.pages) {
        adminFilter.page = result.pages;
        return refreshAdmin({ refocus, openedId });
      }
      setAdmin(adminDashboard(result));
      const record = openedId && main.querySelector(`[data-id="${openedId}"]`);
      if (record) record.closest('details').open = true;
      if (refocus) (record?.querySelector('select') || main.querySelector('#lead-search'))?.focus({ preventScroll: true });
    } catch (error) {
      if (run !== adminRequest) return;
      if (error.status === 401) {
        openLogin();
      } else {
        setAdmin(`<section class="panel admissions-panel"><p class="error" role="status">${e(error.message)}</p><button type="button" class="button secondary" data-admission-action="retry-admin">Retry</button></section>`);
      }
    }
  }

  function renderGuidance() {
    const [, source, course] = route();
    main.innerHTML = guidancePage(source, course);
    main.focus({ preventScroll: true });
  }

  function saveDraft(form) {
    const values = new FormData(form);
    inquiry.draft = { name: values.get('name'), email: values.get('email'), course: values.get('course'), message: values.get('message'), consent: values.has('consent') };
  }

  async function submitInquiry(form) {
    if (inquiryPending) return;
    saveDraft(form);
    inquiryPending = true;
    const candidate = inquiry;
    form.querySelector('button').disabled = true;
    const status = form.querySelector('[role="status"]');
    status.textContent = 'Sending inquiry…';
    status.className = 'form-feedback';
    try {
      const result = await request('leads', { ...candidate.draft, source: candidate.channel, requestId: candidate.id });
      candidate.reference = result.reference;
      candidate.draft = {};
      if (inquiry === candidate && route()[0] === 'guidance') renderGuidance();
      announce('Inquiry received.');
    } catch (error) {
      if (error.status === 409) candidate.id = crypto.randomUUID();
      status.textContent = error.message;
      status.classList.add('error');
    } finally {
      inquiryPending = false;
      const currentButton = main.querySelector('[data-admission-form="inquiry"] button');
      if (currentButton) currentButton.disabled = false;
    }
  }

  async function submitAdmin(type, form) {
    if (adminBusy) return;
    const values = new FormData(form);
    if (type === 'filter') {
      adminFilter = { q: values.get('q').trim(), status: values.get('status'), page: 1 };
      return refreshAdmin({ refocus: true });
    }
    const button = form.querySelector('button[type="submit"]');
    const status = form.querySelector('[role="status"]');
    const codeField = form.querySelector('#access-code');
    adminBusy = true;
    button.disabled = true;
    status.className = 'form-feedback';
    status.textContent = '';
    if (codeField) {
      codeField.removeAttribute('aria-invalid');
      button.textContent = 'Signing in…';
    }
    try {
      if (type === 'login') {
        await request('admin/session', { code: values.get('code') });
        if (form.isConnected && route()[0] === 'login') location.replace('#admin');
        return;
      } else {
        await request('admin/status', { id: form.dataset.id, from: form.dataset.from, status: values.get('status') });
        announce('Inquiry status updated.');
      }
      if (route()[0] === 'admin') await refreshAdmin({ refocus: true, openedId: form.dataset.id });
    } catch (error) {
      if (type !== 'login' && error.status === 401) {
        openLogin('Your session ended. Sign in to continue.');
      }
      else if (type === 'status' && error.status === 409) {
        announce(error.message);
        await refreshAdmin({ refocus: true, openedId: form.dataset.id });
      } else {
        status.textContent = error.message;
        status.classList.add('error');
        if (codeField && error.status === 401) {
          codeField.setAttribute('aria-invalid', 'true');
          codeField.focus();
        }
      }
    } finally {
      adminBusy = false;
      button.disabled = false;
      if (codeField) button.textContent = 'Sign in';
    }
  }

  main.addEventListener('input', ({ target }) => {
    if (target.id === 'question') chatDraft = target.value;
    if (target.id === 'access-code' && target.hasAttribute('aria-invalid')) {
      target.removeAttribute('aria-invalid');
      main.querySelector('#sign-in-status').textContent = '';
    }
    const form = target.closest('[data-admission-form="inquiry"]');
    if (form && !inquiryPending) saveDraft(form);
  });

  main.addEventListener('submit', event => {
    const form = event.target;
    const type = form.dataset.admissionForm;
    if (!type) return;
    event.preventDefault();
    if (type === 'chat') ask(new FormData(form).get('question'));
    else if (type === 'inquiry') submitInquiry(form);
    else if (type === 'student-session' || type === 'student-register') submitStudent(type, form);
    else submitAdmin(type, form);
  });

  async function submitStudent(type, form) {
    if (studentBusy) return;
    const button = form.querySelector('button[type="submit"]');
    const status = form.querySelector('[role="status"]');
    const label = button.textContent;
    const register = type === 'student-register';
    const fields = Object.fromEntries(new FormData(form));
    studentBusy = true;
    button.disabled = true;
    button.textContent = register ? 'Creating account…' : 'Signing in…';
    status.classList.remove('error');
    status.textContent = '';
    try {
      await request(register ? 'student/register' : 'student/session', fields);
      await refreshIdentity(form.isConnected ? '#learning' : undefined);
    } catch (error) {
      status.textContent = error.message;
      status.classList.add('error');
    } finally {
      studentBusy = false;
      button.disabled = false;
      button.textContent = label;
    }
  }

  main.addEventListener('click', async ({ target }) => {
    const button = target.closest('button');
    if (!button) return;
    const { prompt, admissionAction, adminPage } = button.dataset;
    if (prompt !== undefined) return ask(starters[Number(prompt)]);
    if (adminPage) {
      adminFilter.page = Number(adminPage);
      return refreshAdmin({ refocus: true });
    }
    if (admissionAction === 'clear-chat') {
      chat.length = 0;
      chatError = '';
      paintChat();
      main.querySelector('#question').focus();
    } else if (admissionAction === 'new-inquiry') {
      inquiry = null;
      renderGuidance();
      main.querySelector('#lead-name')?.focus();
    } else if (admissionAction === 'retry-admin') {
      await refreshAdmin({ refocus: true });
    } else if (admissionAction === 'toggle-code') {
      const code = button.parentElement.querySelector('input');
      const show = code.type === 'password';
      code.type = show ? 'text' : 'password';
      button.textContent = show ? 'Hide' : 'Show';
      button.setAttribute('aria-label', `${show ? 'Hide' : 'Show'} ${code.labels[0].textContent.toLowerCase()}`);
    } else if (admissionAction === 'student-logout') {
      button.disabled = true;
      try {
        await request('student/logout', {});
        await refreshIdentity(button.isConnected ? '#login' : undefined);
        announce('Signed out.');
      } catch (error) {
        announce(error.message);
        button.disabled = false;
      }
    } else if (admissionAction === 'logout') {
      button.disabled = true;
      try {
        await request('admin/logout', {});
        ++adminRequest;
        adminFilter = { q: '', status: '', page: 1 };
        openLogin();
        announce('Signed out.');
      } catch (error) {
        announce(error.message);
        button.disabled = false;
      }
    }
  });

  return {
    view(view, source, course) {
      if (view === 'assistant') return assistantPage();
      if (view === 'guidance') return guidancePage(source, course);
      if (view === 'admin') return adminPage();
      if (view === 'login' && source === 'admin') return adminLoginPage();
      if (view === 'login' && source === 'student') return studentLoginPage(course === 'create');
      if (view === 'login') return rolePage();
    },
    enter(view) {
      if (view === 'admin') refreshAdmin();
      if (view === 'assistant') paintChat({ scroll: true });
    }
  };
}
