import { ArrowRight, BookOpen, Building2, FileText, Languages } from 'lucide-react';
import { LANGUAGE_LABELS } from '../../config/languages.ts';
import type { SupportedLanguage, UserRole } from '../../types/index.ts';
import { CampusLogo } from '../layout/CampusLogo.tsx';

const SUGGESTED_QUESTIONS: Record<UserRole, Array<{ title: string; prompt: string }>> = {
  student: [
    {
      title: 'Exam Study Plan',
      prompt: 'How should I organize a 2-week exam study schedule for 4 finals?',
    },
    {
      title: 'Concept Comparison',
      prompt: 'Explain the key differences between stacks, queues, and priority heaps with examples.',
    },
    {
      title: 'Advising Checklist',
      prompt: 'What questions should I ask my academic advisor before course drop/add?',
    },
    {
      title: 'Research Paper Outline',
      prompt: 'Help me structure an undergraduate literature review in computer science.',
    },
  ],
  faculty: [
    {
      title: 'Capstone Rubric',
      prompt: 'Draft a clear grading rubric for an undergraduate capstone presentation.',
    },
    {
      title: 'Seminar Prompts',
      prompt: 'Suggest 5 active-learning discussion prompts for a 50-minute seminar.',
    },
    {
      title: 'Midterm Check-In',
      prompt: 'Write an encouraging midterm check-in announcement for students.',
    },
    {
      title: 'Syllabus Policy',
      prompt: 'Draft a clear, constructive academic integrity and AI citation clause for a syllabus.',
    },
  ],
  admin: [
    {
      title: 'Campus Advisory',
      prompt: 'Outline a communication checklist for campus inclement weather closures.',
    },
    {
      title: 'Facility Utilization',
      prompt: 'Draft an executive summary template for quarterly library and lab utilization.',
    },
    {
      title: 'Orientation Plan',
      prompt: 'How can academic departments coordinate student orientation onboarding effectively?',
    },
    {
      title: 'Policy Digest',
      prompt: 'Summarize best practices for communicating registration deadline updates to students.',
    },
  ],
};

export function ChatWelcomeState({
  role,
  language = 'en',
  onSelectPrompt,
}: {
  role: UserRole;
  language?: SupportedLanguage;
  onSelectPrompt: (prompt: string) => void;
}) {
  const suggestions = SUGGESTED_QUESTIONS[role];
  const activeLangMeta = LANGUAGE_LABELS[language] || LANGUAGE_LABELS.en;

  return (
    <div className="max-w-3xl mx-auto py-8 px-2 space-y-8">
      {/* Blue & Purple Gradient Header Hero */}
      <div className="rounded-2xl bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-700 p-7 sm:p-8 text-white shadow-sm">
        <div className="flex items-center gap-3.5">
          <div className="h-11 w-11 rounded-xl bg-white/15 backdrop-blur-xs flex items-center justify-center shrink-0">
            <CampusLogo size={28} />
          </div>
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              Hello! Welcome to CampusGenie.
            </h1>
            <p className="mt-1 text-sm sm:text-base text-blue-100">
              Your intelligent campus companion.
            </p>
          </div>
        </div>
        <div className="mt-5 pt-4 border-t border-white/15 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-blue-100">
          <span className="inline-flex items-center gap-1.5">
            <BookOpen className="h-3.5 w-3.5" />
            Coursework & Study Help
          </span>
          <span className="inline-flex items-center gap-1.5">
            <FileText className="h-3.5 w-3.5" />
            Attach PDFs, Images, or Notes
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Languages className="h-3.5 w-3.5" />
            English · ಕನ್ನಡ · हिन्दी · தமிழ் · తెలుగు
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Building2 className="h-3.5 w-3.5" />
            Campus Guidance & Operations
          </span>
        </div>
      </div>

      {/* Quick Campus Topics Chips */}
      <div className="space-y-2">
        <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
          Try asking CampusGenie:
        </p>
        <div className="flex flex-wrap gap-2">
          {[
            { label: '👋 Say Hi', query: 'hi' },
            { label: '📅 Timetable', query: 'timetable' },
            { label: '🛏️ Hostel', query: 'hostel' },
            { label: '💳 Fees', query: 'fees' },
            { label: '💼 Placement', query: 'placement' },
            { label: '📚 Library', query: 'library' },
            { label: '☕ Canteen', query: 'canteen' },
            { label: '📄 PDF Documents', query: 'pdf' },
          ].map((topic) => (
            <button
              key={topic.query}
              type="button"
              onClick={() => onSelectPrompt(topic.query)}
              className="px-3 py-1.5 rounded-lg text-xs font-medium border border-blue-200 dark:border-blue-900 bg-blue-50/70 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900 transition-colors cursor-pointer"
            >
              {topic.label}
            </button>
          ))}
        </div>
      </div>

      {/* Suggested Questions Grid */}
      <div className="space-y-3">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Suggested questions for {role === 'admin' ? 'administrators' : role === 'faculty' ? 'faculty' : 'students'}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {suggestions.map((item) => (
            <button
              key={item.title}
              type="button"
              onClick={() => onSelectPrompt(item.prompt)}
              className="group text-left p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-500 dark:hover:border-blue-500 transition-colors cursor-pointer flex flex-col justify-between gap-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-xs font-semibold text-blue-700 dark:text-blue-400">
                  {item.title}
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-transform group-hover:translate-x-0.5" />
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {item.prompt}
              </p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
