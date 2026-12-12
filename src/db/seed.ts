import { count, eq } from 'drizzle-orm';
import {
  db,
  isDatabaseConfigured,
  isDatabaseTemporarilyUnreachable,
  markDatabaseUnreachable,
} from './index.ts';
import {
  courses,
  systemSettings,
  websiteContent,
} from './schema.ts';

export const INITIAL_COURSES = [
  {
    slug: 'class-6-foundation',
    name: 'Class 6 Foundation Programme',
    nameHi: 'कक्षा 6 फाउंडेशन कार्यक्रम',
    category: 'school',
    classOrExam: 'Class 6',
    description:
      'Strong conceptual foundation in Science, Mathematics, English, and Social Studies through interactive offline classroom sessions and weekly practice sheets.',
    descriptionHi:
      'ऑफलाइन कक्षा शिक्षण और साप्ताहिक अभ्यास पत्रों के माध्यम से विज्ञान, गणित, अंग्रेज़ी और सामाजिक अध्ययन की मजबूत नींव।',
    subjects: ['Science', 'Mathematics', 'English', 'Social Studies'],
    duration: '1 Academic Year (April – March)',
    eligibility: 'Students entering Class 6 (CBSE / ICSE / State Board)',
    annualFee: 24000,
    batchInfo: 'Afternoon Offline Batches · Mon–Fri · Small Batch Size',
    displayOrder: 1,
  },
  {
    slug: 'class-7-foundation',
    name: 'Class 7 Foundation Programme',
    nameHi: 'कक्षा 7 फाउंडेशन कार्यक्रम',
    category: 'school',
    classOrExam: 'Class 7',
    description:
      'Concept-driven offline classroom coaching strengthening analytical reasoning in Mathematics and Science alongside school syllabus mastery.',
    descriptionHi:
      'विद्यालयी पाठ्यक्रम के साथ गणित और विज्ञान में तार्किक समझ को सुदृढ़ करने हेतु ऑफलाइन कक्षा कोचिंग।',
    subjects: ['Science', 'Mathematics', 'English', 'Social Studies'],
    duration: '1 Academic Year (April – March)',
    eligibility: 'Students entering Class 7',
    annualFee: 26000,
    batchInfo: 'Afternoon Offline Batches · Mon–Fri',
    displayOrder: 2,
  },
  {
    slug: 'class-8-foundation',
    name: 'Class 8 Pre-Secondary Programme',
    nameHi: 'कक्षा 8 प्री-सेकेंडरी कार्यक्रम',
    category: 'school',
    classOrExam: 'Class 8',
    description:
      'Structured preparation bridging middle school concepts to secondary Physics, Chemistry, Biology, and Algebra with regular chapter tests.',
    descriptionHi:
      'माध्यमिक भौतिकी, रसायन विज्ञान, जीव विज्ञान और बीजगणित के लिए सुदृढ़ तैयारी व नियमित अध्याय परीक्षण।',
    subjects: ['Physics', 'Chemistry', 'Biology', 'Mathematics', 'English'],
    duration: '1 Academic Year (April – March)',
    eligibility: 'Students entering Class 8',
    annualFee: 28000,
    batchInfo: 'Afternoon & Evening Offline Batches · Mon–Sat',
    displayOrder: 3,
  },
  {
    slug: 'class-9-boards-foundation',
    name: 'Class 9 Science & Maths Mastery',
    nameHi: 'कक्षा 9 विज्ञान एवं गणित कार्यक्रम',
    category: 'school',
    classOrExam: 'Class 9',
    description:
      'Deep NCERT + reference-level mastery in Mechanics, Chemistry, Biology, and Mathematics preparing students for Class 10 Boards and early JEE/NEET thinking.',
    descriptionHi:
      'कक्षा 10 बोर्ड और प्रारंभिक JEE/NEET समझ हेतु NCERT व उन्नत स्तर की भौतिकी, रसायन, जीव विज्ञान और गणित तैयारी।',
    subjects: ['Physics', 'Chemistry', 'Biology', 'Mathematics', 'English'],
    duration: '1 Academic Year',
    eligibility: 'Students entering Class 9',
    annualFee: 34000,
    batchInfo: 'Evening Offline Batches · Mon–Sat · Weekly Unit Tests',
    displayOrder: 4,
  },
  {
    slug: 'class-10-board-excellence',
    name: 'Class 10 Board Examination Batch',
    nameHi: 'कक्षा 10 बोर्ड परीक्षा बैच',
    category: 'school',
    classOrExam: 'Class 10',
    description:
      'Comprehensive Board preparation with full NCERT line-by-line coverage, derivation drills, subjective answer-writing workshops, and full-length mock papers.',
    descriptionHi:
      'संपूर्ण NCERT पाठ्यक्रम, उत्तर-लेखन अभ्यास और पूर्ण-लंबाई मॉक टेस्ट के साथ कक्षा 10 बोर्ड की व्यवस्थित तैयारी।',
    subjects: ['Physics', 'Chemistry', 'Biology', 'Mathematics', 'Social Science'],
    duration: '1 Academic Year (Including Pre-Board Series)',
    eligibility: 'Students entering Class 10',
    annualFee: 38000,
    batchInfo: 'Evening & Weekend Offline Batches · Mayur Vihar Centre',
    displayOrder: 5,
  },
  {
    slug: 'class-11-science-physics',
    name: 'Class 11 Science & Physics Core',
    nameHi: 'कक्षा 11 विज्ञान एवं भौतिकी मुख्य बैच',
    category: 'school',
    classOrExam: 'Class 11 · Science',
    description:
      'Rigorous offline classroom coaching led by Kinetic Tutorials’ signature Physics pedagogy alongside Chemistry, Mathematics, and Biology.',
    descriptionHi:
      'Kinetic Tutorials की विशेष भौतिकी शिक्षण पद्धति के साथ रसायन, गणित और जीव विज्ञान का गहन कक्षा प्रशिक्षण।',
    subjects: ['Physics', 'Chemistry', 'Mathematics', 'Biology'],
    duration: '1 Academic Year',
    eligibility: 'Class 10 Passed (Science Stream)',
    annualFee: 46000,
    batchInfo: 'Morning & Evening Offline Batches · Dedicated Doubt Hours',
    displayOrder: 6,
  },
  {
    slug: 'class-11-commerce',
    name: 'Class 11 Commerce Stream',
    nameHi: 'कक्षा 11 वाणिज्य संकाय बैच',
    category: 'school',
    classOrExam: 'Class 11 · Commerce',
    description:
      'Concept-driven offline classroom coaching covering Double-Entry Accountancy, Business Studies case frameworks, Micro & Statistical Economics, and Core/Applied Mathematics.',
    descriptionHi:
      'लेखांकन (Accountancy), व्यवसाय अध्ययन, अर्थशास्त्र और गणित की मजबूत अवधारणात्मक तैयारी के लिए कक्षा 11 वाणिज्य संकाय का ऑफलाइन बैच।',
    subjects: ['Accountancy', 'Business Studies', 'Economics', 'Mathematics / Applied Maths', 'English'],
    duration: '1 Academic Year',
    eligibility: 'Class 10 Passed (Commerce Stream)',
    annualFee: 42000,
    batchInfo: 'Afternoon & Evening Offline Batches · Weekly Ledger & Numerical Drills',
    displayOrder: 7,
  },
  {
    slug: 'class-11-arts-humanities',
    name: 'Class 11 Arts & Humanities Stream',
    nameHi: 'कक्षा 11 कला एवं मानविकी संकाय बैच',
    category: 'school',
    classOrExam: 'Class 11 · Arts',
    description:
      'Structured offline humanities programme focused on NCERT mastery, analytical answer writing, map work, and conceptual clarity across History, Political Science, Economics, Geography, and Sociology/Psychology.',
    descriptionHi:
      'इतिहास, राजनीति विज्ञान, अर्थशास्त्र, भूगोल और समाजशास्त्र/मनोविज्ञान में NCERT आधारित गहन समझ व उत्तर-लेखन अभ्यास हेतु ऑफलाइन बैच।',
    subjects: ['History', 'Political Science', 'Economics', 'Geography', 'Sociology / Psychology', 'English'],
    duration: '1 Academic Year',
    eligibility: 'Class 10 Passed (Arts / Humanities Stream)',
    annualFee: 38000,
    batchInfo: 'Afternoon & Evening Offline Batches · Structured Answer-Writing Workshops',
    displayOrder: 8,
  },
  {
    slug: 'class-12-boards-science',
    name: 'Class 12 Science Board & Entrance Track',
    nameHi: 'कक्षा 12 विज्ञान बोर्ड एवं प्रवेश परीक्षा बैच',
    category: 'school',
    classOrExam: 'Class 12 · Science',
    description:
      'Focused Class 12 Science preparation integrating CBSE Board numericals, derivations, lab viva prep, and competitive problem-solving sets.',
    descriptionHi:
      'CBSE बोर्ड संख्यात्मक प्रश्नों, व्युत्पत्तियों और प्रतियोगी अभ्यास के समन्वय के साथ कक्षा 12 विज्ञान का समर्पित बैच।',
    subjects: ['Physics', 'Chemistry', 'Mathematics', 'Biology'],
    duration: '1 Academic Year + Revision Test Series',
    eligibility: 'Class 11 Passed (Science Stream)',
    annualFee: 48000,
    batchInfo: 'Morning & Evening Offline Batches · Weekly Full-Syllabus Drills',
    displayOrder: 9,
  },
  {
    slug: 'class-12-commerce',
    name: 'Class 12 Commerce Board Track',
    nameHi: 'कक्षा 12 वाणिज्य बोर्ड बैच',
    category: 'school',
    classOrExam: 'Class 12 · Commerce',
    description:
      'Intensive Class 12 CBSE Board preparation in Partnership & Company Accounts, Cash Flow Analysis, Macroeconomics, Indian Economic Development, Business Studies case studies, and Mathematics with full-length mock papers.',
    descriptionHi:
      'साझेदारी व कंपनी लेखांकन, समष्टि अर्थशास्त्र, भारतीय अर्थव्यवस्था, व्यवसाय अध्ययन केस स्टडी और गणित के लिए पूर्ण-लंबाई मॉक टेस्ट सहित कक्षा 12 वाणिज्य बैच।',
    subjects: ['Accountancy', 'Business Studies', 'Economics', 'Mathematics / Applied Maths', 'English'],
    duration: '1 Academic Year + Pre-Board Test Series',
    eligibility: 'Class 11 Passed (Commerce Stream)',
    annualFee: 44000,
    batchInfo: 'Morning & Evening Offline Batches · Case-Study & Sample Paper Drills',
    displayOrder: 10,
  },
  {
    slug: 'class-12-arts-humanities',
    name: 'Class 12 Arts & Humanities Board Track',
    nameHi: 'कक्षा 12 कला एवं मानविकी बोर्ड बैच',
    category: 'school',
    classOrExam: 'Class 12 · Arts',
    description:
      'Board-focused offline classroom coaching for Class 12 Humanities featuring source-based questions, structured long-answer evaluation, map/cartoon interpretation, and CUET foundation alignment.',
    descriptionHi:
      'स्रोत-आधारित प्रश्नों, दीर्घ-उत्तरीय मूल्यांकन, मानचित्र अभ्यास और CUET तैयारी के साथ कक्षा 12 कला एवं मानविकी का ऑफलाइन बोर्ड बैच।',
    subjects: ['History', 'Political Science', 'Economics', 'Geography', 'Sociology / Psychology', 'English'],
    duration: '1 Academic Year + Pre-Board Test Series',
    eligibility: 'Class 11 Passed (Arts / Humanities Stream)',
    annualFee: 40000,
    batchInfo: 'Afternoon & Evening Offline Batches · Weekly Subjective Evaluation',
    displayOrder: 11,
  },
  {
    slug: 'jee-main-advanced',
    name: 'JEE Main & Advanced Classroom Programme',
    nameHi: 'JEE मेन और एडवांस्ड कक्षा कार्यक्रम',
    category: 'competitive',
    classOrExam: 'JEE',
    description:
      'Intensive offline engineering entrance coaching focused on conceptual Physics, Physical/Organic/Inorganic Chemistry, and Calculus/Algebra with negative-marking CBT pattern mock tests.',
    descriptionHi:
      'इंजीनियरिंग प्रवेश परीक्षा हेतु अवधारणात्मक भौतिकी, रसायन और गणित की गहन ऑफलाइन कोचिंग व निगेटिव मार्किंग मॉक टेस्ट।',
    subjects: ['Physics', 'Chemistry', 'Mathematics'],
    duration: '1-Year / 2-Year Integrated Offline Track',
    eligibility: 'Class 11, Class 12 & Dropper Aspirants',
    annualFee: 68000,
    batchInfo: 'Dedicated JEE Classroom Batches · Daily Practice Problems (DPPs)',
    displayOrder: 12,
  },
  {
    slug: 'neet-ug-medical',
    name: 'NEET UG Medical Entrance Programme',
    nameHi: 'NEET UG मेडिकल प्रवेश कार्यक्रम',
    category: 'competitive',
    classOrExam: 'NEET',
    description:
      'Structured offline preparation targeting high accuracy in NEET Physics, NCERT-centric Biology, and Chemistry through timed OMR/MCQ tests and faculty doubt sessions.',
    descriptionHi:
      'NEET भौतिकी, NCERT आधारित जीव विज्ञान और रसायन विज्ञान में उच्च सटीकता हेतु समयबद्ध MCQ परीक्षण और शिक्षक मार्गदर्शन।',
    subjects: ['Physics', 'Chemistry', 'Botany', 'Zoology'],
    duration: '1-Year / 2-Year Integrated Offline Track',
    eligibility: 'Class 11, Class 12 & Dropper Medical Aspirants',
    annualFee: 66000,
    batchInfo: 'Dedicated NEET Classroom Batches · Weekly 720-Mark Pattern Tests',
    displayOrder: 13,
  },
  {
    slug: 'ssc-cgl-comprehensive',
    name: 'SSC CGL Tier I & II Classroom Batch',
    nameHi: 'SSC CGL टियर I और II कक्षा बैच',
    category: 'competitive',
    classOrExam: 'SSC CGL',
    description:
      'Focused offline coaching for Quantitative Aptitude, General Intelligence & Reasoning, English Comprehension, and General Awareness with timed speed drills.',
    descriptionHi:
      'मात्रात्मक योग्यता, तर्कशक्ति, अंग्रेज़ी और सामान्य जागरूकता के लिए समयबद्ध गति अभ्यास सहित ऑफलाइन SSC CGL बैच।',
    subjects: ['Quantitative Aptitude', 'Reasoning', 'English', 'General Awareness'],
    duration: '6–10 Months Classroom Batch',
    eligibility: 'Graduates & Final-Year University Students',
    annualFee: 32000,
    batchInfo: 'Morning & Afternoon Offline Batches · Weekly Mock Tests',
    displayOrder: 14,
  },
  {
    slug: 'govt-competitive-exams',
    name: 'Other Government Competitive Examinations',
    nameHi: 'अन्य सरकारी प्रतियोगी परीक्षाएं',
    category: 'competitive',
    classOrExam: 'Other Government Exams',
    description:
      'Structured offline classroom preparation for SSC CHSL, Banking, Railways, Defence (NDA/CDS), and Delhi state competitive examinations.',
    descriptionHi:
      'SSC CHSL, बैंकिंग, रेलवे, रक्षा (NDA/CDS) और दिल्ली राज्य स्तरीय सरकारी प्रतियोगी परीक्षाओं की ऑफलाइन कक्षा तैयारी।',
    subjects: ['Mathematics', 'General Science', 'Reasoning', 'English', 'Current Affairs'],
    duration: '6–12 Months Modular Batches',
    eligibility: 'Class 12 Passed / Graduates (as per exam notification)',
    annualFee: 28000,
    batchInfo: 'Flexible Offline Weekday & Weekend Classroom Batches',
    displayOrder: 15,
  },
];

export const INITIAL_CMS_CONTENT: Array<typeof websiteContent.$inferInsert> = [
  {
    sectionType: 'faq',
    title: 'Does Kinetic Tutorials conduct online live classes?',
    titleHi: 'क्या Kinetic Tutorials ऑनलाइन लाइव कक्षाएं संचालित करता है?',
    subtitle: 'Teaching Mode',
    body: 'No. Kinetic Tutorials operates strictly through offline physical classroom teaching at our Mayur Vihar Phase 1, Delhi centre. This web portal supports attendance tracking, study materials, homework, examinations, fee receipts, and parent communication.',
    bodyHi:
      'नहीं। Kinetic Tutorials केवल मयूर विहार फेज 1, दिल्ली स्थित केंद्र में ऑफलाइन भौतिक कक्षा शिक्षण प्रदान करता है। यह पोर्टल उपस्थिति, अध्ययन सामग्री, गृहकार्य, परीक्षा, शुल्क रसीद और अभिभावक संवाद के लिए है।',
    metaJson: { category: 'Academic' },
    displayOrder: 1,
  },
  {
    sectionType: 'faq',
    title: 'How are course fees paid and receipts issued?',
    titleHi: 'पाठ्यक्रम शुल्क का भुगतान और रसीद कैसे प्राप्त होती है?',
    subtitle: 'Fee Policy',
    body: 'All fee payments are collected offline at the institute office in Acharya Niketan, Mayur Vihar Phase 1. Administrators record every manual payment in the auditable fee ledger and issue numbered printable receipts accessible in the Student and Parent portals.',
    bodyHi:
      'सभी शुल्क भुगतान संस्थान कार्यालय (आचार्य निकेतन, मयूर विहार फेज 1) में ऑफलाइन किए जाते हैं। प्रशासन प्रत्येक भुगतान को रिकॉर्ड करता है और छात्र/अभिभावक पोर्टल में प्रिंट करने योग्य रसीद उपलब्ध कराता है।',
    metaJson: { category: 'Fees' },
    displayOrder: 2,
  },
  {
    sectionType: 'faq',
    title: 'How can parents monitor their child’s attendance and test performance?',
    titleHi: 'अभिभावक अपने बच्चे की उपस्थिति और परीक्षा प्रदर्शन कैसे देख सकते हैं?',
    subtitle: 'Parent Portal',
    body: 'Parents receive an individual Parent Portal login strictly linked to their enrolled child. They can view daily classroom attendance, upcoming timetables, homework status, published exam report cards, fee balances, and official institute announcements.',
    bodyHi:
      'अभिभावकों को उनके नामांकित बच्चे से जुड़ा सुरक्षित अभिभावक पोर्टल लॉगिन मिलता है, जहाँ वे दैनिक उपस्थिति, समय-सारणी, गृहकार्य, परीक्षा रिपोर्ट कार्ड, शुल्क स्थिति और सूचनाएं देख सकते हैं।',
    metaJson: { category: 'Parent Access' },
    displayOrder: 3,
  },
  {
    sectionType: 'faq',
    title: 'How can I track an online admission enquiry?',
    titleHi: 'ऑनलाइन प्रवेश आवेदन की स्थिति कैसे जांचें?',
    subtitle: 'Admissions',
    body: 'Upon submitting the online Admission Application form, you receive a unique Reference Code and 6-digit Security PIN. Enter both on the Track Application page to securely check review progress without exposing private records.',
    bodyHi:
      'ऑनलाइन प्रवेश फॉर्म जमा करने पर आपको एक अद्वितीय संदर्भ संख्या और 6-अंकीय सुरक्षा पिन मिलता है। सुरक्षित रूप से आवेदन स्थिति देखने के लिए दोनों को आवेदन ट्रैकिंग पृष्ठ पर दर्ज करें।',
    metaJson: { category: 'Admissions' },
    displayOrder: 4,
  },
  {
    sectionType: 'scholarships',
    title: 'Merit & Need-Based Classroom Fee Concessions',
    titleHi: 'मेधावी एवं आवश्यकता-आधारित शुल्क छूट',
    subtitle: 'Managed by Institute Administration',
    body: 'Kinetic Tutorials conducts offline scholarship & diagnostic assessments at the beginning of each academic session for Classes 6–12, JEE, and NEET batches. Visit the Mayur Vihar Phase 1 centre or call +91 98684 95689 for upcoming test dates.',
    bodyHi:
      'प्रत्येक शैक्षणिक सत्र की शुरुआत में कक्षा 6–12, JEE और NEET बैच के लिए ऑफलाइन छात्रवृत्ति एवं मूल्यांकन परीक्षा आयोजित की जाती है। आगामी तिथियों के लिए केंद्र पर संपर्क करें।',
    metaJson: { status: 'Active Session 2026-27' },
    displayOrder: 1,
  },
  {
    sectionType: 'careers',
    title: 'Classroom Faculty & Academic Coordinator Openings',
    titleHi: 'ऑफलाइन कक्षा शिक्षक एवं शैक्षणिक समन्वयक अवसर',
    subtitle: 'Mayur Vihar Phase 1, Delhi (On-site)',
    body: 'Passionate offline educators specialising in Physics, Chemistry, Mathematics, Biology, Commerce (Accountancy, Business Studies, Economics), Humanities (History, Political Science, Geography), or SSC Quantitative Aptitude may visit our Mayur Vihar Phase 1 centre or call +91 98684 95689 to schedule an in-person demonstration lecture.',
    bodyHi:
      'भौतिकी, रसायन, गणित, जीव विज्ञान, वाणिज्य (लेखांकन, अर्थशास्त्र, व्यवसाय अध्ययन), मानविकी (इतिहास, राजनीति विज्ञान, भूगोल) या SSC गणित में अनुभवी ऑफलाइन शिक्षक डेमो लेक्चर हेतु हमारे मयूर विहार फेज 1 केंद्र पर संपर्क कर सकते हैं।',
    metaJson: { type: 'On-site Full-Time / Visiting' },
    displayOrder: 1,
  },
  {
    sectionType: 'events',
    title: 'Academic Session 2026–27 Offline Batch Orientation',
    titleHi: 'शैक्षणिक सत्र 2026–27 ऑफलाइन बैच अभिविन्यास',
    subtitle: 'Campus Event · Acharya Niketan, Mayur Vihar Phase 1',
    body: 'Parent-student orientation covering classroom timetables, weekly testing schedules, study material distribution, and portal onboarding for enrolled students.',
    bodyHi:
      'नामांकित छात्रों और अभिभावकों के लिए समय-सारणी, साप्ताहिक परीक्षा प्रणाली, अध्ययन सामग्री और पोर्टल उपयोग पर केंद्रित सत्र।',
    metaJson: { date: '2026-04-05', venue: 'A-13, Acharya Niketan, Mayur Vihar Phase 1' },
    displayOrder: 1,
  },
  {
    sectionType: 'gallery',
    title: 'Structured Classroom & Physics Whiteboard Environment',
    titleHi: 'संरचित कक्षा एवं भौतिकी शिक्षण कक्ष',
    subtitle: 'Offline Classroom Infrastructure',
    body: 'Dedicated physical classroom seating engineered for clear board visibility, distraction-free focus, and interactive derivation sessions.',
    bodyHi: 'स्पष्ट बोर्ड दृश्यता और केंद्रित कक्षा शिक्षण हेतु व्यवस्थित ऑफलाइन कक्ष।',
    metaJson: { imageUrl: '/images/hero-classroom.jpg' },
    displayOrder: 1,
  },
  {
    sectionType: 'gallery',
    title: 'Concept-First Physics & Mathematics Practice Desk',
    titleHi: 'अवधारणा-आधारित भौतिकी एवं गणित अभ्यास',
    subtitle: 'Problem-Solving Discipline',
    body: 'Step-by-step handwritten derivation practice, NCERT alignment, and structured weekly numerical sheets.',
    bodyHi: 'चरणबद्ध व्युत्पत्ति अभ्यास, NCERT समन्वय और साप्ताहिक संख्यात्मक अभ्यास पत्र।',
    metaJson: { imageUrl: '/images/physics-study.jpg' },
    displayOrder: 2,
  },
  {
    sectionType: 'gallery',
    title: 'Competitive Exam Study & Testing Hall',
    titleHi: 'प्रतियोगी परीक्षा अध्ययन एवं परीक्षण कक्ष',
    subtitle: 'Exam Temperament',
    body: 'Supervised offline testing sessions mirroring Board, JEE, NEET, and SSC CGL examination conditions.',
    bodyHi: 'बोर्ड, JEE, NEET और SSC CGL परीक्षा के अनुरूप पर्यवेक्षित ऑफलाइन टेस्ट सत्र।',
    metaJson: { imageUrl: '/images/exam-prep.jpg' },
    displayOrder: 3,
  },
  {
    sectionType: 'gallery',
    title: 'Academic Reference Library & Student Reception',
    titleHi: 'शैक्षणिक संदर्भ पुस्तकालय एवं स्वागत कक्ष',
    subtitle: 'Mayur Vihar Phase 1 Campus',
    body: 'Reference textbooks, printed study booklets, and offline admission counselling counter at A-13, Acharya Niketan.',
    bodyHi: 'ए-13, आचार्य निकेतन में संदर्भ पुस्तकें और ऑफलाइन प्रवेश परामर्श केंद्र।',
    metaJson: { imageUrl: '/images/campus-lounge.jpg' },
    displayOrder: 4,
  },
];

export const INITIAL_BLOG_POSTS: Array<typeof websiteContent.$inferInsert> = [
  {
    sectionType: 'blog',
    title: 'How to Master Class 12 & JEE Physics Derivations Without Rote Memorisation',
    titleHi: 'कक्षा 12 और JEE भौतिकी के व्युत्पत्ति प्रश्नों को बिना रटे कैसे समझें',
    subtitle: 'Physics & JEE Preparation Guide',
    body: 'Strong performance in Class 12 Board Physics and JEE Main starts with understanding physical laws from first principles rather than memorising final formulas.\n\n1. Start Every Chapter with Free-Body & Field Diagrams: Before writing equations in Mechanics, Electrostatics, or Magnetism, draw clear vector diagrams and sign conventions.\n2. Track Dimensional Consistency: Verify units at every intermediate step of a derivation to catch algebraic slips early during timed exams.\n3. Pair NCERT Theory with Timed Numerical Sheets: Solve NCERT examples completely, then transition to mixed-concept problems under 45-minute classroom conditions.',
    bodyHi:
      'कक्षा 12 बोर्ड और JEE भौतिकी में उत्कृष्ट अंक प्राप्त करने के लिए सूत्रों को रटने के बजाय मूल सिद्धांतों और वेक्टर आरेखों को समझना आवश्यक है। प्रत्येक अध्याय में NCERT उदाहरण हल करने के बाद समयबद्ध संख्यात्मक अभ्यास करें।',
    metaJson: {
      subject: 'Physics',
      exam: 'JEE & Class 12 Boards',
      date: '2026-03-15',
      tags: 'Physics,JEE,Class 12,NCERT,Board Exams',
    },
    displayOrder: 1,
  },
  {
    sectionType: 'blog',
    title: 'Weekly Mock Test & Error-Log Strategy for NEET Biology, Chemistry & SSC CGL',
    titleHi: 'NEET जीव विज्ञान, रसायन और SSC CGL के लिए साप्ताहिक मॉक टेस्ट रणनीति',
    subtitle: 'Competitive Examination Methodology',
    body: 'Consistent improvement in NEET UG, JEE, and SSC CGL depends less on the number of books read and more on disciplined analysis of weekly offline test papers.\n\n1. Maintain a Subject-Wise Mistake Notebook: Categorise every wrong or skipped question into conceptual gap, calculation error, or misread statement.\n2. Revise NCERT Line-by-Line for NEET Biology & Inorganic Chemistry: Mark frequently tested diagrams, tables, and exception statements after every weekly mock.\n3. Build Speed with Sectional Time Blocks for SSC CGL: Practise Quantitative Aptitude and Reasoning in fixed 20-minute sprints before attempting full-length papers.',
    bodyHi:
      'NEET UG और SSC CGL में नियमित सुधार के लिए प्रत्येक साप्ताहिक ऑफलाइन मॉक टेस्ट के बाद विषयवार त्रुटि पुस्तिका (Error Log) बनाएं और कमजोर अध्यायों का समयबद्ध पुनरावलोकन करें।',
    metaJson: {
      subject: 'Biology, Chemistry & Quantitative Aptitude',
      exam: 'NEET & SSC CGL',
      date: '2026-03-22',
      tags: 'NEET,SSC CGL,Biology,Chemistry,Quantitative Aptitude',
    },
    displayOrder: 2,
  },
];

let seedPromise: Promise<boolean> | null = null;

export async function ensureBaseSeeded(): Promise<boolean> {
  if (!isDatabaseConfigured() || isDatabaseTemporarilyUnreachable()) return false;
  if (seedPromise) return seedPromise;
  seedPromise = (async () => {
    try {
      const [{ value: courseCount }] = await db.select({ value: count() }).from(courses);
      await db.insert(courses).values(INITIAL_COURSES).onConflictDoNothing();

      // If newly added base courses (e.g. Class 11 & 12 Commerce/Arts) were just inserted into an
      // already-seeded database, align displayOrder and Class 11/12 stream labels cleanly.
      if (courseCount > 0 && courseCount < INITIAL_COURSES.length) {
        for (const item of INITIAL_COURSES) {
          await db
            .update(courses)
            .set({
              displayOrder: item.displayOrder,
              ...(item.slug === 'class-11-science-physics' || item.slug === 'class-12-boards-science'
                ? { classOrExam: item.classOrExam, name: item.name, nameHi: item.nameHi }
                : {}),
            })
            .where(eq(courses.slug, item.slug));
        }
      }

      const [{ value: cmsCount }] = await db.select({ value: count() }).from(websiteContent);
      if (cmsCount === 0) {
        await db.insert(websiteContent).values(INITIAL_CMS_CONTENT);
      }

      const [{ value: blogCount }] = await db
        .select({ value: count() })
        .from(websiteContent)
        .where(eq(websiteContent.sectionType, 'blog'));
      if (blogCount === 0) {
        await db.insert(websiteContent).values(INITIAL_BLOG_POSTS);
      }

      const [{ value: settingsCount }] = await db.select({ value: count() }).from(systemSettings);
      if (settingsCount === 0) {
        await db
          .insert(systemSettings)
          .values([
            {
              key: 'academic_session',
              value: { currentSession: '2026-27', offlineOnlyMode: true },
            },
            {
              key: 'communication_providers',
              value: {
                whatsapp: {
                  configured: Boolean(process.env.WHATSAPP_API_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID),
                  status: 'Not Configured — Supply WHATSAPP_API_TOKEN & WHATSAPP_PHONE_NUMBER_ID to enable.',
                },
                email: {
                  configured: Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS),
                  status: 'Not Configured — Supply SMTP_HOST, SMTP_USER & SMTP_PASS to enable.',
                },
                sms: {
                  configured: Boolean(
                    (process.env.SENT_API_KEY && (process.env.SENT_TEMPLATE_ID || process.env.SENT_TEMPLATE_NAME)) ||
                      process.env.SMS_PROVIDER_API_KEY
                  ),
                  status:
                    'Not Configured — Supply SENT_API_KEY + SENT_TEMPLATE_ID (or SMS_PROVIDER_URL + SMS_PROVIDER_API_KEY) to enable.',
                },
              },
            },
          ])
          .onConflictDoNothing();
      }
      return true;
    } catch (error) {
      seedPromise = null;
      markDatabaseUnreachable();
      console.warn('Base seed skipped (DB unreachable):', (error as Error)?.message);
      return false;
    }
  })();
  return seedPromise;
}
