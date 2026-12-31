import { BookOpen, ClipboardCheck, FlaskConical, Layers3, LockKeyhole } from 'lucide-react';

export type ResourceType = 'Guide' | 'Checklist' | 'Workflow' | 'Explainer';
export type Audience = 'Institution leaders' | 'Administrators' | 'Lecturers' | 'Researchers';
export type Resource = {
  id: string;
  type: ResourceType;
  audience: Audience[];
  readTime: string;
  title: string;
  description: string;
  icon: typeof BookOpen;
  sections: { title: string; points: string[] }[];
};

export const resources: Resource[] = [
  {
    id: 'academic-structure',
    type: 'Guide',
    audience: ['Institution leaders', 'Administrators'],
    readTime: '4 min',
    title: 'Start with a clear academic structure',
    description: 'A practical order for mapping the academic units and terms your institution works with.',
    icon: Layers3,
    sections: [
      { title: 'Work from the top down', points: ['Confirm the academic sessions and semesters your institution uses.', 'Map faculties, departments, and programmes before entering course details.', 'Keep course ownership and programme relationships clear for the people who maintain them.'] },
      { title: 'Make the structure usable', points: ['Agree on names and codes before creating records.', 'Check that the structure reflects how your institution actually teaches.', 'Review permissions with the staff who will manage academic records.'] },
    ],
  },
  {
    id: 'term-readiness',
    type: 'Checklist',
    audience: ['Administrators', 'Lecturers'],
    readTime: '3 min',
    title: 'A calmer start to the academic term',
    description: 'A short readiness review for the schedules, classes, and learning work that need to line up.',
    icon: ClipboardCheck,
    sections: [
      { title: 'Before teaching begins', points: ['Confirm the active session, semester, and course structure.', 'Check class schedules and resolve room, lecturer, and class conflicts before publishing.', 'Make sure teaching staff can find the classes and learners relevant to their role.'] },
      { title: 'Keep the loop connected', points: ['Agree how learning materials and assignments will be shared.', 'Set expectations for recording attendance and returning feedback.', 'Review what needs approval before results are visible to learners.'] },
    ],
  },
  {
    id: 'course-to-learning',
    type: 'Workflow',
    audience: ['Lecturers', 'Administrators'],
    readTime: '4 min',
    title: 'From course structure to learning activity',
    description: 'See how a course, class, learning material, assignment, and assessment fit into a teaching workflow.',
    icon: BookOpen,
    sections: [
      { title: 'A connected sequence', points: ['Set up the course within its programme and academic period.', 'Use class membership and schedules as context for teaching activity.', 'Organize learning materials and assignments around the class.', 'Record attendance and assessment in their relevant workflows.'] },
      { title: 'Keep decisions legible', points: ['Use clear course and class names.', 'Give learners useful instructions and due dates.', 'Follow your institution’s review and publication rules for grades.'] },
    ],
  },
  {
    id: 'research-references',
    type: 'Guide',
    audience: ['Researchers', 'Institution leaders'],
    readTime: '4 min',
    title: 'Make research references easier to verify',
    description: 'A straightforward way to keep project documents, reference details, and review in context.',
    icon: FlaskConical,
    sections: [
      { title: 'Keep the source close to the work', points: ['Use one project workspace for its members, files, notes, milestones, and references.', 'Capture the bibliographic details you can verify from the source.', 'Keep supervisor feedback attached to the relevant research work.'] },
      { title: 'Treat missing details honestly', points: ['Check author, title, year, and publication details against the source.', 'Do not fill gaps by guessing; mark incomplete records for follow-up.', 'Review the generated bibliography before using it in a submission.'] },
    ],
  },
  {
    id: 'institution-access',
    type: 'Explainer',
    audience: ['Institution leaders', 'Administrators'],
    readTime: '3 min',
    title: 'What institution-scoped access means',
    description: 'A plain-language overview of memberships, roles, and the boundaries around institutional records.',
    icon: LockKeyhole,
    sections: [
      { title: 'Access has an institution context', points: ['A person enters an institution workspace through an active membership.', 'Roles determine which actions are available within that membership.', 'Access to one institution is not a reason to expose another institution’s records.'] },
      { title: 'Good administration still matters', points: ['Invite people to the right institution and assign only the roles they need.', 'Review membership changes as responsibilities change.', 'Use audit history and approval workflows for sensitive actions where provided.'] },
    ],
  },
];
