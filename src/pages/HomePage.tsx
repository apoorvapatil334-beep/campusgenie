import { ArrowRight, BookOpen, Building2, FileText, GraduationCap, MessageSquare, Mic, ShieldCheck, Users } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../components/ui/Button.tsx';
import { MongoStatusBanner } from '../components/ui/MongoStatusBanner.tsx';
import { SectionHeader, Surface } from '../components/ui/Surface.tsx';
import { CAMPUS_ASSETS } from '../config/campusData.ts';
import { ROUTES, getDashboardRouteForRole } from '../config/routes.ts';
import { useAuth } from '../hooks/useAuth.tsx';

type AudienceTab = 'student' | 'faculty' | 'admin';

const AUDIENCE_WORKFLOWS: Record<
  AudienceTab,
  {
    headline: string;
    summary: string;
    actions: Array<{ title: string; detail: string; to: string; cta: string }>;
  }
> = {
  student: {
    headline: 'Navigate coursework, syllabi, and campus life in one place',
    summary:
      'Turn dense lecture PDFs into exam questions, generate interactive flashcard decks, and get immediate answers on registration, library hours, and academic advising.',
    actions: [
      {
        title: 'Syllabus & Paper Analysis',
        detail: 'Upload course syllabi or research PDFs to extract deadlines and core concepts.',
        to: ROUTES.PDF_ANALYZER,
        cta: 'Open PDF Analyzer',
      },
      {
        title: 'Interactive Study Sets',
        detail: 'Build quizzes and flip-card decks tailored to your subject and difficulty level.',
        to: ROUTES.STUDY_ASSISTANT,
        cta: 'Open Study Assistant',
      },
    ],
  },
  faculty: {
    headline: 'Streamline lecture preparation, rubrics, and student guidance',
    summary:
      'Draft practice assessments from reading packets, refine assignment prompts with academic tone controls, and direct students to verified campus facilities.',
    actions: [
      {
        title: 'Faculty AI Assistant',
        detail: 'Switch the AI Chatbot into Faculty mode for curriculum planning and rubric drafts.',
        to: ROUTES.CHATBOT,
        cta: 'Launch Faculty Chat',
      },
      {
        title: 'Assessment Question Generator',
        detail: 'Create seminar discussion prompts and answer keys directly from uploaded PDFs.',
        to: ROUTES.PDF_ANALYZER,
        cta: 'Analyze Course PDF',
      },
    ],
  },
  admin: {
    headline: 'Coordinate campus operations, notices, and policy communication',
    summary:
      'Publish verified campus-wide advisories in Campus Information, draft clear operational summaries, and test voice-accessible campus help workflows.',
    actions: [
      {
        title: 'Campus Notices & Directory',
        detail: 'Publish live announcements and review building hours across academic quads.',
        to: ROUTES.CAMPUS_INFO,
        cta: 'Manage Campus Info',
      },
      {
        title: 'Hands-Free Voice Desk',
        detail: 'Test spoken campus inquiries with real-time speech transcription and synthesis.',
        to: ROUTES.VOICE_ASSISTANT,
        cta: 'Open Voice Assistant',
      },
    ],
  },
};

const CORE_MODULES = [
  {
    title: 'AI Chatbot',
    meta: 'Streaming · Role-Aware',
    description: 'Ask academic, advising, or campus operations questions with saved conversation threads.',
    to: ROUTES.CHATBOT,
    icon: <MessageSquare className="h-5 w-5 text-blue-600 dark:text-blue-400" />,
  },
  {
    title: 'Study Assistant',
    meta: 'Flashcards · Quizzes',
    description: 'Generate structured study guides, flip cards, and self-graded practice quizzes.',
    to: ROUTES.STUDY_ASSISTANT,
    icon: <BookOpen className="h-5 w-5 text-violet-600 dark:text-violet-400" />,
  },
  {
    title: 'PDF Analyzer',
    meta: 'Documents · Q&A',
    description: 'Upload lecture handouts, syllabi, or policy PDFs for structured summaries and Q&A.',
    to: ROUTES.PDF_ANALYZER,
    icon: <FileText className="h-5 w-5 text-blue-600 dark:text-blue-400" />,
  },
  {
    title: 'Voice Assistant',
    meta: 'Speech · Audio Reply',
    description: 'Speak naturally using your microphone and receive synthesized voice responses.',
    to: ROUTES.VOICE_ASSISTANT,
    icon: <Mic className="h-5 w-5 text-violet-600 dark:text-violet-400" />,
  },
];

export function HomePage() {
  const { user, profile, isEmailVerified, isBootstrappedAdmin } = useAuth();
  const [activeAudience, setActiveAudience] = useState<AudienceTab>('student');
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const workflow = AUDIENCE_WORKFLOWS[activeAudience];
  const dashboardRoute = getDashboardRouteForRole(profile?.role, isBootstrappedAdmin);

  return (
    <div className="space-y-10">
      {/* Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <Surface padding="lg" className="lg:col-span-7 flex flex-col justify-between">
          <div>
            <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
              CampusGenie Unified Workspace
            </p>
            <h1 className="mt-3 font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight [text-wrap:balance]">
              One Platform. Every Campus Need. Powered by AI.
            </h1>
            <p className="mt-4 text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
              Connecting students, faculty members, and campus administrators with intelligent chat,
              structured study tools, PDF document analysis, voice assistance, and live campus directories.
            </p>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            {user && isEmailVerified ? (
              <Link to={dashboardRoute}>
                <Button size="lg" variant="primary">
                  <span>Open My Dashboard</span>
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            ) : (
              <Link to={ROUTES.CHATBOT}>
                <Button size="lg" variant="primary">
                  <span>Start AI Conversation</span>
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            )}
            <Link to={ROUTES.CAMPUS_INFO}>
              <Button size="lg" variant="outline">
                <Building2 className="h-4 w-4" />
                <span>Explore Campus Directory</span>
              </Button>
            </Link>
          </div>
        </Surface>

        <div className="lg:col-span-5 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 relative min-h-[260px]">
          {!heroImgFailed ? (
            <img
              src={CAMPUS_ASSETS.HERO_ARCHITECTURE}
              alt="Modern university library and innovation center"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full min-h-[260px] flex flex-col items-center justify-center p-6 bg-gradient-to-br from-blue-50 to-violet-50 dark:from-slate-900 dark:to-indigo-950">
              <GraduationCap className="h-10 w-10 text-blue-600 dark:text-blue-400" />
              <p className="mt-3 font-display text-sm font-semibold text-slate-800 dark:text-slate-200">
                CampusGenie Academic Commons
              </p>
            </div>
          )}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/80 via-slate-950/35 to-transparent p-5">
            <p className="text-xs text-slate-200">
              {user && profile
                ? `Signed in as ${profile.displayName} · ${profile.department}`
                : 'Ready for students, faculty, and administration'}
            </p>
          </div>
        </div>
      </section>

      <MongoStatusBanner />

      {/* 4-Column AI Modules Strip */}
      <section className="space-y-4">
        <SectionHeader
          title="Intelligent Campus Tools"
          subtitle="Direct access to every AI assistant module from a single workspace."
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {CORE_MODULES.map((mod) => (
            <Link
              key={mod.to}
              to={mod.to}
              className="group bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 hover:border-blue-400 dark:hover:border-blue-600 transition-colors flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="h-9 w-9 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                    {mod.icon}
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors" />
                </div>
                <h3 className="mt-4 font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  {mod.title}
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{mod.meta}</p>
                <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {mod.description}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Role-Based Workflows */}
      <Surface padding="lg">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-100">
              Built for Every Campus Role
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Select a role to view tailored workflows and launch the right assistant.
            </p>
          </div>
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg self-start">
            <button
              type="button"
              onClick={() => setActiveAudience('student')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeAudience === 'student'
                  ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <GraduationCap className="h-3.5 w-3.5" />
              <span>Students</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveAudience('faculty')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeAudience === 'faculty'
                  ? 'bg-white dark:bg-slate-900 text-violet-700 dark:text-violet-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              <span>Faculty</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveAudience('admin')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeAudience === 'admin'
                  ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Administrators</span>
            </button>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5">
            <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              {workflow.headline}
            </h3>
            <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {workflow.summary}
            </p>
          </div>
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {workflow.actions.map((act) => (
              <div
                key={act.title}
                className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 flex flex-col justify-between"
              >
                <div>
                  <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {act.title}
                  </h4>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {act.detail}
                  </p>
                </div>
                <div className="mt-4">
                  <Link
                    to={act.to}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
                  >
                    <span>{act.cta}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </Surface>
    </div>
  );
}
