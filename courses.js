export const courses = [
  {
    id: 'design',
    title: 'Design fundamentals',
    category: 'Design',
    level: 'Beginner',
    theme: 'lilac',
    description: 'Build an eye for hierarchy, color, and layouts that communicate clearly.',
    lessons: [
      {
        id: 'hierarchy', title: 'Visual hierarchy', minutes: 8,
        sections: [
          ['Choose what comes first', 'Before styling a screen, write down the one thing a visitor should notice first. Give that element the strongest emphasis through size, weight, contrast, or placement. Supporting information should still be easy to find, but it should compete less for attention.'],
          ['Use spacing to show relationships', 'Keep related elements close together. In a course card, keep the course title and description closer to each other than either is to the next card. The distance itself tells the reader what belongs together.'],
          ['Try it', 'Sketch a course card with a category, title, description, and action. Make the title the first thing your eye lands on, then check whether the action is still easy to find.']
        ],
        quiz: { question: 'Which change makes a course title easier to spot?', options: ['Make every label bold', 'Increase the title’s size and weight', 'Use the same style for the title and description'], answer: 1, explanation: 'Relative size and weight make the title stand out from supporting text.' }
      },
      {
        id: 'color', title: 'Color and contrast', minutes: 10,
        sections: [
          ['Use color consistently', 'Assign colors by purpose. For example, reserve one strong color for primary actions so people learn which elements move them forward. Keep backgrounds and secondary controls quieter.'],
          ['Pair color with another cue', 'A quiz result that only changes from red to green can be hard to interpret. Include a word, label, or symbol that carries the same meaning. Check that text remains legible against the background where it appears.'],
          ['Try it', 'Design a success message and an error message. View them in grayscale and see whether the meaning of each message still holds.']
        ],
        quiz: { question: 'How should an interface communicate an error?', options: ['Use a red outline alone', 'Use smaller text', 'Pair color with a clear error message'], answer: 2, explanation: 'A clear message keeps the meaning available to people who cannot distinguish the colors.' }
      },
      {
        id: 'layout', title: 'Responsive layouts', minutes: 12,
        sections: [
          ['Start with the content', 'On a narrow screen, stack elements in the order someone needs them. Once there is room, use columns for information that benefits from being seen side by side.'],
          ['Make components flexible', 'Let cards grow when their headings wrap. Limit the width of long text blocks and use consistent gaps so rows of cards still feel connected.'],
          ['Try it', 'Take your course card from the first lesson and place three copies in a grid. Check the layout with a long course title and at the narrowest screen width you expect.']
        ],
        quiz: { question: 'What should drive the order of a narrow-screen layout?', options: ['The order people need the information', 'The order the desktop columns happen to appear in', 'The length of each heading'], answer: 0, explanation: 'An order that follows the reader’s task works even when the visual grid collapses.' }
      }
    ]
  },
  {
    id: 'web', title: 'Web development essentials', category: 'Development', level: 'Beginner', theme: 'mint',
    description: 'Learn how HTML, CSS, and JavaScript work together to build a web page.',
    lessons: [
      {
        id: 'html', title: 'Structure with HTML', minutes: 9,
        sections: [
          ['Give content meaning', 'HTML describes the structure and purpose of content. Use headings for sections, lists for related items, and buttons for actions. Browsers and assistive technology can use this meaning.'],
          ['Choose the right control', 'A link navigates somewhere. A button performs an action, such as saving a note or opening a dialog. Native controls include keyboard behaviors without extra scripting.'],
          ['Try it', 'Write a course page with a heading, a description, a list of lessons, and a button to save the course.']
        ],
        quiz: { question: 'Which element is best for saving a note on the current page?', options: ['A heading', 'An anchor link', 'A button'], answer: 2, explanation: 'Saving is an action, so a button gives it the appropriate semantics and keyboard handling.' }
      },
      {
        id: 'css', title: 'Style with CSS', minutes: 12,
        sections: [
          ['Use classes to share styles', 'A CSS class lets you apply the same rules to multiple elements. A shared card class can set spacing, borders, and colors for every course card.'],
          ['Read the box model', 'Each element has a content area, padding, a border, and a margin. Padding adds space inside the border. Margin separates the element from its neighbors.'],
          ['Try it', 'Add padding inside your course card and compare the result with adding a margin around it.']
        ],
        quiz: { question: 'Which property adds space between a card’s text and its border?', options: ['Padding', 'Margin', 'Font weight'], answer: 0, explanation: 'Padding sits inside the border, between the border and the content.' }
      },
      {
        id: 'js', title: 'Add interaction with JavaScript', minutes: 14,
        sections: [
          ['Respond to events', 'JavaScript can listen for events such as clicks or form submissions. An event handler can validate an answer, save a note, or update the page when a request finishes.'],
          ['Keep state explicit', 'Store values such as the current course, completed lessons, or selected filter in data. Render the interface from those values so that different parts of the page agree.'],
          ['Try it', 'Add a button that marks a lesson complete and updates a label showing the number of finished lessons.']
        ],
        quiz: { question: 'Where should the completed-lesson count come from?', options: ['The button’s text', 'The data representing completed lessons', 'The background color'], answer: 1, explanation: 'Deriving the count from the same data that tracks completion keeps it consistent.' }
      }
    ]
  },
  {
    id: 'analytics', title: 'Practical data analytics', category: 'Data', level: 'Intermediate', theme: 'peach',
    description: 'Turn a question into a metric, then communicate your findings with a clear chart.',
    lessons: [
      {
        id: 'questions', title: 'From questions to metrics', minutes: 10,
        sections: [
          ['Start with a decision', 'A useful metric helps someone make a decision. If an instructor is deciding which lesson to revise, the share of learners who start and complete each lesson may be more helpful than total page visits.'],
          ['Define the denominator', 'Specify what counts in both parts of a rate. For lesson completion, decide whether to divide by learners who enrolled in the course or by learners who started that lesson. Those answer different questions.'],
          ['Try it', 'Write a question about learner progress. Define the metric, who it includes, and the time period.']
        ],
        quiz: { question: 'What must you define before interpreting a completion rate?', options: ['The dashboard background', 'Which learners count in the denominator', 'The chart title font'], answer: 1, explanation: 'The denominator tells you who had the opportunity to be counted as completing the lesson.' }
      },
      {
        id: 'quality', title: 'Check your data', minutes: 12,
        sections: [
          ['Look for duplicates', 'Repeated records can inflate totals. Check whether rows represent unique learners, unique events, or multiple events from the same learner before counting them.'],
          ['Investigate missing values', 'A missing completion date could mean a lesson was unfinished or that recording failed. Find out what absence means in the source before deciding how to count it.'],
          ['Try it', 'Write down how your completion rate would change if the same completion event arrived twice. Choose a field or combination of fields to identify duplicates.']
        ],
        quiz: { question: 'What is a first step when you find a missing completion date?', options: ['Check what missing means in the source', 'Replace it with today’s date', 'Count it as complete'], answer: 0, explanation: 'The correct treatment depends on how the source records events and missing data.' }
      },
      {
        id: 'charts', title: 'Communicate with charts', minutes: 13,
        sections: [
          ['Match the chart to the question', 'Use a bar chart to compare categories and a line chart to show how a measure changes over time. Keep the chart focused on the question it answers.'],
          ['Label the measure', 'Say what the numbers represent and which population and period they cover. A title such as “Lesson completion among learners who started in November” makes the comparison easier to interpret.'],
          ['Try it', 'Sketch two charts for the same course. Compare completion across lessons in the first and show weekly completions over time in the second.']
        ],
        quiz: { question: 'Which chart is a good fit for comparing completion rates across five lessons?', options: ['A line chart ordered alphabetically', 'A map', 'A bar chart'], answer: 2, explanation: 'A bar chart makes differences across discrete categories easy to compare.' }
      }
    ]
  }
];
