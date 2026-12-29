/**
 * CampusGenie Offline Rule-Based Chatbot Engine
 * Operates 100% locally in the browser with localStorage persistence.
 * Zero external API keys or server requirements.
 */

export interface LocalChatSession {
  id: string;
  title: string;
  roleContext: string;
  createdAt: number;
  updatedAt: number;
}

export interface LocalChatMessage {
  id: string;
  sessionId: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
}

const STORAGE_SESSIONS_KEY = 'campusgenie_local_chat_sessions';
const STORAGE_MESSAGES_PREFIX = 'campusgenie_local_chat_messages_';

/**
 * Returns rule-based response for student, faculty, and administrative queries.
 * Strict responses for 'hi', 'timetable', 'hostel', 'fees', 'placement', 'library', 'canteen', 'pdf'.
 */
export function getOfflineChatbotReply(userInput: string): string {
  const normalized = userInput.trim().toLowerCase();

  // 1. "hi" or greetings
  const isGreeting =
    normalized === 'hi' ||
    normalized === 'hi!' ||
    normalized === 'hi.' ||
    normalized.startsWith('hi ') ||
    normalized === 'hello' ||
    normalized === 'hello!' ||
    normalized === 'hey' ||
    normalized === 'hey!' ||
    normalized === 'namaste' ||
    normalized === 'namaskara' ||
    normalized === 'vanakkam';

  if (isGreeting) {
    return 'Hello! I am CampusGenie. Ask me about timetable, hostel, fees, placement, library, canteen.';
  }

  // 2. "timetable"
  if (
    normalized.includes('timetable') ||
    normalized.includes('schedule') ||
    normalized.includes('routine') ||
    normalized.includes('class time')
  ) {
    return 'Timetable: Classes run Monday through Friday from 9:00 AM to 4:30 PM. Department lab sessions are scheduled from 2:00 PM to 4:00 PM. Weekends are official holidays.';
  }

  // 3. "hostel"
  if (
    normalized.includes('hostel') ||
    normalized.includes('dorm') ||
    normalized.includes('room') ||
    normalized.includes('accommodation')
  ) {
    return 'Hostel: Campus hostels provide furnished single and shared rooms, 24/7 security, high-speed Wi-Fi, and mess facilities serving breakfast, lunch, and dinner. Evening curfew check-in is 9:30 PM.';
  }

  // 4. "fees"
  if (
    normalized.includes('fee') ||
    normalized.includes('fees') ||
    normalized.includes('tuition') ||
    normalized.includes('payment') ||
    normalized.includes('dues')
  ) {
    return 'Fees: Semester tuition and examination fees can be paid online via the student accounts portal before the 15th of each semester. Contact the accounts office for payment receipts and inquiries.';
  }

  // 5. "placement"
  if (
    normalized.includes('placement') ||
    normalized.includes('placements') ||
    normalized.includes('job') ||
    normalized.includes('recruit') ||
    normalized.includes('package') ||
    normalized.includes('internship')
  ) {
    return 'Placement: Campus recruitment drives commence in Semester 7. Over 150+ technology, core engineering, and consulting firms visit annually with an average package of 6.5 LPA and a 92% placement rate.';
  }

  // 6. "library"
  if (
    normalized.includes('library') ||
    normalized.includes('book') ||
    normalized.includes('books') ||
    normalized.includes('reading room') ||
    normalized.includes('journal')
  ) {
    return 'Library: The Central Library is open from 8:00 AM to 8:00 PM on weekdays. Students can borrow up to 4 books with their college ID card and access digital journals in the e-learning wing.';
  }

  // 7. "canteen"
  if (
    normalized.includes('canteen') ||
    normalized.includes('cafeteria') ||
    normalized.includes('food') ||
    normalized.includes('mess') ||
    normalized.includes('lunch') ||
    normalized.includes('snacks') ||
    normalized.includes('breakfast')
  ) {
    return 'Canteen: The campus food court and canteen are open from 7:30 AM to 7:00 PM, serving fresh breakfast, lunch thalis, quick snacks, tea, coffee, and fresh fruit juices.';
  }

  // 8. "pdf"
  if (
    normalized.includes('pdf') ||
    normalized.includes('download') ||
    normalized.includes('syllabus') ||
    normalized.includes('handbook') ||
    normalized.includes('notes')
  ) {
    return 'PDF: You can access and download official syllabus copies, examination regulations, and student handbooks in PDF format from the campus documents library.';
  }

  // Fallback default response
  return 'Hello! I am CampusGenie. Ask me about timetable, hostel, fees, placement, library, canteen.';
}

/**
 * Loads all chat sessions from localStorage
 */
export function getLocalChatSessions(): LocalChatSession[] {
  try {
    const raw = localStorage.getItem(STORAGE_SESSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Saves chat sessions to localStorage
 */
export function saveLocalChatSessions(sessions: LocalChatSession[]): void {
  try {
    localStorage.setItem(STORAGE_SESSIONS_KEY, JSON.stringify(sessions));
    window.dispatchEvent(new Event('campusgenie:sessions-updated'));
  } catch (err) {
    console.error('Failed to save chat sessions to localStorage:', err);
  }
}

/**
 * Loads messages for a specific session from localStorage
 */
export function getLocalChatMessages(sessionId: string): LocalChatMessage[] {
  try {
    const raw = localStorage.getItem(`${STORAGE_MESSAGES_PREFIX}${sessionId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Saves messages for a specific session to localStorage
 */
export function saveLocalChatMessages(sessionId: string, messages: LocalChatMessage[]): void {
  try {
    localStorage.setItem(`${STORAGE_MESSAGES_PREFIX}${sessionId}`, JSON.stringify(messages));
  } catch (err) {
    console.error('Failed to save chat messages to localStorage:', err);
  }
}

/**
 * Creates a new chat session in localStorage
 */
export function createLocalChatSession(title: string, roleContext = 'student'): LocalChatSession {
  const sessions = getLocalChatSessions();
  const newSession: LocalChatSession = {
    id: `local_sess_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    title: title.slice(0, 80) || 'New Conversation',
    roleContext,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  saveLocalChatSessions([newSession, ...sessions.slice(0, 49)]);
  return newSession;
}

/**
 * Deletes a chat session and its messages from localStorage
 */
export function deleteLocalChatSession(sessionId: string): void {
  const sessions = getLocalChatSessions().filter((s) => s.id !== sessionId);
  saveLocalChatSessions(sessions);
  try {
    localStorage.removeItem(`${STORAGE_MESSAGES_PREFIX}${sessionId}`);
  } catch {
    // Ignore error
  }
}

/**
 * Clears all chat history from localStorage
 */
export function clearAllLocalChat(): void {
  try {
    const sessions = getLocalChatSessions();
    for (const session of sessions) {
      localStorage.removeItem(`${STORAGE_MESSAGES_PREFIX}${session.id}`);
    }
    localStorage.removeItem(STORAGE_SESSIONS_KEY);
    window.dispatchEvent(new Event('campusgenie:sessions-updated'));
  } catch (err) {
    console.error('Failed to clear local chat storage:', err);
  }
}
