# CourseFlow assessment walkthrough

Use fictional contact details. Keep the team access code outside the recording and share it privately with reviewers who need to test administration.

| Time | Show | Explain |
| --- | --- | --- |
| 0:00–0:40 | Dashboard and course library | CourseFlow combines learning with course guidance and an admissions queue. A visitor can explore independently or request follow-up. |
| 0:40–1:35 | Assistant, beginner web question, and linked course | The server gives the model the actual catalog and recent chat. It validates returned course IDs before adding links. |
| 1:35–2:25 | Open the course, select **Ask about this course**, and submit a fictional inquiry | The form already knows the course. The receipt gives a reference after the server saves the inquiry. |
| 2:25–3:40 | Open the protected dashboard, filter the queue, find the inquiry, and move it to **Contacted** | Use the receipt reference to connect the visitor and team views. Show the automatically recorded capture event and compare it with the later status event. |
| 3:40–4:30 | Enroll in a course and finish a knowledge check | The learning side shares the catalog and keeps its own browser-scoped progress on public deployments. |
| 4:30–5:30 | Architecture diagram and closing | Walk through the three branches of the API, explain why duplicate requests are safe, and identify where a durable deployment would store SQLite. |

## Questions to practice

- **Why use an LLM?** It can interpret flexible admissions questions and synthesize course comparisons from the catalog. The application validates links and owns all write operations.
- **What exactly is automated?** The form automatically creates a new queue entry and a workflow event in one transaction. A team member handles the human follow-up.
- **Why SQLite?** This small, single-service project needs durable storage and a way to commit two related writes together. SQLite provides both without another service.
- **What if a response fails after the server saves the inquiry?** The browser can retry with the same request ID. The server finds the existing inquiry and returns its reference.
- **What would change at higher scale?** Move storage and admin sessions to services shared across replicas. Review retention and abuse controls before inviting regular external traffic.
