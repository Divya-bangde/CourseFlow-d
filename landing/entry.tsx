import { useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import Provably from '../components/ui/provably';
import type { ProvablyCredential } from '../components/ui/provably';

type Course = {
  id: string;
  title: string;
  category: string;
  level: string;
  description: string;
  lessons: string[];
};

declare const COURSEFLOW_CATALOG: Course[];

const workspace = '/learn.html';
const catalog = COURSEFLOW_CATALOG;
const cardStyles = {
  design: { accent: '#5a4ff0', icon: 'pen' },
  web: { accent: '#287d69', icon: 'type' },
  analytics: { accent: '#a64a80', icon: 'chart' },
  python: { accent: '#287d69', icon: 'type' },
  sql: { accent: '#a64a80', icon: 'chart' },
  git: { accent: '#5656b7', icon: 'type' },
  'ai-workflows': { accent: '#6744b6', icon: 'pen' }
} as const;
const previews: ProvablyCredential[] = catalog.map((course) => ({
  title: course.title,
  recipient: `${course.level} learners`,
  skills: course.lessons,
  ...(cardStyles[course.id as keyof typeof cardStyles] || cardStyles.design)
}));

function Landing() {
  useEffect(() => {
    if (location.hash === '#courses') document.getElementById('courses')?.scrollIntoView();
  }, []);

  return <main className="courseflow-landing">
    <Provably
      brand={{ name: 'CourseFlow', href: '#top' }}
      navLinks={[
        { label: 'Courses', href: '#courses' },
        { label: 'AI assistant', href: `${workspace}#assistant` },
        { label: 'Dashboard', href: `${workspace}#dashboard` }
      ]}
      navCta={{ label: 'Sign in', href: `${workspace}#login` }}
      copy={{
        eyebrow: 'Self-paced learning',
        lines: ['Learn', 'your way'],
        lastWord: 'online.',
        subtext: 'Explore practical courses, get AI guidance, and pick up where you left off.'
      }}
      links={{
        explore: { label: 'Explore courses', href: '#courses' },
        howItWorks: { label: 'Open dashboard', href: `${workspace}#dashboard` }
      }}
      toggle={{ label: 'Toggle course preview colors', hint: { pointer: 'Try the preview', touch: 'Tap to preview' } }}
      stats={{
        value: catalog.reduce((total, course) => total + course.lessons.length, 0),
        suffix: '', word: 'Lessons', states: { off: 'to explore', on: 'to explore' },
        note: `Across ${catalog.length} self-paced courses`
      }}
      credentials={previews}
      certificate={{
        kicker: 'Course preview', type: 'Self-paced course', sampleLabel: 'Course preview',
        demoNote: 'Preview the lessons before enrolling.', recipientLabel: 'Designed for', recipientNote: '',
        status: { on: 'Preview on', off: 'Preview' },
        statusDetail: { on: 'Use the course library below to start learning.', off: 'Use the course library below to start learning.' },
        hover: 'View course preview', share: { idle: 'Copy preview link', done: 'Link copied', locked: 'Enable preview to share' },
        tilt: { rest: 9, verified: 4, hover: 0 }
      }}
      statusBadge={{
        off: 'LEARN YOUR WAY', on: 'LEARN YOUR WAY', tail: 'COURSEFLOW', stampTilt: -6,
        hint: 'About CourseFlow',
        back: { title: 'Self-paced learning', text: 'Study in short lessons and check your understanding as you go.', action: 'Back' }
      }}
      autoplay={{ verifyAfter: 0, cycleAfter: 0 }}
      pulses={{ share: .35 }}
    />

    <section id="courses" className="landing-courses" aria-labelledby="landing-courses-title">
      <div className="landing-section-header">
        <h2 id="landing-courses-title">Find your next course</h2>
        <p>Each course includes short lessons and knowledge checks so you can learn at your own pace.</p>
      </div>
      <div className="landing-course-grid">
        {catalog.map((course) => <article className="landing-course" key={course.id}>
          <p className="landing-course-category">{course.category}</p>
          <h3>{course.title}</h3>
          <p className="landing-course-description">{course.description}</p>
          <p className="landing-course-meta">{course.level} · {course.lessons.length} lessons</p>
          <a href={`${workspace}#course/${course.id}`} aria-label={`View ${course.title}`}>View course</a>
        </article>)}
      </div>
    </section>
    <footer className="landing-footer">
      <a href="#top">CourseFlow</a>
      <div><a href={`${workspace}#dashboard`}>Learning dashboard</a><a href={`${workspace}#guidance`}>Request guidance</a></div>
    </footer>
  </main>;
}

const previousWorkspaceHash = /^#(?:dashboard|catalog|learning|saved|assistant|guidance|admin|login|course)(?:\/|$)/;
if (previousWorkspaceHash.test(location.hash)) {
  location.replace(`${workspace}${location.search}${location.hash}`);
} else {
  const container = document.getElementById('landing');
  if (container) createRoot(container).render(<Landing />);
}
