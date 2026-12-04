import { setupAdmissions } from './admissions.js';

const main = document.querySelector('main');
const notice = document.querySelector('#notice');
const primaryNavigation = document.querySelector('#primary-navigation');
const menuButton = document.querySelector('.navigation-toggle');
const navigation = [...primaryNavigation.querySelectorAll('[data-nav]')];
let data;
let category = 'All topics';
let query = '';
let noticeTimer;

const escapeHtml = value => String(value).replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[character]);

async function request(path, body) {
  const response = await fetch(`/api/${path}`, body === undefined ? undefined : {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
  });
  const result = await response.json();
  if (!response.ok) {
    const error = new Error(result.error || 'CourseFlow is unavailable. Try again.');
    error.status = response.status;
    throw error;
  }
  return result;
}

function announce(message) {
  clearTimeout(noticeTimer);
  notice.textContent = message;
  noticeTimer = setTimeout(() => { notice.textContent = ''; }, 4000);
}

function route() {
  return location.hash.slice(1).split('/');
}

function setMenuOpen(open) {
  menuButton.setAttribute('aria-expanded', String(open));
  primaryNavigation.classList.toggle('is-open', open);
}

function courseUrl(course, lesson) {
  return `#course/${course.id}${lesson ? `/${lesson.id}` : ''}`;
}

function progress(course) {
  const done = new Set(data.completed.filter(item => item.course === course.id).map(item => item.lesson));
  const next = course.lessons.find(lesson => !done.has(lesson.id));
  return { done, next, percent: Math.round(100 * done.size / course.lessons.length) };
}

function heading(title, subtitle, label = 'Learning workspace') {
  return `<header class="page-heading"><p class="eyebrow">${label}</p><h1>${title}</h1><p>${subtitle}</p></header>`;
}

async function refreshIdentity(next) {
  const origin = location.hash;
  data = await request('bootstrap');
  if (next && location.hash === origin && next !== origin) location.replace(next);
  else render();
}

const admissions = setupAdmissions({ main, request, escapeHtml, heading, route, announce,
  courses: () => data.courses, student: () => data.student, refreshIdentity });

function art(theme) {
  return `<div class="course-art ${theme}" aria-hidden="true"><div class="art-grid"></div><span class="shape a"></span><span class="shape b"></span><span class="shape c"></span></div>`;
}

function saveButton(course) {
  const saved = data.saved.includes(course.id);
  return `<button class="bookmark" type="button" data-bookmark="${course.id}" aria-label="Save ${escapeHtml(course.title)}" aria-pressed="${saved}"><span aria-hidden="true">${saved ? '★' : '☆'}</span></button>`;
}

function meter(course, result) {
  return `<div class="progress-label"><span>${result.done.size} of ${course.lessons.length} lessons</span><strong>${result.percent}%</strong></div><progress aria-label="Course progress" max="100" value="${result.percent}"></progress>`;
}

function card(course) {
  const enrolled = data.enrolled.includes(course.id);
  const result = progress(course);
  return `<article class="course-card">${art(course.theme)}${saveButton(course)}<div class="card-body">
    <div class="tags"><span class="tag ${course.theme}">${course.category}</span><span>${course.level}</span></div>
    <h3><a href="${courseUrl(course)}">${course.title}</a></h3><p>${course.description}</p>
    <div class="card-end">${enrolled ? meter(course, result) : `<span>${course.lessons.length} lessons</span><span>${course.lessons.reduce((sum, lesson) => sum + lesson.minutes, 0)} min</span>`}</div>
  </div></article>`;
}

function cards(courses) {
  return `<div class="course-grid">${courses.map(card).join('')}</div>`;
}

function empty(title, body, action = true) {
  return `<div class="empty"><h3>${title}</h3><p>${body}</p>${action ? '<a class="button primary" href="#catalog">Browse courses</a>' : ''}</div>`;
}

function activity() {
  const counts = new Map();
  for (const item of data.completed) {
    const day = new Date(item.date).toDateString();
    counts.set(day, (counts.get(day) || 0) + 1);
  }
  const days = Array.from({ length: 7 }, (_, index) => {
    const day = new Date();
    day.setDate(day.getDate() - 6 + index);
    return { day, count: counts.get(day.toDateString()) || 0 };
  });
  const peak = Math.max(1, ...days.map(item => item.count));
  const total = days.reduce((sum, item) => sum + item.count, 0);
  return `<section class="panel activity"><div class="section-head"><div><h2>Study activity</h2><p>Last 7 days</p></div><span class="stat-icon violet" aria-hidden="true">▥</span></div>
    <div class="chart" aria-label="Daily lesson completions">${days.map(({ day, count }) => `<div class="chart-day" aria-label="${day.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}, ${count} completed"><span class="chart-count">${count || ''}</span><div class="bar-track"><i class="${count ? 'active' : ''}" style="--height:${count ? 100 * count / peak : 8}%"></i></div><small aria-hidden="true">${day.toLocaleDateString(undefined, { weekday: 'short' })}</small></div>`).join('')}</div>
    <p class="activity-total"><strong>${total}</strong> ${total === 1 ? 'lesson' : 'lessons'} completed</p></section>`;
}

function dashboard() {
  const enrolled = data.enrolled.map(id => data.courses.find(course => course.id === id)).filter(Boolean);
  const current = enrolled.find(course => progress(course).next);
  const finished = enrolled.filter(course => !progress(course).next).length;
  const first = data.courses[0];
  const result = current && progress(current);
  const today = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
  return `<div class="dashboard-heading">${heading('Learning dashboard', 'Pick up where you left off or find your next course.', today)}
    ${data.student ? '' : '<a class="button primary dashboard-sign-in" href="#login/student">Student sign-in</a>'}</div>
    <section class="hero"><div class="hero-content"><p class="eyebrow">${current ? 'Continue learning' : 'Featured course'}</p><h2>${current?.title || first.title}</h2><p>${current ? `Up next: ${result.next.title} · ${result.next.minutes} min` : first.description}</p>
    <a class="button hero-button" href="${current ? courseUrl(current, result.next) : courseUrl(first)}">${current ? 'Resume lesson' : 'Explore course'}</a></div>
    <div class="hero-art" aria-hidden="true"><div class="orbit one"></div><div class="orbit two"></div><span class="spark top">✦</span><span class="spark bottom">✧</span><div class="book back"></div><div class="book front"><span></span><span></span><span></span></div></div></section>
    <section class="stats" aria-label="Learning totals">${[
      [enrolled.length - finished, 'Courses in progress', '▷', 'violet'],
      [data.completed.length, 'Lessons completed', '✓', 'green'],
      [finished, 'Courses completed', '✧', 'orange']
    ].map(([value, label, symbol, theme]) => `<div class="panel stat"><span class="stat-icon ${theme}" aria-hidden="true">${symbol}</span><div><strong>${value}</strong><span>${label}</span></div></div>`).join('')}</section>
    <section class="panel guidance-strip"><div><h2>Need help choosing a course?</h2><p>Compare your options with the AI assistant or ask the admissions team for follow-up.</p></div><div class="button-row"><a class="button secondary" href="#assistant">Ask the AI assistant</a><a class="text-link" href="#guidance">Request guidance</a></div></section>
    <div class="dashboard-grid"><section><div class="section-head"><div><h2>Course library</h2><p>Recently added courses</p></div><a class="text-link" href="#catalog">View all</a></div>${cards(data.courses.slice(-2).reverse())}</section>${activity()}</div>`;
}

function catalogResults() {
  const text = query.trim().toLowerCase();
  const courses = data.courses.filter(course => (category === 'All topics' || course.category === category)
    && `${course.title} ${course.description} ${course.category} ${course.level}`.toLowerCase().includes(text));
  return `<p class="result-count" role="status">${courses.length} ${courses.length === 1 ? 'course' : 'courses'}</p>${courses.length ? cards(courses) : empty('No courses found', 'Try a different search or topic.', false)}`;
}

function catalog() {
  const categories = ['All topics', ...new Set(data.courses.map(course => course.category))];
  return `${heading('Course library', 'Find a course by topic, title, or skill level.')}
    <div class="filter-row"><label class="search"><span aria-hidden="true">⌕</span><input type="search" id="search" placeholder="Search courses" aria-label="Search courses" value="${escapeHtml(query)}"></label>
    <div class="filters" aria-label="Filter by topic">${categories.map(item => `<button type="button" data-category="${item}" aria-pressed="${item === category}">${item}</button>`).join('')}</div></div>
    <div id="course-results">${catalogResults()}</div>`;
}

function collection(view) {
  const saved = view === 'saved';
  const courses = data[saved ? 'saved' : 'enrolled'].map(id => data.courses.find(course => course.id === id)).filter(Boolean);
  const account = !saved && data.student ? `<div class="student-account panel"><p>Signed in as <strong>${escapeHtml(data.student.email)}</strong></p><button class="button secondary" type="button" data-admission-action="student-logout">Sign out</button></div>` : '';
  return heading(saved ? 'Saved courses' : 'My learning', saved ? 'Keep courses you want to explore later.' : 'Resume an enrolled course or revisit a completed lesson.')
    + account + (courses.length ? cards(courses) : empty(saved ? 'No saved courses yet' : 'No enrolled courses yet', saved ? 'Use the star on any course to save it here.' : 'Choose a course from the library to start learning.'));
}

function coursePage(course) {
  const enrolled = data.enrolled.includes(course.id);
  const result = progress(course);
  return `<a class="breadcrumb" href="#catalog">Course library</a>
    <section class="course-header panel"><div><div class="tags"><span class="tag ${course.theme}">${course.category}</span><span>${course.level}</span></div><h1>${course.title}</h1><p>${course.description}</p>
      <div class="button-row">${enrolled ? `<a class="button primary" href="${courseUrl(course, result.next || course.lessons[0])}">${result.next ? 'Continue learning' : 'Review course'}</a>` : `<button type="button" class="button primary" data-enroll="${course.id}">Enroll in course</button>`}${saveButton(course)}<a class="text-link" href="#guidance/course/${course.id}">Ask about this course</a></div></div>${art(course.theme)}</section>
    <section class="panel outline"><div class="section-head"><div><h2>Course lessons</h2><p>${course.lessons.length} lessons</p></div>${enrolled ? `<div class="outline-meter">${meter(course, result)}</div>` : ''}</div>
      <ol class="lesson-list">${course.lessons.map((lesson, index) => `<li><span class="lesson-number" aria-hidden="true">${result.done.has(lesson.id) ? '✓' : index + 1}</span><div>${enrolled ? `<a href="${courseUrl(course, lesson)}">${lesson.title}</a>` : `<strong>${lesson.title}</strong>`}<small>${lesson.minutes} min${result.done.has(lesson.id) ? ' · Completed' : ''}</small></div></li>`).join('')}</ol></section>`;
}

function lessonPage(course, lesson) {
  const result = progress(course);
  const completed = result.done.has(lesson.id);
  const position = course.lessons.indexOf(lesson);
  const next = course.lessons[position + 1];
  const note = data.notes.find(item => item.course === course.id && item.lesson === lesson.id);
  return `<a class="breadcrumb" href="${courseUrl(course)}">${course.title}</a>
    ${heading(lesson.title, `${lesson.minutes} min${completed ? ' · Completed' : ''}`, `Lesson ${position + 1} of ${course.lessons.length}`)}
    <div class="lesson-grid"><div><article class="panel reading">${lesson.sections.map(([title, body]) => `<section><h2>${title}</h2><p>${body}</p></section>`).join('')}</article>
    <section class="panel quiz"><h2>Knowledge check</h2>${completed ? `<p class="success">✓ Lesson complete</p><a class="button primary" href="${courseUrl(course, next)}">${next ? 'Next lesson' : 'Back to course'}</a>` : `<form data-answer="${course.id}/${lesson.id}"><fieldset><legend>${lesson.quiz.question}</legend>${lesson.quiz.options.map((option, index) => `<label class="option"><input required type="radio" name="option" value="${index}">${option}</label>`).join('')}</fieldset><button class="button primary">Check answer</button><p class="answer-status" role="status"></p></form>`}</section></div>
    <div><section class="panel note"><h2>Lesson notes</h2><form data-note="${course.id}/${lesson.id}"><label for="note">Your notes</label><textarea id="note" name="note" rows="6" maxlength="4000" placeholder="Write down something you want to remember…">${escapeHtml(note?.body || '')}</textarea><button class="button secondary">Save notes</button></form></section>
    <nav class="panel outline mini-outline" aria-label="Course lessons"><h2>Course lessons</h2><ol class="lesson-list">${course.lessons.map((item, index) => `<li><span class="lesson-number" aria-hidden="true">${result.done.has(item.id) ? '✓' : index + 1}</span><a href="${courseUrl(course, item)}" ${item === lesson ? 'aria-current="page"' : ''}>${item.title}</a></li>`).join('')}</ol></nav></div></div>`;
}

function render({ focus = false } = {}) {
  const [view, courseId, lessonId] = route();
  if (focus) setMenuOpen(false);
  document.body.classList.toggle('sign-in-view', view === 'login');
  const course = data.courses.find(item => item.id === courseId);
  const lesson = course?.lessons.find(item => item.id === lessonId);
  for (const link of navigation) {
    if (link.dataset.nav === 'login') link.hidden = Boolean(data.student);
    const active = link.dataset.nav === (view === 'course' ? 'catalog' : view || 'dashboard');
    if (active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }

  const admissionsView = admissions.view(view, courseId, lessonId);
  if (admissionsView) main.innerHTML = admissionsView;
  else if (view === 'catalog') main.innerHTML = catalog();
  else if (view === 'learning' || view === 'saved') main.innerHTML = collection(view);
  else if (view === 'course' && course && (!lessonId || lesson)) {
    main.innerHTML = lesson && data.enrolled.includes(course.id) ? lessonPage(course, lesson) : coursePage(course);
  } else if (!view || view === 'dashboard') main.innerHTML = dashboard();
  else main.innerHTML = heading('Page not found', 'This address does not match a course or page.') + '<a class="button primary" href="#catalog">Open course library</a>';
  document.title = `${main.querySelector('h1').textContent} | CourseFlow`;
  main.setAttribute('aria-busy', 'false');
  if (admissionsView) admissions.enter(view);
  if (focus) {
    main.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
}

document.querySelector('.skip-link').addEventListener('click', event => {
  event.preventDefault();
  main.focus();
});
menuButton.addEventListener('click', () => {
  setMenuOpen(menuButton.getAttribute('aria-expanded') !== 'true');
});
primaryNavigation.addEventListener('click', ({ target }) => {
  const link = target.closest('a');
  if (link?.hash === location.hash && menuButton.getAttribute('aria-expanded') === 'true') {
    setMenuOpen(false);
    menuButton.focus();
  }
});
document.querySelector('.sidebar').addEventListener('keydown', event => {
  if (event.key === 'Escape' && menuButton.getAttribute('aria-expanded') === 'true' && menuButton.getClientRects().length) {
    setMenuOpen(false);
    menuButton.focus();
  }
});
window.addEventListener('hashchange', () => { if (data) render({ focus: true }); });

main.addEventListener('input', event => {
  if (event.target.id !== 'search') return;
  query = event.target.value;
  document.querySelector('#course-results').innerHTML = catalogResults();
});

async function mutate(button, callback) {
  button.disabled = true;
  try {
    await callback();
  } catch (error) {
    announce(error.message);
  } finally {
    button.disabled = false;
  }
}

main.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button || !data) return;
  if (button.dataset.category) {
    category = button.dataset.category;
    for (const filter of main.querySelectorAll('[data-category]')) filter.setAttribute('aria-pressed', filter === button);
    document.querySelector('#course-results').innerHTML = catalogResults();
  }
  if (button.dataset.bookmark) {
    mutate(button, async () => {
      const profile = data;
      const course = button.dataset.bookmark;
      const saved = !data.saved.includes(course);
      const result = await request('bookmark', { course, saved });
      if (data !== profile) return;
      data.saved = result.saved;
      if (route()[0] === 'saved') {
        render();
        main.focus({ preventScroll: true });
      } else {
        for (const item of main.querySelectorAll(`[data-bookmark="${course}"]`)) {
          item.setAttribute('aria-pressed', saved);
          item.querySelector('span').textContent = saved ? '★' : '☆';
        }
      }
      announce(saved ? 'Course saved.' : 'Course removed from saved courses.');
    });
  }
  if (button.dataset.enroll) {
    mutate(button, async () => {
      const profile = data;
      const course = data.courses.find(item => item.id === button.dataset.enroll);
      const result = await request('enrollment', { course: course.id });
      if (data !== profile) return;
      data.enrolled = result.enrolled;
      if (button.isConnected) location.hash = courseUrl(course, progress(course).next || course.lessons[0]);
      announce('You’re enrolled.');
    });
  }
});

main.addEventListener('submit', event => {
  const form = event.target;
  if (!form.dataset.note && !form.dataset.answer) return;
  event.preventDefault();
  const values = new FormData(form);
  const [course, lesson] = (form.dataset.note || form.dataset.answer).split('/');
  mutate(form.querySelector('button'), async () => {
    const profile = data;
    if (form.dataset.note) {
      const result = await request('note', { course, lesson, body: values.get('note') });
      if (data !== profile) return;
      data.notes = result.notes;
      announce('Notes saved.');
      return;
    }
    const result = await request('answer', { course, lesson, option: Number(values.get('option')) });
    if (data !== profile) return;
    if (result.correct) {
      data.completed = result.completed;
      if (form.isConnected) {
        const activeCourse = data.courses.find(item => item.id === course);
        const next = activeCourse.lessons[activeCourse.lessons.findIndex(item => item.id === lesson) + 1];
        main.querySelector('.page-heading > p:last-child').append(' · Completed');
        const lessonIndex = activeCourse.lessons.findIndex(item => item.id === lesson);
        main.querySelectorAll('.mini-outline .lesson-number')[lessonIndex].textContent = '✓';
        form.outerHTML = `<p class="success">✓ Lesson complete. ${escapeHtml(result.feedback)}</p><a class="button primary" href="${courseUrl(activeCourse, next)}">${next ? 'Next lesson' : 'Back to course'}</a>`;
        main.querySelector('.quiz a').focus();
      }
      announce('Lesson completed.');
    } else {
      form.querySelector('.answer-status').textContent = result.feedback;
    }
  });
});

try {
  data = await request('bootstrap');
  render();
} catch {
  main.setAttribute('aria-busy', 'false');
  main.innerHTML = heading('CourseFlow could not load', 'Check that the local server is running, then reload this page.');
}
