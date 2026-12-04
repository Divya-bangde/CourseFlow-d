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
  },
  {
    id: 'python', title: 'Python programming essentials', category: 'Development', level: 'Beginner', theme: 'mint',
    description: 'Write small Python programs with variables, loops, and reusable functions.',
    lessons: [
      {
        id: 'values', title: 'Values, variables, and types', minutes: 11,
        sections: [
          ['Represent information', 'Python uses integers for whole numbers, floats for decimal numbers, strings for text, and Booleans for true or false values. The value 3 and the string "3" look similar when printed, but Python treats them differently.'],
          ['Name intermediate results', 'Assign a course duration with minutes = 45. To convert it to hours, calculate hours = minutes / 60. Meaningful names make it easier to read your calculation and change the original input.'],
          ['Try it', 'Set lesson_minutes to 12 and lessons_per_week to 4. Multiply them to find your weekly study time. Print the result, then try changing 12 to "12" and explain what happens.']
        ],
        quiz: { question: 'What type is the Python value "45"?', options: ['An integer', 'A string', 'A Boolean'], answer: 1, explanation: 'Quotation marks make it text, even when the characters are digits.' }
      },
      {
        id: 'loops', title: 'Decisions, lists, and loops', minutes: 13,
        sections: [
          ['Make a decision', 'Use an if statement to run code when a condition is true. For example, if score >= 70 can decide whether a learner passed. Indent the statements controlled by if or else.'],
          ['Process a collection', 'A list stores values in order. With scores = [85, 62, 71], a for loop can inspect each score. A starting counter of zero lets you count how many meet the same condition.'],
          ['Try it', 'Count how many scores in [85, 62, 71] are at least 70. Add 70 to the list and predict the new count before running the program.']
        ],
        quiz: { question: 'Which tool should you use to check every score in a list?', options: ['A for loop', 'A single print with no loop', 'An assignment that replaces the list'], answer: 0, explanation: 'A for loop visits each item so you can apply the same condition to every score.' }
      },
      {
        id: 'functions', title: 'Reusable functions and simple tests', minutes: 14,
        sections: [
          ['Give the function one job', 'Define a function such as weekly_minutes(minutes, sessions) to multiply the two inputs. Parameters make the operation reusable for different lessons and study schedules.'],
          ['Return a result', 'Use return when callers need to reuse the result. Printing displays a value for a human, while returning it makes it available for another calculation or an assertion.'],
          ['Try it', 'Write weekly_minutes and check that weekly_minutes(12, 4) equals 48 and weekly_minutes(12, 0) equals 0. Test the zero case so you know what happens in a week with no sessions.']
        ],
        quiz: { question: 'What makes a function’s result available to the code that called it?', options: ['Giving the inputs names', 'Printing the result', 'Returning the result'], answer: 2, explanation: 'A return statement hands the computed value back to the caller.' }
      }
    ]
  },
  {
    id: 'sql', title: 'SQL for data analysis', category: 'Data', level: 'Beginner', theme: 'peach',
    description: 'Filter records, summarize results, and combine related tables with SQL.',
    lessons: [
      {
        id: 'filter', title: 'Select and filter rows', minutes: 10,
        sections: [
          ['Choose the columns you need', 'SELECT title, minutes FROM lessons returns the title and duration from each row in a lessons table. Naming columns keeps your output focused and gives it a predictable shape.'],
          ['Filter and sort results', 'Add WHERE minutes >= 10 to keep lessons that are at least ten minutes long. Add ORDER BY minutes DESC to show the longest lessons first. Filtering changes which rows appear, while sorting changes their order.'],
          ['Try it', 'Assume the table contains lessons of 8, 10, and 14 minutes. Write a query that returns only titles and durations for lessons of ten minutes or longer in descending order. Predict which two durations it returns.']
        ],
        quiz: { question: 'Which clause restricts results to lessons lasting at least ten minutes?', options: ['ORDER BY minutes DESC', 'WHERE minutes >= 10', 'SELECT minutes'], answer: 1, explanation: 'WHERE evaluates the condition for each row and keeps only the matching rows.' }
      },
      {
        id: 'aggregate', title: 'Group and summarize data', minutes: 13,
        sections: [
          ['Choose an aggregation', 'COUNT(*) counts rows and SUM(minutes) totals durations. In contrast, COUNT(minutes) counts only rows where minutes is present, so it may be smaller when data is incomplete.'],
          ['Summarize by group', 'Use SELECT course_id, COUNT(*) AS lesson_count FROM lessons GROUP BY course_id to get one summary per course. To keep only groups with at least three lessons, append HAVING COUNT(*) >= 3.'],
          ['Try it', 'Imagine Design has three lesson rows and Web has two, with one missing duration in Web. Compare COUNT(*) and COUNT(minutes) for each group, then decide which metric answers “How many lessons exist?”']
        ],
        quiz: { question: 'Which expression counts all rows, including those with a missing duration?', options: ['COUNT(*)', 'COUNT(minutes)', 'SUM(minutes)'], answer: 0, explanation: 'COUNT(*) counts rows regardless of which columns are missing.' }
      },
      {
        id: 'joins', title: 'Join related tables', minutes: 15,
        sections: [
          ['Match rows by key', 'A lesson’s course_id can reference the matching id in a courses table. Join on courses.id = lessons.course_id to combine lesson data with the course title. Alias tables when it makes your query easier to read.'],
          ['Choose which rows to keep', 'An INNER JOIN keeps matching pairs. A LEFT JOIN starting from courses also keeps courses without a matching lesson. For those rows, the lesson columns are NULL.'],
          ['Try it', 'Write a query that lists every course with its lesson count, even for a course with no lessons. Start from courses, use a LEFT JOIN, group by course id, and count a non-null lesson id.']
        ],
        quiz: { question: 'Which join keeps every course, including courses with no lessons?', options: ['INNER JOIN from courses to lessons', 'CROSS JOIN between the tables', 'LEFT JOIN from courses to lessons'], answer: 2, explanation: 'A LEFT JOIN preserves every row from its left table and fills missing matches with NULL.' }
      }
    ]
  },
  {
    id: 'git', title: 'Git and GitHub essentials', category: 'Development', level: 'Beginner', theme: 'lilac',
    description: 'Save meaningful versions, work on branches, and review changes with pull requests.',
    lessons: [
      {
        id: 'commits', title: 'Inspect, stage, and commit changes', minutes: 11,
        sections: [
          ['Read your working tree', 'Run git status to see which files changed. Run git diff to read unstaged edits and git diff --staged to inspect the snapshot you are preparing to commit.'],
          ['Save a focused snapshot', 'Use git add with the files that belong together, then commit with a message that explains the change. A commit records the staged changes, so an unstaged experiment can stay in your working tree.'],
          ['Try it', 'In a practice repository, edit two text files. Stage only one, inspect the staged diff, and create a commit. Run git status again to identify what remains outside the commit.']
        ],
        quiz: { question: 'What does git commit save when you use it without extra options?', options: ['Every file on your computer', 'The changes in the staging area', 'Only files that were never edited'], answer: 1, explanation: 'A commit records the staged snapshot. Unstaged changes remain in the working tree.' }
      },
      {
        id: 'branches', title: 'Work on a feature branch', minutes: 12,
        sections: [
          ['Keep changes separate', 'Use git switch -c improve-readme to create and enter a branch. Commits you make there move that branch forward while the main branch stays at its previous snapshot.'],
          ['Compare before combining', 'Use git diff main...HEAD to see what your branch changed from its common ancestor with main. If changes conflict during a merge, read both versions and keep the behavior the project needs.'],
          ['Try it', 'Create a branch that improves a README. Commit the edit, compare it to main, and check that switching back to main shows the earlier README.']
        ],
        quiz: { question: 'Why start a feature branch?', options: ['To develop a change before combining it with main', 'To make Git stop tracking history', 'To delete the main branch'], answer: 0, explanation: 'A branch lets you build and review a separate line of work without changing main immediately.' }
      },
      {
        id: 'pull-requests', title: 'Review a pull request', minutes: 13,
        sections: [
          ['Describe the change', 'A pull request proposes combining a branch with a target branch. Explain what changed, why it was needed, and what you tested. Include any behavior a reviewer should verify.'],
          ['Review the diff', 'Read the changed lines and check nearby callers. A failed check or unresolved feedback is a reason to investigate before merging. Additional commits can update the same pull request.'],
          ['Try it', 'Draft a pull request for the README change. Write a short summary, one verification step, and one question a reviewer could answer from the diff.']
        ],
        quiz: { question: 'What belongs in a pull request description?', options: ['A copy of every file in the repo', 'Only the branch name', 'What changed, why, and how you checked it'], answer: 2, explanation: 'The description helps reviewers understand the proposed change and reproduce your checks.' }
      }
    ]
  },
  {
    id: 'ai-workflows', title: 'Practical AI workflows', category: 'AI', level: 'Beginner', theme: 'lilac',
    description: 'Write clear prompts, verify AI-generated work, and add review steps to everyday tasks.',
    lessons: [
      {
        id: 'prompts', title: 'Write a prompt with a clear goal', minutes: 10,
        sections: [
          ['Name the outcome and audience', 'Give the assistant a concrete job and the information it should use. For example, ask it to summarize a course outline for prospective beginners in three short bullets.'],
          ['Make constraints testable', 'Tell the assistant what to preserve and when to ask a question. A course summary can require the original lesson titles and ask the assistant to flag any missing prerequisites.'],
          ['Try it', 'Write a prompt that turns a three-lesson outline into a short introduction. Specify the intended reader, what facts to include, and how to handle information that is absent.']
        ],
        quiz: { question: 'Which instruction makes a prompt easier to verify?', options: ['Make it amazing', 'Keep the three original lesson titles', 'Guess what a learner would like'], answer: 1, explanation: 'You can compare the returned titles with the source and check the instruction directly.' }
      },
      {
        id: 'verification', title: 'Verify an AI-generated draft', minutes: 12,
        sections: [
          ['Separate facts from suggestions', 'A draft may mix details supported by the source with invented ones. Mark factual claims, confirm them against the material, and treat suggested writing or formatting as choices.'],
          ['Check the high-impact details', 'Look up dates, prices, prerequisites, and contact details before using a draft. If a source does not establish a claim, remove it or label it as unknown.'],
          ['Try it', 'Take an AI summary of a course without a listed price. If the summary adds a price or promises a certificate, rewrite that sentence so it reflects what the source actually says.']
        ],
        quiz: { question: 'What should you do when a draft adds a price that the source never lists?', options: ['Remove the unsupported price or say it is unknown', 'Treat the price as correct if it sounds plausible', 'Ask the model to make the price look more convincing'], answer: 0, explanation: 'A plausible figure is still unsupported until you can verify it against a source.' }
      },
      {
        id: 'review', title: 'Design a workflow with human review', minutes: 14,
        sections: [
          ['Choose where AI helps', 'For a routine inquiry, AI can turn a public course outline into a draft response. Keep account records, private contact details, and final decisions separate from the drafting step.'],
          ['Decide when to escalate', 'Route unclear or sensitive questions to a person. Before a draft is sent, a reviewer can confirm the facts, correct the tone, and decide how to handle missing information.'],
          ['Try it', 'Sketch an inquiry workflow with four steps: receive, draft, review, and respond. For each step, write who owns it and what happens if a question cannot be answered from the catalog.']
        ],
        quiz: { question: 'Where should human review happen in this workflow?', options: ['After the response is sent', 'Only when the assistant refuses to answer', 'After drafting and before sending the response'], answer: 2, explanation: 'Reviewing before sending gives the team a chance to correct facts and decide how to respond.' }
      }
    ]
  }
];
