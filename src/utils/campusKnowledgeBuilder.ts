import { CAMPUS_BUILDINGS, CAMPUS_QUICK_CONTACTS } from '../config/campusData.ts';
import type { ApprovedDocumentPayload } from '../services/aiService.ts';
import type {
  AcademicResource,
  AppSettings,
  CampusDepartment,
  CampusEvent,
  CampusInfoCategory,
  CampusKnowledgeDocument,
  CampusNotice,
  ExamSchedule,
  TimetableEntry,
  UserRole,
} from '../types/index.ts';

export interface CampusTopicDefinition {
  id: CampusInfoCategory;
  label: string;
  shortDesc: string;
  sampleQuestion: string;
}

export const CAMPUS_INFO_TOPICS: CampusTopicDefinition[] = [
  {
    id: 'college-details',
    label: 'College Details',
    shortDesc: 'Institution profile, buildings, and core academic term info.',
    sampleQuestion: 'What buildings and core administrative offices are on campus?',
  },
  {
    id: 'departments',
    label: 'Departments',
    shortDesc: 'Registered academic units, department chairs, and office locations.',
    sampleQuestion: 'Which academic departments and chairs are listed in the directory?',
  },
  {
    id: 'courses',
    label: 'Courses',
    shortDesc: 'Published course offerings and faculty course packets.',
    sampleQuestion: 'What courses and lecture resources are currently published?',
  },
  {
    id: 'faculty',
    label: 'Faculty Info',
    shortDesc: 'Department heads, course instructors, and faculty advisories.',
    sampleQuestion: 'Which faculty instructors or department heads are on record?',
  },
  {
    id: 'academic-calendar',
    label: 'Academic Calendar',
    shortDesc: 'Active academic term dates and official term documents.',
    sampleQuestion: 'What dates or deadlines are in our approved academic calendar?',
  },
  {
    id: 'timetable',
    label: 'Timetable',
    shortDesc: 'Your scheduled class sessions and published timetable sheets.',
    sampleQuestion: 'What classes appear on my saved weekly timetable?',
  },
  {
    id: 'exam-schedules',
    label: 'Exam Schedules',
    shortDesc: 'Published examination dates, rooms, and allowed materials.',
    sampleQuestion: 'Are any examination schedules or room instructions published?',
  },
  {
    id: 'syllabus',
    label: 'Syllabus',
    shortDesc: 'Approved syllabi and course outlines uploaded by faculty.',
    sampleQuestion: 'What syllabus outlines or grading policies are in approved documents?',
  },
  {
    id: 'notices',
    label: 'College Notices',
    shortDesc: 'Official published academic and facility announcements.',
    sampleQuestion: 'What are the latest published college notices?',
  },
  {
    id: 'events',
    label: 'Campus Events',
    shortDesc: 'Upcoming workshops, seminars, and campus calendar events.',
    sampleQuestion: 'Which upcoming campus events and workshops are scheduled?',
  },
  {
    id: 'library',
    label: 'Library Info',
    shortDesc: 'Northgate Central Library hours, services, and lending guides.',
    sampleQuestion: 'What are Northgate Central Library hours and services?',
  },
  {
    id: 'rules',
    label: 'College Rules',
    shortDesc: 'Approved campus code of conduct and institutional regulations.',
    sampleQuestion: 'What rules or policies are documented in approved campus handbooks?',
  },
  {
    id: 'student-services',
    label: 'Student Services',
    shortDesc: 'Advising, financial aid, wellness, IT desk, and access services.',
    sampleQuestion: 'What student support services and IT help desks are available?',
  },
  {
    id: 'contacts',
    label: 'Contact Info',
    shortDesc: 'Verified office phone numbers, locations, and service emails.',
    sampleQuestion: 'What are the phone numbers and locations for campus support offices?',
  },
];

export function canRoleReadScope(
  scope: CampusKnowledgeDocument['accessScope'],
  role: UserRole,
): boolean {
  if (role === 'admin') return true;
  if (role === 'faculty') return scope === 'public' || scope === 'student' || scope === 'faculty';
  return scope === 'public' || scope === 'student';
}

export function buildApprovedKnowledgeDocuments(params: {
  role: UserRole;
  campusDocuments: CampusKnowledgeDocument[];
  departments: CampusDepartment[];
  notices: CampusNotice[];
  events: CampusEvent[];
  exams: ExamSchedule[];
  resources: AcademicResource[];
  timetable: TimetableEntry[];
  appSettings: AppSettings | null;
}): ApprovedDocumentPayload[] {
  const docs: ApprovedDocumentPayload[] = [];

  // 1. Approved uploaded knowledge base PDFs/documents (strictly role-scoped & approved only)
  for (const item of params.campusDocuments) {
    if (!item.isApproved) continue;
    if (!canRoleReadScope(item.accessScope, params.role)) continue;
    docs.push({
      id: item.id,
      title: item.title,
      category: item.category,
      department: item.department,
      sourceFileName: item.sourceFileName,
      storageProvider: item.storageProvider,
      storageUri: item.storageUri || undefined,
      pageCount: item.pageCount || 1,
      accessScope: item.accessScope,
      content: item.content,
      isApproved: true,
    });
  }

  // 2. Verified Institutional Overview & Buildings Directory (src/config/campusData.ts + appSettings)
  const libraryBldg = CAMPUS_BUILDINGS.find((b) => b.category === 'library');
  if (libraryBldg) {
    docs.push({
      id: 'dir-library',
      title: libraryBldg.name,
      category: 'library',
      department: 'University Library',
      sourceFileName: 'Campus_Facilities_Directory',
      storageProvider: 'firestore',
      pageCount: 1,
      accessScope: 'public',
      content: `[Page 1]\n## ${libraryBldg.name} (${libraryBldg.code})\nLocation: ${libraryBldg.location}\nHours: ${libraryBldg.hours}\nContact Email: ${libraryBldg.contactEmail}\nServices Offered: ${libraryBldg.services.join(', ')}.`,
      isApproved: true,
    });
  }

  docs.push({
    id: 'dir-college-details',
    title: 'Institution Profile & Campus Buildings Directory',
    category: 'college-details',
    department: 'Campus Administration',
    sourceFileName: 'Campus_Facilities_Directory',
    storageProvider: 'firestore',
    pageCount: 1,
    accessScope: 'public',
    content: [
      '[Page 1]',
      `## ${params.appSettings?.institutionName || 'CampusGenie University'}`,
      params.appSettings?.academicTerm ? `Active Academic Term: ${params.appSettings.academicTerm}` : '',
      params.appSettings?.campusBannerMessage ? `Official Advisory: ${params.appSettings.campusBannerMessage}` : '',
      ...CAMPUS_BUILDINGS.map(
        (b) =>
          `- ${b.name} (${b.code}) [${b.category}]: Location: ${b.location}; Hours: ${b.hours}; Email: ${b.contactEmail}; Services: ${b.services.join(', ')}`,
      ),
    ]
      .filter(Boolean)
      .join('\n'),
    isApproved: true,
  });

  docs.push({
    id: 'dir-contacts-services',
    title: 'Campus Support Offices & Contact Directory',
    category: 'contacts',
    department: 'Student & Academic Services',
    sourceFileName: 'Campus_Contacts_Directory',
    storageProvider: 'firestore',
    pageCount: 1,
    accessScope: 'public',
    content: `[Page 1]\n## Official Campus Support Contacts\n${CAMPUS_QUICK_CONTACTS.map(
      (c) => `- ${c.office}: Phone ${c.phone}, Hours ${c.hours}, Location ${c.location}`,
    ).join('\n')}`,
    isApproved: true,
  });

  docs.push({
    id: 'dir-student-services',
    title: 'Student Support, Wellness & Campus IT Services',
    category: 'student-services',
    department: 'Student Affairs & Campus IT',
    sourceFileName: 'Student_Services_Directory',
    storageProvider: 'firestore',
    pageCount: 1,
    accessScope: 'public',
    content: `[Page 1]\n## Student Services & Support Centers\n${CAMPUS_BUILDINGS.filter(
      (b) => b.category === 'student-life' || b.category === 'administration',
    )
      .map(
        (b) => `- ${b.name} (${b.code}): ${b.services.join(', ')} | Hours: ${b.hours} | Location: ${b.location} | Email: ${b.contactEmail}`,
      )
      .join('\n')}`,
    isApproved: true,
  });

  // 3. Live Approved Academic Departments
  if (params.departments.length > 0) {
    docs.push({
      id: 'live-departments',
      title: 'Official Academic Departments Directory',
      category: 'departments',
      department: 'Academic Affairs',
      sourceFileName: 'Firestore_Departments_Registry',
      storageProvider: 'firestore',
      pageCount: 1,
      accessScope: 'student',
      content: `[Page 1]\n## Registered Academic Departments & Chairs\n${params.departments
        .map(
          (d) =>
            `- ${d.name} (${d.code}): Chair/Head: ${d.headName}; Office: ${d.officeLocation}${d.contactDesk ? `; Contact: ${d.contactDesk}` : ''}${d.description ? `; Scope: ${d.description}` : ''}`,
        )
        .join('\n')}`,
      isApproved: true,
    });
  }

  // 4. Published Campus Notices
  if (params.notices.length > 0) {
    docs.push({
      id: 'live-notices',
      title: 'Published Campus Notices & Announcements Feed',
      category: 'notices',
      department: 'Campus Communications',
      sourceFileName: 'Firestore_Campus_Notices',
      storageProvider: 'firestore',
      pageCount: 1,
      accessScope: 'public',
      content: `[Page 1]\n## Active Published Campus Notices\n${params.notices
        .filter((n) => n.isPublished)
        .map(
          (n) =>
            `### ${n.title}\nCategory: ${n.category} | Department: ${n.department} | Date: ${n.eventDate}${n.location ? ` | Location: ${n.location}` : ''}\n${n.body}`,
        )
        .join('\n\n')}`,
      isApproved: true,
    });
  }

  // 5. Upcoming & Ongoing Campus Events
  if (params.events.length > 0) {
    docs.push({
      id: 'live-events',
      title: 'Upcoming Campus Events & Calendar Schedule',
      category: 'events',
      department: 'Student Affairs & Events',
      sourceFileName: 'Firestore_Campus_Events',
      storageProvider: 'firestore',
      pageCount: 1,
      accessScope: 'public',
      content: `[Page 1]\n## Upcoming Campus Events\n${params.events
        .map(
          (ev) =>
            `### ${ev.title} (${ev.category})\nDate: ${ev.eventDate} | Time: ${ev.timeWindow || 'TBD'} | Location: ${ev.location} | Organizer: ${ev.organizer} | Status: ${ev.status}\n${ev.description}`,
        )
        .join('\n\n')}`,
      isApproved: true,
    });
  }

  // 6. Published Examination Schedules
  if (params.exams.length > 0) {
    docs.push({
      id: 'live-exams',
      title: 'Published Examination Schedules Registry',
      category: 'exam-schedules',
      department: 'Examination Office',
      sourceFileName: 'Firestore_Exam_Schedules',
      storageProvider: 'firestore',
      pageCount: 1,
      accessScope: 'student',
      content: `[Page 1]\n## Published Examination Dates & Rooms\n${params.exams
        .filter((ex) => ex.isPublished)
        .map(
          (ex) =>
            `- ${ex.courseCode} ${ex.courseTitle} (${ex.department}): Exam Date ${ex.examDate}, Time ${ex.timeWindow}, Room ${ex.room}, Faculty: ${ex.authorName}${ex.instructions ? `, Instructions: ${ex.instructions}` : ''}`,
        )
        .join('\n')}`,
      isApproved: true,
    });
  }

  // 7. Published Faculty Resources (Syllabus & Courses)
  if (params.resources.length > 0) {
    docs.push({
      id: 'live-resources',
      title: 'Faculty Published Courses, Syllabi & Study Packets',
      category: 'syllabus',
      department: 'Academic Faculty',
      sourceFileName: 'Firestore_Academic_Resources',
      storageProvider: 'firestore',
      pageCount: 1,
      accessScope: 'student',
      content: `[Page 1]\n## Approved Course Syllabi & Faculty Materials\n${params.resources
        .filter((r) => r.isPublished)
        .map(
          (r) =>
            `### ${r.courseCode} — ${r.title} (${r.resourceType})\nDepartment: ${r.department} | Instructor: ${r.authorName}${r.fileName ? ` | File: ${r.fileName}` : ''}\n${r.summary.slice(0, 1200)}`,
        )
        .join('\n\n')}`,
      isApproved: true,
    });
  }

  // 8. Authenticated Student's Own Timetable
  if (params.timetable.length > 0) {
    docs.push({
      id: 'user-timetable',
      title: 'Personal Weekly Class Timetable',
      category: 'timetable',
      department: 'Student Schedule',
      sourceFileName: 'Personal_Timetable_Registry',
      storageProvider: 'firestore',
      pageCount: 1,
      accessScope: 'student',
      content: `[Page 1]\n## Your Weekly Class Timetable\n${params.timetable
        .map(
          (t) =>
            `- ${t.dayOfWeek} ${t.startTime}-${t.endTime}: ${t.courseCode} ${t.courseTitle} (Room: ${t.room || 'TBD'}, Instructor: ${t.instructor || 'TBD'})`,
        )
        .join('\n')}`,
      isApproved: true,
    });
  }

  return docs;
}
