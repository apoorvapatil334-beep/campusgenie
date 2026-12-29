import { Calendar, CheckCircle2, FileText, Image as ImageIcon, Megaphone, Send, Sparkles, Trash2, Upload, Users } from 'lucide-react';
import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Button } from '../components/ui/Button.tsx';
import { SelectField, TextAreaField, TextField } from '../components/ui/FormFields.tsx';
import { LanguageSelector } from '../components/ui/LanguageSelector.tsx';
import { MarkdownContent } from '../components/ui/MarkdownContent.tsx';
import { Surface } from '../components/ui/Surface.tsx';
import { TranslateBlockButton } from '../components/ui/TranslateBlockButton.tsx';
import { useAuth } from '../hooks/useAuth.tsx';
import { useLanguage } from '../hooks/useLanguage.tsx';
import { draftCommunication, scanNoticeImage } from '../services/aiService.ts';
import {
  createCampusEvent,
  deleteCampusEvent,
  listAllCampusEvents,
  publishCampusNotice,
} from '../services/firestoreService.ts';
import type { CampusEvent, EventCategory, NoticeCategory } from '../types/index.ts';
import type { CommunicationDraftResult, ScannedNoticeAnalysis } from '../types/smartCampus.ts';
import { fileToBase64, formatFileSize } from '../utils/formatters.ts';

type SmartTab = 'scanner' | 'comm' | 'events';

export function SmartCampusPage() {
  const { user, profile } = useAuth();
  const { language, setLanguage } = useLanguage();
  const [activeTab, setActiveTab] = useState<SmartTab>('scanner');

  // Scanner state
  const [noticeFile, setNoticeFile] = useState<File | null>(null);
  const [base64Notice, setBase64Notice] = useState<string>('');
  const [scanning, setScanning] = useState<string | null>(null);
  const [scannedResult, setScannedResult] = useState<ScannedNoticeAnalysis | null>(null);
  const [publishingNotice, setPublishingNotice] = useState(false);
  const [noticeNotice, setNoticeNotice] = useState<string | null>(null);

  // Comm Assistant state
  const [purpose, setPurpose] = useState('');
  const [recipientRole, setRecipientRole] = useState('Department Students');
  const [tone, setTone] = useState('Professional & Encouraging');
  const [keyPoints, setKeyPoints] = useState('');
  const [drafting, setDrafting] = useState(false);
  const [commDraft, setCommDraft] = useState<CommunicationDraftResult | null>(null);

  // Event Assistant state
  const [events, setEvents] = useState<CampusEvent[]>([]);
  const [eventTitle, setEventTitle] = useState('');
  const [eventDept, setEventDept] = useState(profile?.department || 'Computer Science');
  const [eventCat, setEventCat] = useState<EventCategory>('workshop');
  const [eventDate, setEventDate] = useState('');
  const [eventTime, setEventTime] = useState('10:00 AM - 01:00 PM');
  const [eventLoc, setEventLoc] = useState('Auditorium Hall A');
  const [eventOrganizer, setEventOrganizer] = useState(profile?.displayName || 'Faculty Council');
  const [eventDesc, setEventDesc] = useState('');
  const [creatingEvent, setCreatingEvent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listAllCampusEvents()
      .then(setEvents)
      .catch((err) => console.error(err));
  }, []);

  const handleNoticeFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setNoticeNotice(null);

    if (!file.type.startsWith('image/')) {
      setError('Please upload a valid image file (.jpg, .png, .webp) of the campus notice.');
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      setError('Image size exceeds the 12 MB limit.');
      return;
    }

    setNoticeFile(file);
    try {
      const base64 = await fileToBase64(file);
      setBase64Notice(base64);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read image file.');
    }
  };

  const handleScanNotice = async () => {
    if (!base64Notice || !noticeFile) {
      setError('Upload a notice image first.');
      return;
    }
    setScanning('Analyzing notice image with Gemini Vision...');
    setError(null);
    setNoticeNotice(null);

    try {
      const analysis = await scanNoticeImage({
        base64Image: base64Notice,
        mimeType: noticeFile.type || 'image/jpeg',
        language,
      });
      setScannedResult(analysis);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to scan notice image.');
    } finally {
      setScanning(null);
    }
  };

  const handlePublishScannedNotice = async () => {
    if (!user || !scannedResult) return;
    setPublishingNotice(true);
    setError(null);
    try {
      await publishCampusNotice({
        authorId: user.uid,
        title: scannedResult.title,
        category: scannedResult.category as NoticeCategory,
        department: scannedResult.department || profile?.department || 'General Administration',
        body: `${scannedResult.summary}\n\n${scannedResult.body}`,
        location: scannedResult.location || 'Campus Wide',
        eventDate: scannedResult.eventDate || 'Upcoming',
      });
      setNoticeNotice('Scanned notice successfully published to campus announcements.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not publish notice.');
    } finally {
      setPublishingNotice(false);
    }
  };

  const handleDraftComm = async (e: FormEvent) => {
    e.preventDefault();
    if (!purpose.trim()) return;
    setDrafting(true);
    setError(null);

    try {
      const result = await draftCommunication({
        purpose,
        recipientRole,
        tone,
        keyPoints,
        language,
      });
      setCommDraft(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to draft communication.');
    } finally {
      setDrafting(false);
    }
  };

  const handleCreateEvent = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      setError('Please sign in to manage campus events.');
      return;
    }
    if (!eventTitle.trim() || !eventDate.trim()) {
      setError('Event title and date are required.');
      return;
    }
    setCreatingEvent(true);
    setError(null);

    try {
      await createCampusEvent({
        authorId: user.uid,
        title: eventTitle.trim(),
        department: eventDept,
        category: eventCat,
        eventDate: eventDate.trim(),
        timeWindow: eventTime,
        location: eventLoc,
        organizer: eventOrganizer,
        description: eventDesc,
        status: 'upcoming',
      });
      const refreshed = await listAllCampusEvents();
      setEvents(refreshed);
      setEventTitle('');
      setEventDesc('');
      setEventDate('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create campus event.');
    } finally {
      setCreatingEvent(false);
    }
  };

  const handleDeleteEvent = async (eventId: string) => {
    if (!user) return;
    try {
      await deleteCampusEvent(eventId);
      setEvents((prev) => prev.filter((e) => e.id !== eventId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete event.');
    }
  };

  const canManageEvents = profile?.role === 'faculty' || profile?.role === 'admin';

  return (
    <div className="space-y-6">
      {/* Top Header & Sub-Navigation */}
      <Surface className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Smart Campus Hub
          </h1>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            AI Notice Scanner, Professional Communication Assistant, and Event Manager.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
          <button
            type="button"
            onClick={() => setActiveTab('scanner')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
              activeTab === 'scanner'
                ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
            }`}
          >
            AI Notice Scanner
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('comm')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
              activeTab === 'comm'
                ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
            }`}
          >
            Communication Assistant
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('events')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
              activeTab === 'events'
                ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
            }`}
          >
            Campus Events
          </button>
        </div>
      </Surface>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {/* TAB 1: AI NOTICE SCANNER */}
      {activeTab === 'scanner' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <Surface className="lg:col-span-5 space-y-4">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Upload Notice Image
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Upload a photo or screenshot of a physical college notice board, circular, or exam timetable.
            </p>

            <label
              htmlFor="notice-img-upload"
              className="block border border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-6 text-center hover:border-blue-500 bg-slate-50/60 dark:bg-slate-950/60 transition-colors cursor-pointer"
            >
              <ImageIcon className="h-6 w-6 text-blue-600 dark:text-blue-400 mx-auto" />
              <p className="mt-2 text-sm font-medium text-slate-800 dark:text-slate-200 truncate">
                {noticeFile ? noticeFile.name : 'Choose notice photo (.jpg/.png)'}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {noticeFile ? formatFileSize(noticeFile.size) : 'Image up to 12 MB'}
              </p>
              <input
                id="notice-img-upload"
                type="file"
                accept="image/*"
                onChange={handleNoticeFileChange}
                className="sr-only"
              />
            </label>

            <LanguageSelector
              id="notice-lang"
              label="Extraction Language"
              value={language}
              onChange={setLanguage}
            />

            <Button
              type="button"
              variant="primary"
              className="w-full"
              disabled={!noticeFile || Boolean(scanning)}
              loading={Boolean(scanning)}
              onClick={() => void handleScanNotice()}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Scan & Extract Notice</span>
            </Button>
          </Surface>

          <Surface className="lg:col-span-7 space-y-5">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Extracted Notice Insights
            </h2>

            {noticeNotice && (
              <div className="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{noticeNotice}</span>
              </div>
            )}

            {!scannedResult ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-12 text-center">
                Upload a notice image on the left and run the AI scanner to extract titles, dates, locations, and summaries.
              </p>
            ) : (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
                      {scannedResult.category} · {scannedResult.department}
                    </span>
                    <span className="text-xs font-mono text-slate-500">
                      Date: {scannedResult.eventDate} | Loc: {scannedResult.location}
                    </span>
                  </div>
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    {scannedResult.title}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {scannedResult.summary}
                  </p>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">Full Notice Text</p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap leading-relaxed p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    {scannedResult.body}
                  </p>
                </div>

                {canManageEvents && user && (
                  <Button
                    type="button"
                    variant="purple"
                    loading={publishingNotice}
                    onClick={() => void handlePublishScannedNotice()}
                  >
                    <Megaphone className="h-3.5 w-3.5" />
                    <span>Publish to Campus Announcements</span>
                  </Button>
                )}
              </div>
            )}
          </Surface>
        </div>
      )}

      {/* TAB 2: COMMUNICATION ASSISTANT */}
      {activeTab === 'comm' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <Surface className="lg:col-span-5 space-y-4">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              AI Communication Assistant
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Draft professional faculty announcements, student formal requests, or departmental emails.
            </p>

            <form onSubmit={handleDraftComm} className="space-y-4">
              <TextField
                id="comm-purpose"
                label="Purpose or Subject"
                required
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                placeholder="e.g., Requesting extension for database project deadline"
              />
              <div className="grid grid-cols-2 gap-3">
                <TextField
                  id="comm-audience"
                  label="Recipient Audience"
                  value={recipientRole}
                  onChange={(e) => setRecipientRole(e.target.value)}
                  placeholder="e.g., Professor Miller"
                />
                <TextField
                  id="comm-tone"
                  label="Tone"
                  value={tone}
                  onChange={(e) => setTone(e.target.value)}
                  placeholder="Formal & Polite"
                />
              </div>
              <LanguageSelector
                id="comm-lang"
                label="Draft Language"
                value={language}
                onChange={setLanguage}
              />
              <TextAreaField
                id="comm-points"
                label="Key Details to Include"
                rows={3}
                value={keyPoints}
                onChange={(e) => setKeyPoints(e.target.value)}
                placeholder="Mention medical reasons or team progress..."
              />
              <Button type="submit" variant="purple" className="w-full" loading={drafting}>
                <Send className="h-3.5 w-3.5" />
                <span>Draft Communication</span>
              </Button>
            </form>
          </Surface>

          <Surface className="lg:col-span-7 space-y-5">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Generated Draft
            </h2>

            {!commDraft ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-12 text-center">
                Specify communication requirements on the left to generate a clear, professional draft.
              </p>
            ) : (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-2">
                  <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">Subject Line</p>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    {commDraft.subject}
                  </p>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">Message Body</p>
                  <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                    {commDraft.body}
                  </div>
                </div>

                {commDraft.suggestedActionItems.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">Suggested Action Items</p>
                    <ul className="list-disc list-inside text-xs text-slate-600 dark:text-slate-400 space-y-1">
                      {commDraft.suggestedActionItems.map((act, i) => (
                        <li key={i}>{act}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <TranslateBlockButton sourceText={`Subject: ${commDraft.subject}\n\n${commDraft.body}`} kind="general" />
              </div>
            )}
          </Surface>
        </div>
      )}

      {/* TAB 3: CAMPUS EVENTS */}
      {activeTab === 'events' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {canManageEvents && (
            <Surface className="lg:col-span-5 space-y-4">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Schedule Campus Event
              </h2>
              <form onSubmit={handleCreateEvent} className="space-y-3">
                <TextField
                  id="ev-title"
                  label="Event Title"
                  required
                  value={eventTitle}
                  onChange={(e) => setEventTitle(e.target.value)}
                  placeholder="Annual Hackathon 2026"
                />
                <div className="grid grid-cols-2 gap-3">
                  <TextField
                    id="ev-dept"
                    label="Department"
                    value={eventDept}
                    onChange={(e) => setEventDept(e.target.value)}
                  />
                  <SelectField
                    id="ev-cat"
                    label="Category"
                    value={eventCat}
                    onChange={(e) => setEventCat(e.target.value as EventCategory)}
                  >
                    <option value="academic">Academic</option>
                    <option value="workshop">Workshop</option>
                    <option value="seminar">Seminar</option>
                    <option value="cultural">Cultural</option>
                    <option value="career">Career</option>
                  </SelectField>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <TextField
                    id="ev-date"
                    label="Date"
                    required
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    placeholder="Jan 15, 2027"
                  />
                  <TextField
                    id="ev-time"
                    label="Time"
                    value={eventTime}
                    onChange={(e) => setEventTime(e.target.value)}
                  />
                </div>
                <TextField
                  id="ev-loc"
                  label="Location"
                  value={eventLoc}
                  onChange={(e) => setEventLoc(e.target.value)}
                />
                <TextAreaField
                  id="ev-desc"
                  label="Description"
                  rows={2}
                  value={eventDesc}
                  onChange={(e) => setEventDesc(e.target.value)}
                  placeholder="Details for attendees..."
                />
                <Button type="submit" variant="purple" className="w-full" loading={creatingEvent}>
                  <Calendar className="h-3.5 w-3.5" />
                  <span>Publish Event</span>
                </Button>
              </form>
            </Surface>
          )}

          <Surface className={`${canManageEvents ? 'lg:col-span-7' : 'lg:col-span-12'} space-y-4`}>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Upcoming Campus Events ({events.length})
            </h2>

            {events.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-8">
                No upcoming events scheduled right now.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {events.map((ev) => (
                  <div
                    key={ev.id}
                    className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-2 flex flex-col justify-between"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 uppercase">
                          {ev.category} · {ev.department}
                        </span>
                        {canManageEvents && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteEvent(ev.id)}
                            className="p-1 text-slate-400 hover:text-red-600 transition-colors cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                        {ev.title}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                        {ev.description}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                      <span>{ev.eventDate} ({ev.timeWindow})</span>
                      <span>{ev.location}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Surface>
        </div>
      )}
    </div>
  );
}
