import type { CampusBuilding } from '../types/index.ts';

export const CAMPUS_ASSETS = {
  HERO_ARCHITECTURE: '/src/assets/images/campus_hero_architecture_1798468616732.jpg',
  STUDY_DESK: '/src/assets/images/study_workspace_desk_1798468617820.jpg',
  QUAD_WALKWAY: '/src/assets/images/campus_quad_walkway_1798468617209.jpg',
} as const;

export const CAMPUS_BUILDINGS: CampusBuilding[] = [
  {
    id: 'bldg-lib',
    name: 'Northgate Central Library & Digital Commons',
    code: 'NCL-101',
    category: 'library',
    hours: 'Mon-Fri 07:00-23:00 · Sat-Sun 09:00-21:00',
    location: 'North Academic Quad, Wing A',
    services: ['24/7 Quiet Study Floor', 'Research Librarians', 'Media Production Studio', 'Course Reserves'],
    contactEmail: 'library@campusgenie.edu',
  },
  {
    id: 'bldg-eng',
    name: 'Turing Innovation & Engineering Hall',
    code: 'TIE-204',
    category: 'academic',
    hours: 'Mon-Sat 07:30-22:00 · Keycard Access After Hours',
    location: 'East Science Terrace',
    services: ['Computer Science Labs', 'Robotics Prototyping Bay', 'Faculty Office Hours', 'Capstone Studios'],
    contactEmail: 'engineering@campusgenie.edu',
  },
  {
    id: 'bldg-reg',
    name: 'Founders Hall — Registrar & Student Records',
    code: 'FHR-001',
    category: 'administration',
    hours: 'Mon-Fri 08:30-17:00',
    location: 'Central Administration Plaza',
    services: ['Course Registration', 'Official Transcripts', 'Financial Aid Advising', 'Enrollment Verification'],
    contactEmail: 'registrar@campusgenie.edu',
  },
  {
    id: 'bldg-union',
    name: 'Horizon Student Union & Wellness Center',
    code: 'HSU-110',
    category: 'student-life',
    hours: 'Daily 06:30-23:00',
    location: 'South Lawn Pavilion',
    services: ['Dining Commons', 'Career Counseling', 'Student Organizations', 'Campus Health Clinic'],
    contactEmail: 'studentlife@campusgenie.edu',
  },
  {
    id: 'bldg-sci',
    name: 'Curie Natural Sciences & Research Complex',
    code: 'CNS-308',
    category: 'academic',
    hours: 'Mon-Fri 07:30-21:30 · Sat 09:00-17:00',
    location: 'West Botanical Walk',
    services: ['Chemistry & Biology Wet Labs', 'Pre-Health Advising', 'Research Symposium Auditorium'],
    contactEmail: 'sciences@campusgenie.edu',
  },
  {
    id: 'bldg-it',
    name: 'Campus IT Service Desk & Identity Office',
    code: 'CIT-015',
    category: 'administration',
    hours: 'Mon-Fri 08:00-19:00 · Sat 10:00-14:00',
    location: 'Lower Level, Northgate Library',
    services: ['Campus ID Cards', 'Eduroam Wi-Fi Setup', 'Software Licensing', 'Loaner Laptops'],
    contactEmail: 'helpdesk@campusgenie.edu',
  },
];

export const CAMPUS_QUICK_CONTACTS = [
  { office: 'Academic Advising Center', phone: '(555) 234-8100', hours: 'Mon-Fri 08:30-17:00', location: 'Founders Hall 210' },
  { office: 'Campus Safety & Escort', phone: '(555) 234-9911', phoneNote: '24/7 Dispatch', hours: '24/7 Year-Round', location: 'Gatehouse Annex' },
  { office: 'Financial Aid & Scholarships', phone: '(555) 234-8240', hours: 'Mon-Fri 09:00-16:30', location: 'Founders Hall 108' },
  { office: 'Disability & Access Services', phone: '(555) 234-8390', hours: 'Mon-Fri 08:30-17:00', location: 'Horizon Union 224' },
];
