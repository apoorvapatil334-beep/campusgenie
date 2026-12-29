import { BookOpen, CheckCircle2, ChevronLeft, ChevronRight, RotateCw, Save, Trash2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '../components/ui/Button.tsx';
import { EmptyState } from '../components/ui/EmptyState.tsx';
import { SelectField, TextAreaField, TextField } from '../components/ui/FormFields.tsx';
import { LanguageSelector } from '../components/ui/LanguageSelector.tsx';
import { Surface } from '../components/ui/Surface.tsx';
import { TranslateBlockButton } from '../components/ui/TranslateBlockButton.tsx';
import { CAMPUS_ASSETS } from '../config/campusData.ts';
import { useAuth } from '../hooks/useAuth.tsx';
import { useLanguage } from '../hooks/useLanguage.tsx';
import { generateStudyMaterial } from '../services/aiService.ts';
import { deleteStudySet, listStudySets, saveStudySet } from '../services/firestoreService.ts';
import type { GeneratedStudyMaterial, StudyMode, StudySetRecord } from '../types/index.ts';
import { formatTimestamp } from '../utils/formatters.ts';

export function StudyAssistantPage() {
  const { user, authReady } = useAuth();
  const { language, setLanguage } = useLanguage();
  const [subject, setSubject] = useState('Computer Science');
  const [topic, setTopic] = useState('');
  const [mode, setMode] = useState<StudyMode>('guide');
  const [difficulty, setDifficulty] = useState<'introductory' | 'intermediate' | 'advanced'>('intermediate');
  const [notes, setNotes] = useState('');

  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [material, setMaterial] = useState<GeneratedStudyMaterial | null>(null);

  // Flashcard state
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  // Quiz state
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});
  const [savedSets, setSavedSets] = useState<StudySetRecord[]>([]);
  const [deskImgFailed, setDeskImgFailed] = useState(false);

  useEffect(() => {
    if (!authReady || !user) {
      setSavedSets([]);
      return;
    }
    listStudySets(user.uid)
      .then(setSavedSets)
      .catch((err) => console.error(err));
  }, [authReady, user]);

  const handleGenerate = async (e: FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) return;
    setGenerating(true);
    setError(null);
    setSavedNotice(null);
    setCardIndex(0);
    setFlipped(false);
    setSelectedAnswers({});

    try {
      const result = await generateStudyMaterial({
        topic,
        subject,
        mode,
        notes,
        difficulty,
        language,
      });
      setMaterial(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate study material.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveSet = async () => {
    if (!user || !material) return;
    setSaving(true);
    setError(null);
    try {
      const compiledSummary = [
        material.overview,
        '',
        'Key Takeaways:',
        ...material.keyPoints.map((k) => `- ${k}`),
      ].join('\n');

      await saveStudySet({
        uid: user.uid,
        title: material.title,
        subject,
        mode,
        summary: compiledSummary,
      });
      const updated = await listStudySets(user.uid);
      setSavedSets(updated);
      setSavedNotice('Study set saved to your account.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save study set.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSet = async (setId: string) => {
    if (!user) return;
    try {
      await deleteStudySet(user.uid, setId);
      setSavedSets((prev) => prev.filter((s) => s.id !== setId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete study set.');
    }
  };

  const currentCard = material?.flashcards?.[cardIndex];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Configuration Column */}
      <div className="lg:col-span-4 space-y-6">
        <Surface>
          <div className="flex items-center justify-between gap-3 mb-4">
            <h1 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Study Assistant
            </h1>
            <span className="text-xs text-violet-700 dark:text-violet-400 font-medium">AI Tutor</span>
          </div>

          <form onSubmit={handleGenerate} className="space-y-4">
            <TextField
              id="study-subject"
              label="Course / Subject"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g., Organic Chemistry"
            />
            <TextField
              id="study-topic"
              label="Topic or Chapter"
              required
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g., Dynamic Programming & Memoization"
            />
            <div className="grid grid-cols-2 gap-3">
              <SelectField
                id="study-mode"
                label="Focus Mode"
                value={mode}
                onChange={(e) => setMode(e.target.value as StudyMode)}
              >
                <option value="guide">Study Guide</option>
                <option value="flashcards">Flashcards</option>
                <option value="quiz">Practice Quiz</option>
                <option value="breakdown">Breakdown</option>
              </SelectField>
              <SelectField
                id="study-difficulty"
                label="Level"
                value={difficulty}
                onChange={(e) =>
                  setDifficulty(e.target.value as 'introductory' | 'intermediate' | 'advanced')
                }
              >
                <option value="introductory">Introductory</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </SelectField>
            </div>
            <LanguageSelector
              id="study-language"
              label="Output Language"
              value={language}
              onChange={setLanguage}
            />
            <TextAreaField
              id="study-notes"
              label="Optional Lecture Notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Paste key formulas, definitions, or syllabus objectives..."
            />
            <Button type="submit" variant="purple" className="w-full" loading={generating}>
              Generate Study Kit
            </Button>
          </form>
        </Surface>

        {/* Saved Study Sets */}
        <Surface padding="sm" className="space-y-3">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Saved Study Sets
          </h2>
          {!user ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Sign in to save generated study kits to your library.
            </p>
          ) : savedSets.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No saved study sets yet.
            </p>
          ) : (
            <ul className="space-y-2">
              {savedSets.map((s) => (
                <li
                  key={s.id}
                  className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 flex items-start justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {s.title}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {s.subject} · {formatTimestamp(s.createdAt)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDeleteSet(s.id)}
                    aria-label="Delete study set"
                    className="p-1 text-slate-400 hover:text-red-600 transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Surface>
      </div>

      {/* Right Interactive Study Stage */}
      <div className="lg:col-span-8 space-y-6">
        {error && (
          <div className="p-4 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        {savedNotice && (
          <div className="p-4 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{savedNotice}</span>
          </div>
        )}

        {!material ? (
          <Surface padding="none" className="overflow-hidden">
            {!deskImgFailed && (
              <div className="h-48 overflow-hidden border-b border-slate-200 dark:border-slate-800">
                <img
                  src={CAMPUS_ASSETS.STUDY_DESK}
                  alt="Organized university study desk"
                  referrerPolicy="no-referrer"
                  onError={() => setDeskImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              </div>
            )}
            <div className="p-8">
              <EmptyState
                icon={<BookOpen className="h-5 w-5" />}
                title="Generate a Structured Study Kit"
                description="Enter your subject and topic on the left to build a tailored overview, interactive flashcards, and self-graded practice questions."
              />
            </div>
          </Surface>
        ) : (
          <div className="space-y-6">
            {/* Overview & Takeaways */}
            <Surface>
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
                    {subject} · {difficulty}
                  </p>
                  <h2 className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white">
                    {material.title}
                  </h2>
                </div>
                {user && (
                  <Button variant="outline" size="sm" loading={saving} onClick={handleSaveSet}>
                    <Save className="h-3.5 w-3.5" />
                    <span>Save Kit</span>
                  </Button>
                )}
              </div>
              <p className="mt-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {material.overview}
              </p>

              <div className="mt-5 pt-5 border-t border-slate-200 dark:border-slate-800">
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Core Takeaways
                </h3>
                <ul className="mt-3 space-y-2">
                  {material.keyPoints.map((kp, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300">
                      <span className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400 mt-0.5 tabular-nums">
                        0{idx + 1}.
                      </span>
                      <span>{kp}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800">
                <TranslateBlockButton
                  sourceText={[
                    `### ${material.title}`,
                    material.overview,
                    '#### Core Takeaways',
                    ...material.keyPoints.map((k, i) => `${i + 1}. ${k}`),
                  ].join('\n\n')}
                  kind="academic"
                />
              </div>
            </Surface>

            {/* Interactive Flashcards */}
            {material.flashcards.length > 0 && currentCard && (
              <Surface>
                <div className="flex items-center justify-between gap-4 mb-4">
                  <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                    Interactive Flashcards
                  </h3>
                  <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    Card {cardIndex + 1} / {material.flashcards.length}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setFlipped((f) => !f)}
                  className="w-full min-h-[170px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/70 p-6 flex flex-col items-center justify-center text-center hover:border-violet-400 dark:hover:border-violet-600 transition-colors cursor-pointer"
                >
                  <p className="text-xs font-medium text-violet-700 dark:text-violet-400 mb-2">
                    {flipped ? 'Answer / Explanation' : 'Prompt — Click to Flip'}
                  </p>
                  <p className="font-display text-base sm:text-lg font-medium text-slate-900 dark:text-slate-100 max-w-xl leading-relaxed">
                    {flipped ? currentCard.back : currentCard.front}
                  </p>
                </button>

                <div className="mt-4 flex items-center justify-between">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={cardIndex === 0}
                    onClick={() => {
                      setCardIndex((i) => Math.max(0, i - 1));
                      setFlipped(false);
                    }}
                  >
                    <ChevronLeft className="h-4 w-4" />
                    <span>Previous</span>
                  </Button>
                  <Button type="button" variant="ghost" size="sm" onClick={() => setFlipped((f) => !f)}>
                    <RotateCw className="h-3.5 w-3.5" />
                    <span>Flip Card</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={cardIndex === material.flashcards.length - 1}
                    onClick={() => {
                      setCardIndex((i) => Math.min(material.flashcards.length - 1, i + 1));
                      setFlipped(false);
                    }}
                  >
                    <span>Next</span>
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </Surface>
            )}

            {/* Self-Check Quiz */}
            {material.quizQuestions.length > 0 && (
              <Surface className="space-y-5">
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Practice Check
                </h3>
                <div className="space-y-6">
                  {material.quizQuestions.map((q, qIdx) => {
                    const chosen = selectedAnswers[qIdx];
                    const hasAnswered = chosen !== undefined;
                    return (
                      <div key={qIdx} className="space-y-2.5 pb-5 border-b border-slate-200 dark:border-slate-800 last:border-0 last:pb-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {qIdx + 1}. {q.question}
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {q.options.map((opt, oIdx) => {
                            const isSelected = chosen === oIdx;
                            const isCorrect = q.correctIndex === oIdx;
                            let styleClass =
                              'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:border-blue-400';

                            if (hasAnswered) {
                              if (isCorrect) {
                                styleClass =
                                  'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200';
                              } else if (isSelected) {
                                styleClass =
                                  'border-red-500 bg-red-50 dark:bg-red-950/40 text-red-900 dark:text-red-200';
                              }
                            }

                            return (
                              <button
                                key={oIdx}
                                type="button"
                                onClick={() => setSelectedAnswers((prev) => ({ ...prev, [qIdx]: oIdx }))}
                                className={`text-left px-3.5 py-2.5 rounded-lg border text-xs transition-colors cursor-pointer ${styleClass}`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                        {hasAnswered && (
                          <p className="text-xs text-slate-600 dark:text-slate-400 pt-1">
                            {chosen === q.correctIndex ? 'Correct — ' : 'Review — '}
                            {q.explanation}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </Surface>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
